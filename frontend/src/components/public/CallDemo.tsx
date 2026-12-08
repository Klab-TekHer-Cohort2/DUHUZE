import { useCallback, useEffect, useRef, useState } from 'react'
import { Mic, Phone, PhoneOff, RotateCcw, Send } from 'lucide-react'
import { Badge } from '../common/Badge'
import { Button } from '../common/Button'
import { Card } from '../common/Card'
import { apiBaseUrl } from '../../services/apiClient'
import { formatDuration } from '../../utils/format'

type LiveCallStatus = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended'

interface ChatEntry {
  role: 'farmer' | 'duhuze'
  text: string
}

interface MatchedProvider {
  name: string
  phone?: string | null
  price?: number | null
  price_unit?: string | null
  verified?: boolean
}

const statusLabels: Record<LiveCallStatus, string> = {
  idle: 'Not started',
  connecting: 'Connecting…',
  listening: 'Listening (Kinyarwanda)…',
  thinking: 'Processing…',
  speaking: 'Speaking (Kinya FlexTTS)…',
  ended: 'Call ended',
}

const statusTones = {
  idle: 'gray',
  connecting: 'amber',
  listening: 'green',
  thinking: 'amber',
  speaking: 'green',
  ended: 'gray',
} as const

function encodeWav(samples: Float32Array, sampleRate: number): Blob {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i))
  }
  writeStr(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  writeStr(8, 'WAVE')
  writeStr(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, sampleRate, true)
  view.setUint32(28, sampleRate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  writeStr(36, 'data')
  view.setUint32(40, samples.length * 2, true)

  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true)
  }
  return new Blob([view], { type: 'audio/wav' })
}

function mergeBuffers(chunks: Float32Array[]): Float32Array {
  const total = chunks.reduce((sum, arr) => sum + arr.length, 0)
  const out = new Float32Array(total)
  let offset = 0
  for (const chunk of chunks) {
    out.set(chunk, offset)
    offset += chunk.length
  }
  return out
}

export function CallDemo() {
  const [status, setStatus] = useState<LiveCallStatus>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [messages, setMessages] = useState<ChatEntry[]>([])
  const [providers, setProviders] = useState<MatchedProvider[]>([])
  const [textInput, setTextInput] = useState('')
  const [errorMsg, setErrorMsg] = useState<string | null>(null)
  const [speakerId, setSpeakerId] = useState(0)

  const activeRef = useRef(false)
  const sessionIdRef = useRef<string | null>(null)
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const timerRef = useRef<number | null>(null)
  const stopRecResolverRef = useRef<(() => void) | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const audioCtxRef = useRef<AudioContext | null>(null)
  const procNodeRef = useRef<ScriptProcessorNode | null>(null)
  const srcNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)

  const cleanupMic = useCallback(() => {
    procNodeRef.current?.disconnect()
    procNodeRef.current = null
    srcNodeRef.current?.disconnect()
    srcNodeRef.current = null
    audioCtxRef.current?.close().catch(() => {})
    audioCtxRef.current = null
    mediaStreamRef.current?.getTracks().forEach((t) => t.stop())
    mediaStreamRef.current = null
  }, [])

  const stopTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current)
      timerRef.current = null
    }
  }, [])

  const end = useCallback(() => {
    activeRef.current = false
    stopRecResolverRef.current?.()
    stopRecResolverRef.current = null
    cleanupMic()
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    stopTimer()
    setStatus('ended')
  }, [cleanupMic, stopTimer])

  useEffect(() => () => end(), [end])

  const speak = useCallback(
    async (text: string) => {
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      setStatus('speaking')
      const res = await fetch(`${apiBaseUrl}/tts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, speaker_id: speakerId, length_scale: 1.1 }),
      })
      if (!res.ok) return

      const blob = await res.blob()
      const url = URL.createObjectURL(blob)
      await new Promise<void>((resolve) => {
        const audio = new Audio(url)
        audioRef.current = audio
        const done = () => {
          URL.revokeObjectURL(url)
          audioRef.current = null
          resolve()
        }
        audio.onended = done
        audio.onerror = done
        audio.play().catch(done)
      })
    },
    [speakerId],
  )

  const listenAndTranscribe = useCallback(async (): Promise<string> => {
    if (!activeRef.current) return ''
    const chunks: Float32Array[] = []
    let hasSpeech = false
    let silenceMs = 0
    const silenceThreshold = 0.025
    const maxRecordMs = 4500
    const silenceStopMs = 550

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const ctx = new AudioContext()
    const sr = ctx.sampleRate
    const src = ctx.createMediaStreamSource(stream)
    const proc = ctx.createScriptProcessor(4096, 1, 1)

    mediaStreamRef.current = stream
    audioCtxRef.current = ctx
    srcNodeRef.current = src
    procNodeRef.current = proc

    setStatus('listening')

    await new Promise<void>((resolve) => {
      stopRecResolverRef.current = resolve
      const startedAt = Date.now()
      proc.onaudioprocess = (e) => {
        if (!activeRef.current) {
          stopRecResolverRef.current = null
          resolve()
          return
        }
        const input = e.inputBuffer.getChannelData(0)
        chunks.push(new Float32Array(input))

        let sumSq = 0
        for (let i = 0; i < input.length; i++) sumSq += input[i] * input[i]
        const rms = Math.sqrt(sumSq / input.length)
        const chunkMs = (input.length / sr) * 1000

        if (rms > silenceThreshold) {
          hasSpeech = true
          silenceMs = 0
        } else if (hasSpeech) {
          silenceMs += chunkMs
        }

        if ((hasSpeech && silenceMs >= silenceStopMs) || Date.now() - startedAt >= maxRecordMs) {
          stopRecResolverRef.current = null
          resolve()
        }
      }
      src.connect(proc)
      proc.connect(ctx.destination)
    })

    const samples = mergeBuffers(chunks)
    cleanupMic()
    if (!activeRef.current || samples.length < sr * 0.25) return ''

    setStatus('thinking')
    const form = new FormData()
    form.append('file', encodeWav(samples, sr), 'speech.wav')
    const res = await fetch(`${apiBaseUrl}/stt`, { method: 'POST', body: form })
    if (!res.ok) throw new Error('Kinyarwanda speech-to-text failed')
    const data = await res.json()
    return (data.text || '').trim()
  }, [cleanupMic])

  const sendMessage = useCallback(
    async (message: string) => {
      if (!sessionIdRef.current) {
        const startRes = await fetch(`${apiBaseUrl}/chat/start`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: '{}',
        })
        const startData = await startRes.json()
        sessionIdRef.current = startData.session_id
      }

      setMessages((prev) => [...prev, { role: 'farmer', text: message }])
      setStatus('thinking')

      const res = await fetch(`${apiBaseUrl}/chat/message`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ session_id: sessionIdRef.current, message }),
      })
      if (!res.ok) throw new Error('Failed to get DUHUZE response')
      const data = await res.json()

      setMessages((prev) => [...prev, { role: 'duhuze', text: data.reply }])
      if (Array.isArray(data.providers) && data.providers.length > 0) {
        setProviders(data.providers)
      }
      await speak(data.spoken_reply || data.reply)
      return Boolean(data.end_requested)
    },
    [speak],
  )

  const start = useCallback(async () => {
    setErrorMsg(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone not available in this browser. You can type in Kinyarwanda below.')
      return
    }
    activeRef.current = true
    setMessages([])
    setProviders([])
    setElapsed(0)
    setStatus('connecting')

    stopTimer()
    timerRef.current = window.setInterval(() => setElapsed((v) => v + 1), 1000)

    try {
      const startRes = await fetch(`${apiBaseUrl}/chat/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!startRes.ok) throw new Error('Could not connect to DUHUZE backend')
      const startData = await startRes.json()
      sessionIdRef.current = startData.session_id
      setMessages([{ role: 'duhuze', text: startData.reply }])
      await speak(startData.spoken_reply || startData.reply)

      while (activeRef.current) {
        const transcript = await listenAndTranscribe()
        if (!activeRef.current) break
        if (!transcript) {
          await speak('Mwihangane, sinumvise neza. Mwongere muvuge.')
          continue
        }
        const ended = await sendMessage(transcript)
        if (ended) {
          end()
          break
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Call error')
      end()
    }
  }, [end, listenAndTranscribe, sendMessage, speak, stopTimer])

  const reset = useCallback(() => {
    end()
    sessionIdRef.current = null
    setMessages([])
    setProviders([])
    setElapsed(0)
    setErrorMsg(null)
    setStatus('idle')
  }, [end])

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = textInput.trim()
    if (!trimmed) return
    setTextInput('')
    setErrorMsg(null)
    if (activeRef.current) end()
    try {
      const ended = await sendMessage(trimmed)
      setStatus(ended ? 'ended' : 'idle')
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Request failed')
      setStatus('idle')
    }
  }

  const active = status === 'connecting' || status === 'listening' || status === 'thinking' || status === 'speaking'

  return (
    <Card padded={false} className="overflow-hidden">
      <div className="grid lg:grid-cols-[0.85fr_1.15fr]">
        <div className="border-b border-line-200 bg-brand-950 p-6 text-white lg:border-b-0 lg:border-r sm:p-8">
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-brand-200">Live Kinyarwanda Voice</p>
          <h3 className="mt-3 text-xl font-semibold">Speak with DUHUZE</h3>
          <p className="mt-3 text-sm leading-6 text-brand-100">
            Powered by DeepKIN Kinya FlexTTS and Whisper Kinyarwanda. Speak or type your agricultural request in Kinyarwanda.
          </p>

          <div className="mt-6 border border-white/15 bg-white/5 p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs text-brand-100">Call status</span>
              <Badge tone={statusTones[status]}>{statusLabels[status]}</Badge>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4 text-sm">
              <span className="text-brand-100">Duration</span>
              <span className="font-medium tabular-nums">{formatDuration(elapsed)}</span>
            </div>
            <div className="mt-4 flex items-center justify-between border-t border-white/15 pt-4 text-sm">
              <label htmlFor="duhuze-speaker" className="text-brand-100">Voice (Speaker)</label>
              <select
                id="duhuze-speaker"
                value={speakerId}
                onChange={(e) => setSpeakerId(Number(e.target.value))}
                className="rounded border border-white/25 bg-brand-900 px-2 py-1 text-xs text-white"
              >
                {Array.from({ length: 50 }, (_, i) => (
                  <option key={i} value={i}>Speaker {i}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap gap-2">
            <Button
              variant="secondary"
              onClick={start}
              disabled={active}
              className="bg-white text-brand-950 hover:bg-brand-50"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              {status === 'idle' ? 'Start live call' : 'Restart call'}
            </Button>
            {status === 'listening' ? (
              <Button
                variant="secondary"
                onClick={() => stopRecResolverRef.current?.()}
                className="bg-brand-700 text-white hover:bg-brand-600"
              >
                <Mic className="h-4 w-4" aria-hidden="true" />
                Send voice
              </Button>
            ) : null}
            {active ? (
              <Button variant="danger" onClick={end}>
                <PhoneOff className="h-4 w-4" aria-hidden="true" />
                End call
              </Button>
            ) : null}
            {status === 'ended' ? (
              <Button variant="outline" onClick={reset} className="border-white/30 bg-transparent text-white hover:bg-white/10">
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Reset
              </Button>
            ) : null}
          </div>
        </div>

        <div className="flex flex-col justify-between p-6 sm:p-8">
          <div className="space-y-4 max-h-80 overflow-y-auto pr-1" aria-live="polite">
            {errorMsg ? (
              <p className="border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{errorMsg}</p>
            ) : null}

            {messages.length === 0 ? (
              <p className="border border-dashed border-line-200 bg-sand-50 px-4 py-5 text-sm text-ink-600">
                Click <strong>Start live call</strong> to speak Kinyarwanda, or type below (e.g. <em>“Ndashaka imbuto z'ibigori”</em>).
              </p>
            ) : (
              messages.map((m, idx) => (
                <div
                  key={idx}
                  className={`border-l-2 pl-4 ${m.role === 'farmer' ? 'border-brand-800' : 'border-line-200'}`}
                >
                  <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">
                    {m.role === 'farmer' ? 'Farmer' : 'DUHUZE'}
                  </p>
                  <p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-ink-800">{m.text}</p>
                </div>
              ))
            )}

            {providers.length > 0 ? (
              <div className="mt-4 space-y-2 border-t border-line-200 pt-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Matched Providers</p>
                {providers.map((p, idx) => (
                  <div key={idx} className="flex items-center justify-between border border-line-200 bg-sand-50 px-3 py-2 text-sm">
                    <div>
                      <span className="font-medium text-ink-900">{idx + 1}. {p.name}</span>
                      <span className="ml-2 text-xs text-ink-500">{p.phone || ''}</span>
                    </div>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => void sendMessage(String(idx + 1))}
                    >
                      Select {idx + 1}
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <form onSubmit={handleTextSubmit} className="mt-6 flex gap-2 border-t border-line-200 pt-4">
            <input
              type="text"
              value={textInput}
              onChange={(e) => setTextInput(e.target.value)}
              placeholder="Andika mu Kinyarwanda (e.g. Ndashaka imbuto z'ibigori)..."
              className="flex-1 rounded-md border border-line-200 px-3 py-2 text-sm text-ink-900 outline-none focus:border-brand-700"
            />
            <Button type="submit" variant="primary">
              <Send className="h-4 w-4" aria-hidden="true" />
              Send
            </Button>
          </form>
        </div>
      </div>
    </Card>
  )
}
