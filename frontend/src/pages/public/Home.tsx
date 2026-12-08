import { ArrowRight, CheckCircle2, PhoneCall, Search, WifiOff } from 'lucide-react'
import { Link } from 'react-router-dom'
import heroImage from '../../assets/images/maize-farmer.jpg'
import fieldImage from '../../assets/images/hills-farming.jpg'
import { CallDemo } from '../../components/public/CallDemo'
import { ServiceCategoryCard } from '../../components/public/ServiceCategoryCard'
import { CallButton } from '../../components/common/CallButton'
import { DemoNotice } from '../../components/common/DemoNotice'
import { SectionHeading } from '../../components/common/SectionHeading'
import { serviceCategories } from '../../data/services'

const steps = [
  {
    title: 'Call DUHUZE',
    description: 'Dial one number using any phone. There is no app to install and no account to create.',
    icon: PhoneCall,
  },
  {
    title: 'Ask in Kinyarwanda',
    description: 'Speak your crop farming question naturally, in the language you use every day.',
    icon: Search,
  },
  {
    title: 'Get a clear answer',
    description: 'DUHUZE looks up trusted agricultural information and replies with practical spoken guidance.',
    icon: CheckCircle2,
  },
]

const benefits = [
  'Practical guidance on planting, soil, crops and harvest handling',
  'Information available in Kinyarwanda through voice',
  'A path to services such as inputs, transport, markets and finance',
  'No need to read, type or browse to get started',
]

export function Home() {
  return (
    <>
      <section className="relative isolate overflow-hidden bg-brand-950">
        <img src={heroImage} alt="" className="absolute inset-0 h-full w-full object-cover object-center opacity-40" />
        <div className="absolute inset-0 bg-brand-950/65" />
        <div className="container-page relative py-20 sm:py-24 lg:py-28">
          <div className="max-w-3xl">
            <p className="inline-flex items-center gap-2 border border-white/20 bg-white/10 px-3 py-1.5 text-xs font-medium text-brand-100">
              <span className="h-1.5 w-1.5 bg-brand-200" aria-hidden="true" />
              For crop farmers in Rwanda
            </p>
            <h1 className="mt-6 text-4xl font-semibold leading-[1.12] tracking-tight text-white sm:text-5xl">
              Better Farming Starts With the Right Information
            </h1>
            <p className="mt-5 max-w-2xl text-base leading-7 text-brand-100 sm:text-lg">
              DUHUZE helps farmers in Rwanda access trusted agricultural information and connect with farming services through a simple phone call.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <CallButton size="lg" className="bg-white text-brand-950 hover:bg-brand-50" />
              <Link
                to="/services"
                className="focus-ring inline-flex items-center gap-2 border border-white/40 px-5 py-3 text-sm font-medium text-white hover:bg-white/10 sm:text-base"
              >
                Explore Services
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="border-b border-line-200 bg-white">
        <div className="container-page grid gap-4 py-5 text-sm text-ink-700 sm:grid-cols-3">
          <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-800" /> No registration needed</p>
          <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-800" /> Questions answered in Kinyarwanda</p>
          <p className="flex items-center gap-2"><CheckCircle2 className="h-4 w-4 text-brand-800" /> Focused on crop farming</p>
        </div>
      </section>

      <section className="section-space">
        <div className="container-page grid items-center gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading
              eyebrow="The problem"
              title="Good advice is often hard to reach at the right time"
              description="Farmers make important decisions about seed, soil, planting and markets, but reliable guidance is not always nearby. Information may be scattered, technical, or available only to people with internet access."
            />
            <p className="text-sm leading-7 text-ink-600">
              DUHUZE brings that information to the phone. A farmer can ask a question in ordinary language and receive a spoken answer that is practical and easy to act on.
            </p>
          </div>
          <div className="border border-line-200 bg-white p-2">
            <img src={fieldImage} alt="Crop fields on Rwandan hills" className="h-72 w-full object-cover sm:h-96" />
            <p className="px-3 py-3 text-xs text-ink-400">Rwandan farmland. DUHUZE is designed around the realities of smallholder crop farming.</p>
          </div>
        </div>
      </section>

      <section className="border-y border-line-200 bg-white section-space">
        <div className="container-page">
          <SectionHeading
            eyebrow="How it works"
            title="Three steps from question to answer"
            description="The farmer only needs a phone. The technology works in the background."
            action={<Link to="/how-it-works" className="focus-ring inline-flex items-center gap-1 text-sm font-medium text-brand-800 hover:text-brand-950">See all five steps <ArrowRight className="h-4 w-4" /></Link>}
          />
          <div className="grid gap-6 md:grid-cols-3">
            {steps.map((step, index) => (
              <div key={step.title} className="border-t-2 border-brand-800 pt-5">
                <div className="flex items-baseline gap-3">
                  <span className="text-xs font-semibold text-brand-800">0{index + 1}</span>
                  <step.icon className="h-5 w-5 text-brand-800" aria-hidden="true" />
                </div>
                <h3 className="mt-4 text-lg font-semibold text-ink-950">{step.title}</h3>
                <p className="mt-2 text-sm leading-6 text-ink-600">{step.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-space">
        <div className="container-page">
          <SectionHeading
            eyebrow="Services"
            title="Information and services for the whole crop cycle"
            description="DUHUZE connects farmers to knowledge and helps them discover the services they need."
            action={<Link to="/services" className="focus-ring inline-flex items-center gap-1 text-sm font-medium text-brand-800 hover:text-brand-950">View all services <ArrowRight className="h-4 w-4" /></Link>}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {serviceCategories.slice(0, 4).map((category) => (
              <ServiceCategoryCard key={category.id} category={category} />
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line-200 bg-white section-space">
        <div className="container-page grid gap-10 lg:grid-cols-2 lg:gap-16">
          <div>
            <SectionHeading eyebrow="Why farmers benefit" title="A simpler way to make informed decisions" />
            <ul className="space-y-4">
              {benefits.map((benefit) => (
                <li key={benefit} className="flex items-start gap-3 text-sm leading-6 text-ink-700">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-800" aria-hidden="true" />
                  {benefit}
                </li>
              ))}
            </ul>
          </div>
          <div className="border border-brand-100 bg-brand-50 p-7 sm:p-9">
            <WifiOff className="h-6 w-6 text-brand-800" aria-hidden="true" />
            <h3 className="mt-5 text-xl font-semibold text-brand-950">No internet. No account. No download.</h3>
            <p className="mt-3 text-sm leading-7 text-ink-700">
              The main DUHUZE experience is a phone call. Farmers can use a basic phone, speak in Kinyarwanda, and ask questions without creating an account or sharing personal information online.
            </p>
            <p className="mt-4 text-sm leading-7 text-ink-700">
              The directory on this website is for exploring services. It is not required to use the phone service.
            </p>
          </div>
        </div>
      </section>

      <section className="section-space">
        <div className="container-page">
          <SectionHeading
            eyebrow="See the call"
            title="A preview of the farmer experience"
            description="The example below shows the intended flow of a call about maize planting."
          />
          <CallDemo />
        </div>
      </section>

      <section className="border-t border-line-200 bg-white section-space">
        <div className="container-page">
          <div className="flex flex-col gap-6 border border-brand-100 bg-brand-50 p-7 sm:flex-row sm:items-center sm:justify-between sm:p-9">
            <div className="max-w-2xl">
              <h2 className="text-2xl font-semibold text-brand-950">Have a crop farming question?</h2>
              <p className="mt-2 text-sm leading-6 text-ink-700">
                Call DUHUZE and ask in Kinyarwanda. You do not need an account, a smartphone, or internet access.
              </p>
              <div className="mt-4"><DemoNotice title="Phone number setup">The default number is a placeholder. Set the real number in admin Settings or VITE_DUHUZE_PHONE_NUMBER before presenting this as a live service.</DemoNotice></div>
            </div>
            <CallButton size="lg" />
          </div>
        </div>
      </section>
    </>
  )
}
