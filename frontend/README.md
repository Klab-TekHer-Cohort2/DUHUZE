# DUHUZE Frontend

DUHUZE is an agricultural information and service platform for crop farmers in Rwanda. This repository contains the React frontend: a public website for farmers, organizations and partners, plus a separate admin dashboard for managing platform data.

The main farmer experience is intended to be a **phone call** in Kinyarwanda. The website explains the service and allows visitors to explore agricultural services and sample providers. It is not a chatbot.

## 1. Install dependencies

Requirements: Node.js 20+ and npm.

```bash
npm install
```

## 2. Run locally

```bash
npm run dev
```

Open the local URL printed by Vite (usually `http://localhost:5173`).

Other commands:

```bash
npm run typecheck
npm run lint
npm run build
npm run preview
```

To configure a backend or the public phone number:

```bash
copy .env.example .env.local
```

Then edit `.env.local`:

```env
VITE_API_URL=http://localhost:8000
VITE_DUHUZE_PHONE_NUMBER=+250788000000
```

Restart the development server after changing environment variables.

## 3. Main pages and routes

Public website:

| Route | File |
| --- | --- |
| `/` | `src/pages/public/Home.tsx` |
| `/how-it-works` | `src/pages/public/HowItWorks.tsx` |
| `/services` | `src/pages/public/Services.tsx` |
| `/providers` | `src/pages/public/Providers.tsx` |
| `/providers/:id` | `src/pages/public/ProviderDetail.tsx` |
| `/about` | `src/pages/public/About.tsx` |
| `/contact` | `src/pages/public/Contact.tsx` |

Admin dashboard:

| Route | File |
| --- | --- |
| `/admin` | `src/pages/dashboard/Overview.tsx` |
| `/admin/calls` | `src/pages/dashboard/Calls.tsx` |
| `/admin/knowledge` | `src/pages/dashboard/KnowledgeBase.tsx` |
| `/admin/providers` | `src/pages/dashboard/DashboardProviders.tsx` |
| `/admin/services` | `src/pages/dashboard/ServicesAdmin.tsx` |
| `/admin/analytics` | `src/pages/dashboard/Analytics.tsx` |
| `/admin/settings` | `src/pages/dashboard/Settings.tsx` |

Routing is defined in `src/routes/AppRoutes.tsx`. Public and dashboard layouts are separate:

- `src/components/layout/PublicLayout.tsx`
- `src/components/layout/DashboardLayout.tsx`

Sample data lives in `src/data/`. Reusable UI components live in `src/components/common/`.

## 4. Replacing mock data with backend API data

The service layer is already separated from the pages. It uses Axios and reads the backend URL from `VITE_API_URL`.

Service files:

- `src/services/providerService.ts`
- `src/services/callService.ts`
- `src/services/documentService.ts`
- `src/services/analyticsService.ts`
- `src/services/contactService.ts`
- `src/services/authService.ts`
- `src/services/apiClient.ts`

Each service checks `isBackendConfigured`. When `VITE_API_URL` is empty, it returns mock data through `mockRequest()`. When the variable is set, it calls the FastAPI endpoint and throws a readable error on failure.

To connect a real backend:

1. Set `VITE_API_URL` in `.env.local`.
2. Match the endpoint paths used in the service files, or change those paths to match your FastAPI routes.
3. Replace the sample response shapes in `src/types/index.ts` only if the backend contract differs.
4. Return real provider records only after verification, and keep caller numbers masked in call records.
5. Update document processing status from the backend. The frontend must not simulate PDF parsing.

## 5. Functional features and demonstrations

### Functional in this frontend

- React Router navigation for all public and admin pages
- Responsive public navigation and mobile dashboard sidebar
- Service category search and filtering
- Provider search, category/district/type filters, provider details and contact dialogs
- Call activity filters and call details view using sample records
- Knowledge base search/filtering, local demo upload records and delete confirmation
- Provider add/edit/delete with form validation and confirmation before delete
- Contact form validation and clear submission status
- Dashboard statistics and Recharts charts using sample data
- Phone number setting saved in browser storage
- Loading states, empty states, error states and reusable modals

### Demonstrations only

- The call experience preview on the homepage and How It Works page is scripted. It does not use a microphone, phone network or AI model.
- All providers are fictional sample records with masked contact numbers. None are verified real businesses.
- All call records, analytics figures and knowledge documents are sample data.
- Knowledge base uploads do not parse documents or run RAG indexing unless a backend is connected. Uploaded files are represented by a local record with status `Uploaded`.
- The contact form validates input locally and does not send messages until the contact API is connected.
- The admin dashboard is an open demo workspace. Add authentication before deploying it publicly.

## Design notes

The interface uses a restrained agricultural palette: deep green, light green, warm off-white, charcoal text and soft gray borders. Imagery is limited to realistic crop farming photographs in the project assets. The scope is strictly crop farming; livestock and animal services are intentionally excluded.
