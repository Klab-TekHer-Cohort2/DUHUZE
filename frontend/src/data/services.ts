import type { ServiceCategory } from '../types'

export const serviceCategories: ServiceCategory[] = [
  {
    id: 'seeds',
    name: 'Seeds and planting materials',
    description:
      'Find information on certified seed, improved varieties and reliable planting material suppliers.',
    icon: 'seeds',
    exampleQuestions: [
      'Which maize variety suits my district?',
      'How do I store seed before planting?',
    ],
  },
  {
    id: 'fertilizer',
    name: 'Fertilizers and soil improvement',
    description:
      'Learn about soil testing, compost, manure and the correct use of fertilizer for crops.',
    icon: 'fertilizer',
    exampleQuestions: [
      'How much fertilizer does beans need?',
      'How can I improve tired soil?',
    ],
  },
  {
    id: 'equipment',
    name: 'Farming equipment and machinery',
    description:
      'Explore tools for planting, weeding, irrigation and harvesting, including hire services.',
    icon: 'equipment',
    exampleQuestions: [
      'Where can I hire a tractor?',
      'What tools do I need for small-scale farming?',
    ],
  },
  {
    id: 'transport',
    name: 'Crop transportation',
    description:
      'Connect with transport options for moving harvests from the farm to markets and buyers.',
    icon: 'transport',
    exampleQuestions: [
      'How do I transport produce to Kigali?',
      'What is the cost of crop transport in my area?',
    ],
  },
  {
    id: 'markets',
    name: 'Crop markets and buyers',
    description:
      'Understand where to sell produce, what buyers need and how to prepare crops for market.',
    icon: 'markets',
    exampleQuestions: [
      'Who buys cassava in Huye?',
      'How do I grade produce for market?',
    ],
  },
  {
    id: 'finance',
    name: 'Agricultural finance',
    description:
      'Find information about savings groups, crop loans and financing for farming inputs.',
    icon: 'finance',
    exampleQuestions: [
      'How can a small farmer access a loan?',
      'What records do I need for a farming loan?',
    ],
  },
  {
    id: 'insurance',
    name: 'Crop insurance',
    description:
      'Learn how crop insurance works and what cover is available for weather-related losses.',
    icon: 'insurance',
    exampleQuestions: [
      'What does crop insurance cover?',
      'When should I insure my maize crop?',
    ],
  },
  {
    id: 'support',
    name: 'Agricultural support organizations',
    description:
      'Discover extension services, farmer groups and organizations that support crop farmers.',
    icon: 'support',
    exampleQuestions: [
      'Where can I get extension advice?',
      'How do I join a farmer cooperative?',
    ],
  },
]

export function getCategoryById(id: string): ServiceCategory | undefined {
  return serviceCategories.find((category) => category.id === id)
}

export function getCategoryName(id: string): string {
  return getCategoryById(id)?.name ?? 'Agricultural service'
}
