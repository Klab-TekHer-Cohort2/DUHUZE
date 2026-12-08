export type ServiceCategoryId =
  | 'seeds'
  | 'fertilizer'
  | 'equipment'
  | 'transport'
  | 'markets'
  | 'finance'
  | 'insurance'
  | 'support'

export interface ServiceCategory {
  id: ServiceCategoryId
  name: string
  description: string
  icon: string
  exampleQuestions: string[]
}

export type ProviderType =
  | 'Supplier'
  | 'Cooperative'
  | 'Equipment provider'
  | 'Transport provider'
  | 'Service provider'
  | 'Buyer'
  | 'Financial institution'
  | 'Insurance provider'
  | 'Support organization'

export interface Provider {
  id: string
  name: string
  description: string
  categoryId: ServiceCategoryId
  district: string
  address: string
  phone: string
  providerType: ProviderType
  services: string[]
  isSample: true
  verified: false
}

export interface ProviderInput {
  name: string
  description: string
  categoryId: ServiceCategoryId
  district: string
  address: string
  phone: string
  providerType: ProviderType
  services: string[]
}

export type CallStatus = 'Completed' | 'Transferred' | 'No answer' | 'Failed'

export interface CallRecord {
  id: string
  dateTime: string
  maskedNumber: string
  district: string | null
  topic: string
  durationSeconds: number
  status: CallStatus
  answerProvided: boolean
  summary: string
  sampleQuestion: string
}

export type DocumentStatus = 'Uploaded' | 'Processing' | 'Ready' | 'Failed'

export interface KnowledgeDocument {
  id: string
  name: string
  category: string
  source: string
  language: 'Kinyarwanda' | 'English' | 'French'
  uploadedAt: string
  status: DocumentStatus
  sizeKb: number
}

export interface DashboardStats {
  totalCalls: number
  successfulCalls: number
  averageCallSeconds: number
  questionsAnswered: number
  providers: number
  documents: number
}

export interface NamedValue {
  name: string
  value: number
}

export interface CallTrendPoint {
  label: string
  calls: number
  answered: number
}

export interface DashboardAnalytics {
  overview: DashboardStats
  callTrend: CallTrendPoint[]
  topics: NamedValue[]
  districts: NamedValue[]
  successRate: NamedValue[]
  commonQuestions: NamedValue[]
  requestedServices: NamedValue[]
}

export interface ContactMessage {
  name: string
  email: string
  message: string
}

export type RequestState<T> = {
  data: T | null
  loading: boolean
  error: string | null
}
