import { BookOpen, CheckCircle2, CircleHelp, Clock3, PhoneCall, Store } from 'lucide-react'
import { CallTrendChart, ChartLegend, HorizontalBarChart, SuccessRateChart } from '../../components/dashboard/Charts'
import { ChartFrame } from '../../components/dashboard/ChartFrame'
import { StatCard } from '../../components/dashboard/StatCard'
import { DemoNotice } from '../../components/common/DemoNotice'
import { ErrorState, LoadingState } from '../../components/common/StateViews'
import { PageHeader } from '../../components/common/PageHeader'
import { useAsync } from '../../hooks/useAsync'
import { analyticsService } from '../../services/analyticsService'
import { formatDuration, formatNumber } from '../../utils/format'

export function Overview() {
  const { data, loading, error, reload } = useAsync(() => analyticsService.getDashboard())

  return (
    <div>
      <PageHeader
        eyebrow="Overview"
        title="Platform overview"
        description="A snapshot of calls, knowledge and service providers. All figures on this page are realistic sample data for demonstration."
      />

      <div className="mt-5"><DemoNotice>Dashboard metrics are sample data. Connect the analytics API to show real platform activity.</DemoNotice></div>

      {loading ? (
        <div className="mt-6"><LoadingState label="Loading dashboard figures…" /></div>
      ) : error ? (
        <div className="mt-6"><ErrorState message={error} onRetry={() => void reload()} /></div>
      ) : data ? (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            <StatCard label="Total calls received" value={formatNumber(data.overview.totalCalls)} icon={<PhoneCall className="h-4 w-4" />} hint="Sample period: last 30 days" />
            <StatCard label="Successful calls" value={formatNumber(data.overview.successfulCalls)} icon={<CheckCircle2 className="h-4 w-4" />} hint="Calls completed with a useful outcome" />
            <StatCard label="Average call duration" value={formatDuration(data.overview.averageCallSeconds)} icon={<Clock3 className="h-4 w-4" />} hint="Minutes and seconds per call" />
            <StatCard label="Questions answered" value={formatNumber(data.overview.questionsAnswered)} icon={<CircleHelp className="h-4 w-4" />} hint="Recorded answers delivered to farmers" />
            <StatCard label="Service providers" value={formatNumber(data.overview.providers)} icon={<Store className="h-4 w-4" />} hint="All are demonstration records" />
            <StatCard label="Knowledge documents" value={formatNumber(data.overview.documents)} icon={<BookOpen className="h-4 w-4" />} hint="Sample RAG source documents" />
          </div>

          <div className="mt-6 grid gap-5 xl:grid-cols-2">
            <ChartFrame title="Calls over time" description="Calls and answered calls during the sample week">
              <CallTrendChart data={data.callTrend} />
            </ChartFrame>
            <ChartFrame title="Most requested agricultural topics" description="Percentage of sample calls by topic">
              <HorizontalBarChart data={data.topics} unit="%" />
            </ChartFrame>
            <ChartFrame title="Calls by district" description="Sample call volume across Rwanda">
              <HorizontalBarChart data={data.districts} />
            </ChartFrame>
            <ChartFrame title="Call success rate" description="Outcome distribution for sample calls" footer={<ChartLegend data={data.successRate} />}>
              <SuccessRateChart data={data.successRate} />
            </ChartFrame>
          </div>
        </>
      ) : null}
    </div>
  )
}
