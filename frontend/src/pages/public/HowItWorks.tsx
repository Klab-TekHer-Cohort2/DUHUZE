import { ArrowRight, BookOpen, MessageSquareText, Mic, PhoneCall, Store } from 'lucide-react'
import { Link } from 'react-router-dom'
import { CallButton } from '../../components/common/CallButton'
import { DemoNotice } from '../../components/common/DemoNotice'
import { PageHeader } from '../../components/common/PageHeader'
import { CallDemo } from '../../components/public/CallDemo'

const steps = [
  {
    icon: PhoneCall,
    title: 'The farmer calls DUHUZE',
    text: 'A farmer dials the DUHUZE number from any phone. There is no registration, app download, or internet data bundle needed.',
  },
  {
    icon: Mic,
    title: 'The question is heard in Kinyarwanda',
    text: 'The farmer speaks naturally. The call service turns the speech into text so the question can be understood.',
  },
  {
    icon: BookOpen,
    title: 'Trusted documents are checked',
    text: 'DUHUZE searches a collection of crop farming documents to find information that matches the question. This is called Retrieval-Augmented Generation, or RAG.',
  },
  {
    icon: MessageSquareText,
    title: 'A clear spoken answer is given',
    text: 'The assistant turns the information into a short spoken answer in Kinyarwanda, using plain language the farmer can act on.',
  },
  {
    icon: Store,
    title: 'A service can be suggested',
    text: 'If the question needs more than advice, DUHUZE can help the farmer understand which type of service to look for nearby.',
  },
]

export function HowItWorks() {
  return (
    <div className="section-space">
      <div className="container-page">
        <PageHeader
          eyebrow="How it works"
          title="A phone call built around the farmer"
          description="DUHUZE uses voice so farmers can ask questions the same way they would ask a person. The five steps below explain what happens during a call."
          actions={<CallButton />}
        />

        <div className="mt-9 grid gap-0 border border-line-200 bg-white lg:grid-cols-5">
          {steps.map((step, index) => (
            <div
              key={step.title}
              className={`border-line-200 p-6 sm:p-7 ${index < steps.length - 1 ? 'border-b lg:border-b-0 lg:border-r' : ''}`}
            >
              <div className="flex items-center justify-between">
                <span className="flex h-9 w-9 items-center justify-center bg-brand-800 text-white">
                  <step.icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-xs font-semibold text-ink-400">0{index + 1}</span>
              </div>
              <h2 className="mt-5 text-base font-semibold leading-6 text-ink-950">{step.title}</h2>
              <p className="mt-3 text-sm leading-6 text-ink-600">{step.text}</p>
            </div>
          ))}
        </div>

        <div className="mt-8 grid gap-6 border-l-2 border-brand-800 bg-brand-50 px-6 py-6 sm:px-8">
          <h2 className="text-lg font-semibold text-brand-950">What makes the answers useful</h2>
          <p className="text-sm leading-7 text-ink-700">
            DUHUZE does not invent farming advice. The assistant is designed to look for relevant crop information first, then answer in a short and spoken form. When information is missing or uncertain, the service should say so clearly instead of guessing.
          </p>
          <DemoNotice>
            The live speech service, document retrieval and provider matching are not connected in this frontend. This page explains the intended product flow.
          </DemoNotice>
        </div>

        <div className="mt-14">
          <CallDemo />
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <CallButton />
          <Link
            to="/services"
            className="focus-ring inline-flex items-center gap-2 border border-line-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-800 hover:border-brand-700 hover:text-brand-900"
          >
            Explore services
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        </div>
      </div>
    </div>
  )
}
