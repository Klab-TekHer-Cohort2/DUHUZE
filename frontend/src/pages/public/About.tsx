import { BookOpen, PhoneCall, Sprout, Target } from 'lucide-react'
import { Link } from 'react-router-dom'
import fieldImage from '../../assets/images/rice-fields.jpg'
import { CallButton } from '../../components/common/CallButton'
import { DemoNotice } from '../../components/common/DemoNotice'
import { PageHeader } from '../../components/common/PageHeader'
import { SectionHeading } from '../../components/common/SectionHeading'

export function About() {
  return (
    <div className="section-space">
      <div className="container-page">
        <PageHeader
          eyebrow="About DUHUZE"
          title="Agricultural knowledge, reachable by voice"
          description="DUHUZE is an agricultural information and service platform for crop farmers in Rwanda. It is designed around a simple idea: a farmer should be able to ask a question and receive useful guidance without needing internet access."
          actions={<CallButton />}
        />

        <div className="mt-10 grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div className="border border-line-200 bg-white p-2">
            <img src={fieldImage} alt="Rice fields in Rwanda" className="h-72 w-full object-cover sm:h-96" />
            <p className="px-3 py-3 text-xs text-ink-400">Crop farming is central to DUHUZE. The platform does not cover livestock or veterinary services.</p>
          </div>
          <div>
            <SectionHeading eyebrow="Why DUHUZE exists" title="The gap between information and the field" />
            <p className="text-sm leading-7 text-ink-700">
              Agricultural knowledge exists in guides, extension materials, research and service directories. For many smallholder farmers, that information is difficult to reach at the moment a decision is needed. It may require reading, searching online, or travelling to an office.
            </p>
            <p className="mt-4 text-sm leading-7 text-ink-700">
              DUHUZE was created to reduce that distance. By using a phone call and Kinyarwanda speech, the service meets farmers where they already are.
            </p>
          </div>
        </div>

        <div className="mt-16 grid gap-6 border-t border-line-200 pt-10 sm:grid-cols-3">
          <div>
            <Target className="h-5 w-5 text-brand-800" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-ink-950">Our mission</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              To make trusted crop farming information and practical services understandable, reachable and useful for farmers in Rwanda.
            </p>
          </div>
          <div>
            <BookOpen className="h-5 w-5 text-brand-800" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-ink-950">Knowledge with context</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              DUHUZE is intended to answer from a managed knowledge base instead of guessing, so guidance can be traced to source documents.
            </p>
          </div>
          <div>
            <PhoneCall className="h-5 w-5 text-brand-800" aria-hidden="true" />
            <h2 className="mt-4 text-lg font-semibold text-ink-950">Voice first</h2>
            <p className="mt-2 text-sm leading-6 text-ink-600">
              Voice removes barriers created by literacy, screen size, data cost and app installation. Farmers speak; DUHUZE listens and responds.
            </p>
          </div>
        </div>

        <div className="mt-16 grid gap-8 border border-line-200 bg-white p-7 sm:p-10 lg:grid-cols-2">
          <div>
            <Sprout className="h-5 w-5 text-brand-800" aria-hidden="true" />
            <h2 className="mt-4 text-xl font-semibold text-ink-950">Technology in service of farmers</h2>
            <p className="mt-3 text-sm leading-7 text-ink-700">
              Speech recognition, retrieval from trusted documents and voice responses can make information more usable. The technology is not the product by itself. The product is a clear answer that helps a farmer plant, care for soil, move produce, or find the right service.
            </p>
          </div>
          <div>
            <h2 className="text-sm font-semibold uppercase tracking-wide text-ink-400">What this frontend includes</h2>
            <ul className="mt-4 space-y-3 text-sm leading-6 text-ink-700">
              <li>Public explanations of the service and its intended flow</li>
              <li>Searchable service categories and sample provider directory</li>
              <li>An admin workspace for managing demo platform data</li>
              <li>Clear labels showing what is demonstration data</li>
            </ul>
            <DemoNotice>
              The live call service, RAG answers, verified providers and backend processing are not connected yet.
            </DemoNotice>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <CallButton />
          <Link to="/contact" className="focus-ring inline-flex items-center border border-line-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-800 hover:border-brand-700 hover:text-brand-900">
            Contact the team
          </Link>
        </div>
      </div>
    </div>
  )
}
