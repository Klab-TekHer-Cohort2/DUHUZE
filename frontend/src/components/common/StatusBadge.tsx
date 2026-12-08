import { Badge, type BadgeTone } from './Badge'
import type { CallStatus, DocumentStatus } from '../../types'

const callTones: Record<CallStatus, BadgeTone> = {
  Completed: 'green',
  Transferred: 'blue',
  'No answer': 'amber',
  Failed: 'red',
}

const documentTones: Record<DocumentStatus, BadgeTone> = {
  Uploaded: 'gray',
  Processing: 'blue',
  Ready: 'green',
  Failed: 'red',
}

export function CallStatusBadge({ status }: { status: CallStatus }) {
  return <Badge tone={callTones[status]}>{status}</Badge>
}

export function DocumentStatusBadge({ status }: { status: DocumentStatus }) {
  return <Badge tone={documentTones[status]}>{status}</Badge>
}
