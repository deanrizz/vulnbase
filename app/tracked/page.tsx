import {
  listCves,
  getSeverityBreakdown,
  getPublishedTrend,
  SORT_KEYS,
  type CveSortKey,
  type SeverityCount,
  type DailyCount,
} from "@/lib/db/repo/cveQueries";
import { getMatchedAssetMap, listWatchlistWithStats } from "@/lib/db/repo/watchlist";
import type { Severity } from "@/lib/db/schema";
import FeedFilters from "@/components/FeedFilters";
import CveTable from "@/components/CveTable";
import EmptyState from "@/components/EmptyState";
import Pagination from "@/components/Pagination";
import ChartCard from "@/components/charts/ChartCard";
import SeverityBarChart from "@/components/charts/SeverityBarChart";
import TrendChart from "@/components/charts/TrendChart";
import TrendRangeSelect from "@/components/charts/TrendRangeSelect";
import WindowRangeSelect from "@/components/charts/WindowRangeSelect";
import HorizontalBarList from "@/components/charts/HorizontalBarList";
import { severityColor } from "@/components/SeverityBadge";
import { parsePageParams } from "@/lib/pagination";
import {
  fillTrend,
  isTrendRange,
  TREND_RANGE_CONFIG,
  DEFAULT_TREND_RANGE,
  isWindowRange,
  WINDOW_RANGE_CONFIG,
  DEFAULT_WINDOW_RANGE,
} from "@/lib/charts";

export default async function TrackedCvesPage({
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

  const assetMap = await getMatchedAssetMap();
  const matchedIds = Array.from(assetMap.keys());

  let rows: Awaited<ReturnType<typeof listCves>>["rows"] = [];
  let total = 0;
  let severityBreakdown: SeverityCount[] = [];
  let publishedTrend: DailyCount[] = [];
  let watchlistStats: Awaited<ReturnType<typeof listWatchlistWithStats>> = [];

  if (matchedIds.length > 0) {
    [{ rows, total }, severityBreakdown, publishedTrend, watchlistStats] = await Promise.all([
      listCves({
        search,
        severities,
        hasPoc,
        kevOnly,
        cveIdIn: matchedIds,
        sortBy,
        sortDir,
        limit: pageSize,
        offset: (page - 1) * pageSize,
      }),
      getSeverityBreakdown(matchedIds, sevWindowDays),
      getPublishedTrend(trendConfig.granularity, trendConfig.periods, matchedIds),
      listWatchlistWithStats(),
    ]);
  }

  const assetRows = watchlistStats
    .filter((w) => w.matchSummary.total > 0)
    .map((w) => ({
      key: String(w.id),
      label: w.version ? `${w.product} ${w.version}` : w.product,
      count: w.matchSummary.total,
      color: severityColor(w.matchSummary.worst ?? "info"),
    }))
    .sort((a, b) => b.count - a.count);

  return (
    <div className="pt-5 px-4 pb-14 sm:pt-7 sm:px-8">
      <div className="mb-6">
        <h1 className="text-[20px] sm:text-[22px] font-bold text-text-heading">Tracked CVEs</h1>
        <p className="text-[13px] text-text-muted mt-1">
          CVEs matching a technology in your Watchlist — your personal exposure.
        </p>
      </div>

      {matchedIds.length === 0 ? (
        <EmptyState
          title="No tracked CVEs yet"
          description="Add a technology to your Watchlist to see matching CVEs here."
          ctaLabel="Go to Watchlist"
          ctaHref="/watchlist"
        />
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)] gap-4 mb-6">
            <ChartCard title="Published Over Time" actions={<TrendRangeSelect />}>
              <TrendChart data={fillTrend(publishedTrend, trendRange)} granularity={trendConfig.granularity} />
            </ChartCard>
            <ChartCard title="Severity Distribution" actions={<WindowRangeSelect paramKey="sevRange" />}>
              <SeverityBarChart data={severityBreakdown} />
            </ChartCard>
            <ChartCard title="By Watched Technology">
              <HorizontalBarList rows={assetRows} />
            </ChartCard>
          </div>

          <div className="mb-4">
            <FeedFilters resultCount={total} />
          </div>
          <CveTable
            cves={rows}
            lastColumn={{
              header: "Matched Asset",
              render: (cve) => (
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded-[3px] bg-accent/10 border border-accent/30 text-accent">
                  {assetMap.get(cve.cveId) ?? "—"}
                </span>
              ),
            }}
          />
          <Pagination total={total} page={page} pageSize={pageSize} />
        </>
      )}
    </div>
  );
}
