import { BarChart3, BookOpen, LayoutDashboard, PhoneCall, Settings, Sprout, Store } from 'lucide-react'

export const dashboardNav = [
  { to: '/admin', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/admin/calls', label: 'Farmers and Call Activity', icon: PhoneCall, end: false },
  { to: '/admin/knowledge', label: 'Knowledge Base', icon: BookOpen, end: false },
  { to: '/admin/providers', label: 'Service Providers', icon: Store, end: false },
  { to: '/admin/services', label: 'Agricultural Services', icon: Sprout, end: false },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3, end: false },
  { to: '/admin/settings', label: 'Settings', icon: Settings, end: false },
]
