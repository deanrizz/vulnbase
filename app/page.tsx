import {
  getFeedStats,
  getSeverityBreakdown,
  getPublishedTrend,
  listCves,
  SORT_KEYS,
  type CveSortKey,
} from "@/lib/db/repo/cveQueries";
import type { Severity } from "@/lib/db/schema";
import StatCard from "@/components/StatCard";
import FeedFilters from "@/components/FeedFilters";
import CveTable from "@/components/CveTable";
import Pagination from "@/components/Pagination";
import ChartCard from "@/components/charts/ChartCard";
import SeverityBarChart from "@/components/charts/SeverityBarChart";
import TrendChart from "@/components/charts/TrendChart";
import TrendRangeSelect from "@/components/charts/TrendRangeSelect";
import WindowRangeSelect from "@/components/charts/WindowRangeSelect";
import { parsePageParams } from "@/lib/pagination";
import { formatNumber } from "@/lib/format";
import {
  fillTrend,
  isTrendRange,
  TREND_RANGE_CONFIG,
  DEFAULT_TREND_RANGE,
  isWindowRange,
  WINDOW_RANGE_CONFIG,
  DEFAULT_WINDOW_RANGE,
} from "@/lib/charts";

export default async function FeedPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const search = typeof params.q === "string" ? params.q : undefined;
  const severities = typeof params.severity === "string" && params.severity
    ? (params.severity.split(",") as Severity[])
    : undefined;
  const hasPoc = params.poc === "1";
  const kevOnly = params.kev === "1";
  const { page, pageSize } = parsePageParams({
    page: typeof params.page === "string" ? params.page : undefined,
    pageSize: typeof params.pageSize === "string" ? params.pageSize : undefined,
  });
  const sortParam = typeof params.sort === "string" ? params.sort : undefined;
  const sortBy: CveSortKey = SORT_KEYS.includes(sortParam as CveSortKey)
    ? (sortParam as CveSortKey)
    : "published";
  const sortDir = params.dir === "asc" ? "asc" : "desc";

  const trendParam = typeof params.trend === "string" ? params.trend : undefined;
  const trendRange = isTrendRange(trendParam) ? trendParam : DEFAULT_TREND_RANGE;
  const trendConfig = TREND_RANGE_CONFIG[trendRange];

  const sevRangeParam = typeof params.sevRange === "string" ? params.sevRange : undefined;
  const sevRange = isWindowRange(sevRangeParam) ? sevRangeParam : DEFAULT_WINDOW_RANGE;
  const sevWindowDays = WINDOW_RANGE_CONFIG[sevRange].days;

  const [stats, severityBreakdown, publishedTrend, { rows, total }] = await Promise.all([
    getFeedStats(),
    getSeverityBreakdown(undefined, sevWindowDays),
    getPublishedTrend(trendConfig.granularity, trendConfig.periods),
    listCves({
      search,
      severities,
      hasPoc,
      kevOnly,
      sortBy,
      sortDir,
      limit: pageSize,
      offset: (page - 1) * pageSize,
    }),
  ]);

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="mb-6">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-text-heading">Feed CVE</h1>
        <p className="text-[13px] text-text-muted mt-1">
          Browse and search the full global CVE database.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
        <StatCard label="Total Tracked" value={formatNumber(stats.total)} />
        <StatCard
          label="Critical"
          value={formatNumber(stats.critical)}
          valueClassName="text-critical"
        />
        <StatCard
          label="Actively Exploited (KEV)"
          value={formatNumber(stats.kev)}
          valueClassName="text-critical"
        />
        <StatCard
          label="New This Week"
          value={formatNumber(stats.newThisWeek)}
          valueClassName="text-accent"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)] gap-4 mb-6">
        <ChartCard title="Published Over Time" actions={<TrendRangeSelect />}>
          <TrendChart data={fillTrend(publishedTrend, trendRange)} granularity={trendConfig.granularity} />
        </ChartCard>
        <ChartCard title="Severity Distribution" actions={<WindowRangeSelect paramKey="sevRange" />}>
          <SeverityBarChart data={severityBreakdown} />
        </ChartCard>
      </div>

      <div className="mb-4">
        <FeedFilters resultCount={total} />
      </div>

      <CveTable cves={rows} />
      <Pagination total={total} page={page} pageSize={pageSize} />
    </div>
  );
}
