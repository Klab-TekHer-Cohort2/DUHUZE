import { Phone } from 'lucide-react'
import { CallButton } from '../common/CallButton'
import { DemoNotice } from '../common/DemoNotice'
import { Modal } from '../common/Modal'
import type { Provider } from '../../types'

interface ProviderContactDialogProps {
  provider: Provider | null
  onClose: () => void
}

export function ProviderContactDialog({ provider, onClose }: ProviderContactDialogProps) {
  return (
    <Modal
      open={Boolean(provider)}
      onClose={onClose}
      title="Contact provider"
      description={provider?.name}
      footer={<CallButton label="Call DUHUZE for guidance" size="sm" />}
    >
      <DemoNotice>
        Provider phone numbers are masked in the sample directory. Real contact details will only appear after providers are verified in the backend.
      </DemoNotice>
      {provider ? (
        <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-400">Contact number</dt>
            <dd className="mt-1 font-medium text-ink-950">{provider.phone}</dd>
          </div>
          <div>
            <dt className="text-xs uppercase tracking-wide text-ink-400">District</dt>
            <dd className="mt-1 font-medium text-ink-950">{provider.district}</dd>
          </div>
        </dl>
      ) : null}
      <p className="mt-5 flex items-start gap-2 text-sm leading-6 text-ink-600">
        <Phone className="mt-1 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
        DUHUZE can explain how to prepare before contacting a provider and what questions to ask.
      </p>
    </Modal>
  )
}
