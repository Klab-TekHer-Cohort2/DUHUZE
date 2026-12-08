import { useState, type FormEvent } from 'react'
import { AlertCircle, CheckCircle2, Info } from 'lucide-react'
import { siteConfig } from '../../config/site'
import { Button } from '../../components/common/Button'
import { PageHeader } from '../../components/common/PageHeader'
import { SelectField, TextAreaField, TextField } from '../../components/common/Field'
import { contactService } from '../../services/contactService'
import type { ContactMessage } from '../../types'
import { validateContact, type FieldErrors } from '../../utils/validation'

const emptyForm: ContactMessage = { name: '', email: '', message: '' }

interface SubmitStatus {
  tone: 'success' | 'info' | 'error'
  message: string
}

export function Contact() {
  const [values, setValues] = useState<ContactMessage>(emptyForm)
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [status, setStatus] = useState<SubmitStatus | null>(null)

  const update = (field: keyof ContactMessage, value: string) => {
    setValues((previous) => ({ ...previous, [field]: value }))
    setErrors((previous) => ({ ...previous, [field]: '' }))
    setStatus(null)
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const nextErrors = validateContact(values)
    setErrors(nextErrors)
    setStatus(null)

    if (Object.keys(nextErrors).length > 0) {
      setStatus({ tone: 'error', message: 'Please correct the highlighted fields before submitting.' })
      return
    }

    setSubmitting(true)
    try {
      const result = await contactService.submit(values)
      if (result.sent) {
        setStatus({ tone: 'success', message: result.message })
        setValues(emptyForm)
      } else {
        setStatus({ tone: 'info', message: result.message })
      }
    } catch (error) {
      setStatus({
        tone: 'error',
        message: error instanceof Error ? error.message : 'Unable to send your message. Try again later.',
      })
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="section-space">
      <div className="container-page">
        <PageHeader
          eyebrow="Contact"
          title="Contact the DUHUZE team"
          description="Use this form for project questions, partnership interest, or feedback about the platform. For farming advice, use the phone service instead."
        />

        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_360px]">
          <form onSubmit={handleSubmit} noValidate className="border border-line-200 bg-white p-6 sm:p-8">
            <div className="grid gap-5 sm:grid-cols-2">
              <TextField
                label="Name"
                value={values.name}
                onChange={(event) => update('name', event.target.value)}
                error={errors.name}
                placeholder="Your full name"
                autoComplete="name"
              />
              <TextField
                label="Email"
                type="email"
                value={values.email}
                onChange={(event) => update('email', event.target.value)}
                error={errors.email}
                placeholder="you@example.com"
                autoComplete="email"
              />
            </div>
            <div className="mt-5">
              <SelectField
                label="Reason for contact"
                options={[
                  { value: 'general', label: 'General question' },
                  { value: 'partnership', label: 'Partnership or service provider' },
                  { value: 'feedback', label: 'Feedback on the platform' },
                  { value: 'research', label: 'Research or evaluation' },
                ]}
                defaultValue="general"
              />
            </div>
            <div className="mt-5">
              <TextAreaField
                label="Message"
                value={values.message}
                onChange={(event) => update('message', event.target.value)}
                error={errors.message}
                placeholder="Tell us how you would like to help or what you would like to know."
              />
            </div>

            {status ? (
              <div
                role="status"
                className={`mt-5 flex items-start gap-3 border px-4 py-3 text-sm ${
                  status.tone === 'success'
                    ? 'border-brand-200 bg-brand-50 text-brand-900'
                    : status.tone === 'error'
                      ? 'border-red-200 bg-red-50 text-red-700'
                      : 'border-amber-200 bg-warn-50 text-warn-700'
                }`}
              >
                {status.tone === 'success' ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> :
                  status.tone === 'error' ? <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /> :
                    <Info className="mt-0.5 h-4 w-4 shrink-0" />}
                {status.message}
              </div>
            ) : null}

            <div className="mt-6 flex flex-wrap gap-3">
              <Button type="submit" disabled={submitting}>
                {submitting ? 'Submitting…' : 'Send message'}
              </Button>
              <Button variant="outline" type="button" onClick={() => { setValues(emptyForm); setErrors({}); setStatus(null) }}>
                Clear form
              </Button>
            </div>
          </form>

          <aside className="h-fit border border-line-200 bg-white p-6">
            <h2 className="text-base font-semibold text-ink-950">Project contact</h2>
            <div className="mt-5 space-y-4 text-sm leading-6 text-ink-700">
              <p><span className="block text-xs uppercase tracking-wide text-ink-400">Email</span><a className="text-brand-800 underline underline-offset-2" href={`mailto:${siteConfig.email}`}>{siteConfig.email}</a></p>
              <p><span className="block text-xs uppercase tracking-wide text-ink-400">Location</span>{siteConfig.location}</p>
              <p><span className="block text-xs uppercase tracking-wide text-ink-400">Phone number</span>Set in admin Settings when the service number is available.</p>
            </div>
            <div className="mt-6 border-t border-line-200 pt-5">
              <p className="text-xs leading-5 text-ink-400">
                This demonstration form validates input locally. Connect the contact API before using it to collect real messages.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}
