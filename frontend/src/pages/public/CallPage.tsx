import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowUp, Phone, RotateCcw, Sparkles, X } from 'lucide-react'
import { apiBaseUrl } from '../../services/apiClient'
import { formatDuration } from '../../utils/format'

type CallState = 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'ended'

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

const stateLabel: Record<CallState, string> = {
  idle: 'Ready to talk...',
  connecting: 'Connecting...',
  listening: 'Listening...',
  thinking: 'Thinking...',
  speaking: 'DUHUZE is speaking...',
  ended: 'Call ended',
}

export function CallPage() {
  const [state, setState] = useState<CallState>('idle')
  const [elapsed, setElapsed] = useState(0)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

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

  const endCall = useCallback(() => {
    activeRef.current = false
    stopRecResolverRef.current?.()
    stopRecResolverRef.current = null
    cleanupMic()
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    stopTimer()
    setState('ended')
  }, [cleanupMic, stopTimer])

  const speak = useCallback(async (text: string) => {
    if (audioRef.current) {
      audioRef.current.pause()
      audioRef.current = null
    }
    setState('speaking')
    const res = await fetch(`${apiBaseUrl}/tts`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, speaker_id: 0, length_scale: 1.1 }),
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
  }, [])

  const listenAndTranscribe = useCallback(async (): Promise<string> => {
    if (!activeRef.current) return ''
    const chunks: Float32Array[] = []
    let hasSpeech = false
    let silenceMs = 0
    const silenceThreshold = 0.025
    const maxRecordMs = 4500
    const silenceStopMs = 750

    const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    const ctx = new AudioContext()
    const sr = ctx.sampleRate
    const src = ctx.createMediaStreamSource(stream)
    const proc = ctx.createScriptProcessor(4096, 1, 1)

    mediaStreamRef.current = stream
    audioCtxRef.current = ctx
    srcNodeRef.current = src
    procNodeRef.current = proc

    setState('listening')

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

    setState('thinking')
    const form = new FormData()
    form.append('file', encodeWav(samples, sr), 'speech.wav')
    const res = await fetch(`${apiBaseUrl}/stt`, { method: 'POST', body: form })
    if (!res.ok) throw new Error('Speech recognition failed')
    const data = await res.json()
    return (data.text || '').trim()
  }, [cleanupMic])

  const startCall = useCallback(async () => {
    setErrorMsg(null)
    if (!navigator.mediaDevices?.getUserMedia) {
      setErrorMsg('Microphone permission is required.')
      return
    }
    if (activeRef.current) return

    activeRef.current = true
    setElapsed(0)
    setState('connecting')

    stopTimer()
    timerRef.current = window.setInterval(() => setElapsed((v) => v + 1), 1000)

    try {
      const startRes = await fetch(`${apiBaseUrl}/chat/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: '{}',
      })
      if (!startRes.ok) throw new Error('Unable to connect')
      const startData = await startRes.json()
      sessionIdRef.current = startData.session_id
      await speak(startData.spoken_reply || startData.reply)

      while (activeRef.current) {
        const transcript = await listenAndTranscribe()
        if (!activeRef.current) break
        if (!transcript) {
          await speak('Mwihangane, sinumvise neza. Mwongere muvuge.')
          continue
        }

        setState('thinking')
        const msgRes = await fetch(`${apiBaseUrl}/chat/message`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ session_id: sessionIdRef.current, message: transcript }),
        })
        if (!msgRes.ok) throw new Error('Conversation error')
        const msgData = await msgRes.json()
        await speak(msgData.spoken_reply || msgData.reply)

        if (msgData.end_requested) {
          endCall()
          break
        }
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Call failed')
      endCall()
    }
  }, [endCall, listenAndTranscribe, speak, stopTimer])

  useEffect(() => {
    void startCall()
    return () => {
      activeRef.current = false
      stopRecResolverRef.current?.()
      cleanupMic()
      if (audioRef.current) {
        audioRef.current.pause()
        audioRef.current = null
      }
      stopTimer()
    }
  }, [cleanupMic, startCall, stopTimer])

  const isTalking = state === 'speaking'
  const isListening = state === 'listening'
  const isActive = state === 'connecting' || isListening || state === 'thinking' || isTalking

  return (
    <div className="flex min-h-[76vh] flex-col justify-between bg-[#fbfdfb] px-6 py-6 text-ink-950">
      {/* Top pills: Timer + Language */}
      <div className="flex items-center justify-between">
        <span className="rounded-full bg-brand-100 px-3 py-1 text-xs font-semibold tabular-nums text-brand-900">
          {formatDuration(elapsed)}
        </span>
        <span className="rounded-full border border-line-200 bg-white px-3 py-1 text-xs font-medium text-ink-700 shadow-xs">
          Kinyarwanda
        </span>
      </div>

      {/* Center Circle + Concentric Sound Waves */}
      <div className="flex flex-col items-center justify-center">
        <div className="relative flex h-64 w-64 items-center justify-center">
          {/* Static subtle outer rings */}
          <span className="absolute h-60 w-60 rounded-full border border-brand-200/60 bg-brand-50/40" />
          <span className="absolute h-48 w-48 rounded-full border border-brand-200/80 bg-brand-100/35" />

          {/* Animated sound wave rings when speaking or listening */}
          {(isTalking || isListening) ? (
            <>
              <span className="animate-wave-1 absolute h-32 w-32 rounded-full border-2 border-brand-600/45 bg-brand-600/10" />
              <span className="animate-wave-2 absolute h-32 w-32 rounded-full border-2 border-brand-600/35 bg-brand-600/10" />
              <span className="animate-wave-3 absolute h-32 w-32 rounded-full border-2 border-brand-600/25 bg-brand-600/5" />
            </>
          ) : null}

          {/* Glossy Green Center Orb */}
          <div
            className={`relative z-10 flex h-32 w-32 items-center justify-center rounded-full shadow-[0_14px_35px_rgba(22,101,52,0.32)] transition-transform duration-300 ${
              isTalking
                ? 'scale-105 bg-gradient-to-br from-brand-600 to-brand-900'
                : isListening
                  ? 'bg-gradient-to-br from-brand-700 to-brand-950'
                  : 'bg-gradient-to-br from-brand-800 to-brand-950'
            }`}
          >
            {isTalking ? (
              <div className="flex items-center gap-1.5" aria-label="AI speaking sound waves">
                <span className="animate-eq-1 w-1.5 rounded-full bg-white" />
                <span className="animate-eq-2 w-1.5 rounded-full bg-white" />
                <span className="animate-eq-3 w-1.5 rounded-full bg-white" />
                <span className="animate-eq-4 w-1.5 rounded-full bg-white" />
                <span className="animate-eq-5 w-1.5 rounded-full bg-white" />
              </div>
            ) : (
              <Sparkles className="h-9 w-9 text-white" aria-hidden="true" />
            )}
          </div>
        </div>

        <p className="mt-4 text-lg font-semibold text-ink-900">{stateLabel[state]}</p>
        {errorMsg ? (
          <p className="mt-2 rounded-full bg-red-50 px-3 py-1 text-xs text-red-700">{errorMsg}</p>
        ) : null}
      </div>

      {/* Bottom 3-Button Mobile Call Controls */}
      <div className="flex items-end justify-center gap-8 pb-2">
        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={endCall}
            disabled={!isActive}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-700 shadow-xs transition hover:bg-sand-200 disabled:opacity-40"
            aria-label="Cancel call"
          >
            <X className="h-5 w-5" />
          </button>
          <span className="text-[11px] font-medium text-ink-500">Cancel</span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          {isActive ? (
            <button
              type="button"
              onClick={() => stopRecResolverRef.current?.()}
              disabled={!isListening}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-800 text-white shadow-[0_10px_24px_rgba(18,70,38,0.35)] transition hover:bg-brand-900 disabled:opacity-60"
              aria-label="Send voice"
            >
              <ArrowUp className="h-7 w-7" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void startCall()}
              className="flex h-16 w-16 items-center justify-center rounded-full bg-brand-700 text-white shadow-[0_10px_24px_rgba(22,116,67,0.35)] transition hover:bg-brand-800"
              aria-label="Start call"
            >
              <Phone className="h-7 w-7" />
            </button>
          )}
          <span className="text-[11px] font-semibold text-ink-800">
            {isActive ? 'Send' : 'Call'}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              endCall()
              window.setTimeout(() => void startCall(), 150)
            }}
            className="flex h-12 w-12 items-center justify-center rounded-full bg-sand-100 text-ink-700 shadow-xs transition hover:bg-sand-200"
            aria-label="Restart call"
          >
            <RotateCcw className="h-5 w-5" />
          </button>
          <span className="text-[11px] font-medium text-ink-500">Restart</span>
        </div>
      </div>
    </div>
  )
}
