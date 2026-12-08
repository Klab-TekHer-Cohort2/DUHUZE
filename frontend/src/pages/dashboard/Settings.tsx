import { useState } from 'react'
import { Button } from '../../components/common/Button'
import { DemoNotice } from '../../components/common/DemoNotice'
import { Modal } from '../../components/common/Modal'
import { PageHeader } from '../../components/common/PageHeader'
import { TextField } from '../../components/common/Field'
import { apiBaseUrl, isBackendConfigured } from '../../services/apiClient'
import { clearCallNumber, getCallNumber, isDemoCallNumber, setCallNumber } from '../../config/site'
import { providerService } from '../../services/providerService'
import { validatePhoneNumber } from '../../utils/validation'

export function Settings() {
  const [phone, setPhone] = useState(getCallNumber())
  const [phoneError, setPhoneError] = useState('')
  const [message, setMessage] = useState<{ tone: 'success' | 'error'; text: string } | null>(null)
  const [resetOpen, setResetOpen] = useState(false)
  const [resetting, setResetting] = useState(false)

  const savePhone = () => {
    const error = validatePhoneNumber(phone)
    setPhoneError(error ?? '')
    setMessage(null)
    if (error) return

    setCallNumber(phone)
    setMessage({ tone: 'success', text: 'Phone number saved in this browser.' })
  }

  const removePhone = () => {
    clearCallNumber()
    setPhone(getCallNumber())
    setPhoneError('')
    setMessage({ tone: 'success', text: 'Saved number removed. The default or environment value is now used.' })
  }

  const resetProviders = async () => {
    setResetting(true)
    setMessage(null)
    try {
      await providerService.resetDemoData()
      setMessage({ tone: 'success', text: 'Sample provider data restored.' })
      setResetOpen(false)
    } catch (error) {
      setMessage({
        tone: 'error',
        text: error instanceof Error ? error.message : 'Unable to reset sample provider data.',
      })
    } finally {
      setResetting(false)
    }
  }

  return (
    <div>
      <PageHeader
        eyebrow="Settings"
        title="Platform settings"
        description="Configure the number shown on Call DUHUZE buttons and review integration status."
      />

      {message ? (
        <div className={`mt-5 border px-4 py-3 text-sm ${message.tone === 'success' ? 'border-brand-200 bg-brand-50 text-brand-900' : 'border-red-200 bg-red-50 text-red-700'}`} role="status">
          {message.text}
        </div>
      ) : null}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="border border-line-200 bg-white p-6">
          <h2 className="text-base font-semibold text-ink-950">Farmer call number</h2>
          <p className="mt-2 text-sm leading-6 text-ink-600">
            Set the number farmers should call. This value is saved in this browser only on the frontend. Production numbers should come from backend configuration.
          </p>
          <div className="mt-5 max-w-md">
            <TextField
              label="Phone number"
              value={phone}
              onChange={(event) => { setPhone(event.target.value); setPhoneError(''); setMessage(null) }}
              error={phoneError}
              placeholder="+250 7XX XXX XXX"
            />
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button onClick={savePhone}>Save number</Button>
            <Button variant="outline" onClick={removePhone}>Remove saved number</Button>
          </div>
          {isDemoCallNumber() ? (
            <div className="mt-5"><DemoNotice>The number currently shown to visitors is a placeholder. Replace it before a public presentation.</DemoNotice></div>
          ) : null}
        </section>

        <section className="border border-line-200 bg-white p-6">
          <h2 className="text-base font-semibold text-ink-950">Backend integration</h2>
          <dl className="mt-5 divide-y divide-line-100 border-y border-line-100 text-sm">
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-ink-600">Status</dt>
              <dd className="font-medium text-ink-950">{isBackendConfigured ? 'Configured' : 'Mock data'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-ink-600">API base URL</dt>
              <dd className="max-w-[60%] truncate text-right font-medium text-ink-950">{isBackendConfigured ? apiBaseUrl : 'Not set'}</dd>
            </div>
            <div className="flex items-center justify-between gap-4 py-3">
              <dt className="text-ink-600">Environment variable</dt>
              <dd className="font-medium text-ink-950">VITE_API_URL</dd>
            </div>
          </dl>
          <p className="mt-4 text-xs leading-5 text-ink-400">
            Copy .env.example to .env.local and set VITE_API_URL to connect the service layer to FastAPI. Restart the development server after changing environment variables.
          </p>
        </section>
      </div>

      <section className="mt-6 border border-line-200 bg-white p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-semibold text-ink-950">Reset demonstration data</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">Restore the original sample providers after editing or deleting records during a demo.</p>
          </div>
          <Button variant="outline" onClick={() => setResetOpen(true)}>Reset sample providers</Button>
        </div>
      </section>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        title="Reset sample providers"
        footer={
          <>
            <Button variant="outline" onClick={() => setResetOpen(false)}>Cancel</Button>
            <Button variant="danger" onClick={() => void resetProviders()} disabled={resetting}>{resetting ? 'Resetting…' : 'Reset data'}</Button>
          </>
        }
      >
        <p className="text-sm leading-6 text-ink-700">
          Any provider records added or changed in this browser session will be replaced by the original demo data.
        </p>
      </Modal>
    </div>
  )
}
