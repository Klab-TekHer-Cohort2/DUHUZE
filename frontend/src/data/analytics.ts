import { sampleDocuments } from './documents'
import { sampleProviders } from './providers'
import type { DashboardAnalytics } from '../types'

export const demoAnalytics: DashboardAnalytics = {
  overview: {
    totalCalls: 2486,
    successfulCalls: 2112,
    averageCallSeconds: 196,
    questionsAnswered: 2318,
    providers: sampleProviders.length,
    documents: sampleDocuments.length,
  },
  callTrend: [
    { label: 'Mon', calls: 38, answered: 33 },
    { label: 'Tue', calls: 45, answered: 39 },
    { label: 'Wed', calls: 41, answered: 36 },
    { label: 'Thu', calls: 52, answered: 45 },
    { label: 'Fri', calls: 47, answered: 40 },
    { label: 'Sat', calls: 28, answered: 23 },
    { label: 'Sun', calls: 24, answered: 20 },
  ],
  topics: [
    { name: 'Planting guidance', value: 34 },
    { name: 'Soil fertility', value: 22 },
    { name: 'Market prices', value: 17 },
    { name: 'Input access', value: 13 },
    { name: 'Crop transport', value: 9 },
    { name: 'Insurance', value: 5 },
  ],
  districts: [
    { name: 'Huye', value: 412 },
    { name: 'Musanze', value: 358 },
    { name: 'Bugesera', value: 301 },
    { name: 'Rwamagana', value: 274 },
    { name: 'Kamonyi', value: 238 },
    { name: 'Rusizi', value: 196 },
  ],
  successRate: [
    { name: 'Completed', value: 85 },
    { name: 'Transferred', value: 7 },
    { name: 'Unanswered', value: 5 },
    { name: 'Failed', value: 3 },
  ],
  commonQuestions: [
    { name: 'When should I plant maize?', value: 186 },
    { name: 'How do I improve soil fertility?', value: 154 },
    { name: 'Which seed variety is suitable?', value: 128 },
    { name: 'Where can I sell my produce?', value: 97 },
    { name: 'How do I make compost?', value: 84 },
  ],
  requestedServices: [
    { name: 'Seeds', value: 142 },
    { name: 'Fertilizer', value: 118 },
    { name: 'Markets', value: 96 },
    { name: 'Equipment', value: 74 },
    { name: 'Transport', value: 61 },
    { name: 'Finance', value: 43 },
  ],
}
