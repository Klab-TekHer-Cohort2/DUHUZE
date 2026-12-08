import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { DashboardLayout } from '../components/layout/DashboardLayout'
import { PublicLayout } from '../components/layout/PublicLayout'
import { About } from '../pages/public/About'
import { CallPage } from '../pages/public/CallPage'
import { Contact } from '../pages/public/Contact'
import { Home } from '../pages/public/Home'
import { HowItWorks } from '../pages/public/HowItWorks'
import { NotFound } from '../pages/public/NotFound'
import { ProviderDetail } from '../pages/public/ProviderDetail'
import { Providers } from '../pages/public/Providers'
import { Services } from '../pages/public/Services'

const Overview = lazy(() => import('../pages/dashboard/Overview').then((module) => ({ default: module.Overview })))
const Analytics = lazy(() => import('../pages/dashboard/Analytics').then((module) => ({ default: module.Analytics })))
const Calls = lazy(() => import('../pages/dashboard/Calls').then((module) => ({ default: module.Calls })))
const KnowledgeBase = lazy(() => import('../pages/dashboard/KnowledgeBase').then((module) => ({ default: module.KnowledgeBase })))
const DashboardProviders = lazy(() => import('../pages/dashboard/DashboardProviders').then((module) => ({ default: module.DashboardProviders })))
const ServicesAdmin = lazy(() => import('../pages/dashboard/ServicesAdmin').then((module) => ({ default: module.ServicesAdmin })))
const Settings = lazy(() => import('../pages/dashboard/Settings').then((module) => ({ default: module.Settings })))

export function AppRoutes() {
  return (
    <Suspense fallback={<div className="flex min-h-screen items-center justify-center text-sm text-ink-600">Loading page…</div>}>
      <Routes>
        <Route element={<PublicLayout />}>
          <Route index element={<Home />} />
          <Route path="call" element={<CallPage />} />
          <Route path="how-it-works" element={<HowItWorks />} />
          <Route path="services" element={<Services />} />
          <Route path="providers" element={<Providers />} />
          <Route path="providers/:id" element={<ProviderDetail />} />
          <Route path="about" element={<About />} />
          <Route path="contact" element={<Contact />} />
          <Route path="*" element={<NotFound />} />
        </Route>

        <Route path="/admin" element={<DashboardLayout />}>
          <Route index element={<Overview />} />
          <Route path="calls" element={<Calls />} />
          <Route path="knowledge" element={<KnowledgeBase />} />
          <Route path="providers" element={<DashboardProviders />} />
          <Route path="services" element={<ServicesAdmin />} />
          <Route path="analytics" element={<Analytics />} />
          <Route path="settings" element={<Settings />} />
        </Route>
      </Routes>
    </Suspense>
  )
}

export function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  )
}
