import { AlertCircle, CheckCircle2, PhoneCall } from 'lucide-react'
import { CallTrendChart, HorizontalBarChart } from '../../components/dashboard/Charts'
import { ChartFrame } from '../../components/dashboard/ChartFrame'
import { StatCard } from '../../components/dashboard/StatCard'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { useAsync } from '../../hooks/useAsync'
import { analyticsService } from '../../services/analyticsService'
import { formatNumber } from '../../utils/format'

export function Analytics() {
  const { data, loading, error, reload } = useAsync(() => analyticsService.getDashboard())

  return (
    <div>
      <PageHeader
        eyebrow="Analytics"
        title="Call and service analytics"
        description="Understand which questions farmers ask and which services they request. Figures are sample data until analytics APIs are connected."
      />

      <div className="mt-5"><DemoNotice>These charts use fixed demonstration data and do not reflect real calls.</DemoNotice></div>

      {loading ? (
        <div className="mt-6"><LoadingState label="Loading analytics…" /></div>
      ) : error ? (
        <div className="mt-6"><ErrorState message={error} onRetry={() => void reload()} /></div>
      ) : data ? (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            <StatCard label="Total calls" value={formatNumber(data.overview.totalCalls)} icon={<PhoneCall className="h-4 w-4" />} />
            <StatCard label="Successful responses" value={formatNumber(data.overview.successfulCalls)} icon={<CheckCircle2 className="h-4 w-4" />} />
            <StatCard
              label="Questions without recorded answer"
              value={formatNumber(Math.max(0, data.overview.totalCalls - data.overview.questionsAnswered))}
              icon={<AlertCircle className="h-4 w-4" />}
            />
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <ChartFrame title="Call trends" description="Calls and answered calls by day" footer="Sample week; no live telemetry is connected.">
              <div className="xl:col-span-2"><CallTrendChart data={data.callTrend} /></div>
            </ChartFrame>
            <ChartFrame title="Most common agricultural questions" description="Question themes from the sample dataset">
              <HorizontalBarChart data={data.commonQuestions} />
            </ChartFrame>
            <ChartFrame title="Most requested services" description="Service categories mentioned in sample calls">
              <HorizontalBarChart data={data.requestedServices} />
            </ChartFrame>
            <ChartFrame title="Calls by district" description="Geographic spread of sample calls">
              <HorizontalBarChart data={data.districts} />
            </ChartFrame>
          </div>
        </>
      ) : null}
    </div>
  )
}
