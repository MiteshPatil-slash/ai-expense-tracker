import { useCallback, useEffect, useRef, useState } from "react";
import {
  Award,
  BarChart3,
  CalendarRange,
  GitCompare,
  LayoutGrid,
  PieChart,
  RefreshCw,
  Shapes,
  TrendingUp,
  Wallet,
} from "lucide-react";
import Header from "../components/Header";
import SummaryCard from "../components/SummaryCard";
import CategoryDonutCard from "../components/CategoryDonutCard";
import SpendingTrendCard from "../components/SpendingTrendCard";
import InsightsCard from "../components/InsightsCard";
import ComparisonBarCard from "../components/ComparisonBarCard";
import CategoryInsightsCard from "../components/CategoryInsightsCard";
import { CATEGORIES } from "../constants/categories";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { analyticsService } from "../services/featureServices";
import { formatINR } from "../utils/formatters";

const ANALYTICS_TABS = [
  { id: "overview", label: "Overview", Icon: LayoutGrid },
  { id: "trends", label: "Trends", Icon: TrendingUp },
  { id: "categories", label: "Categories", Icon: Shapes },
  { id: "comparison", label: "Comparison", Icon: GitCompare },
];

export default function AnalyticsPage({
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
}) {
  const { selectedMonth, selectedYear, selectedDate, refreshKey } = useExpenseData();

  const [activeTab, setActiveTab] = useState("overview");
  const [isSwitching, setIsSwitching] = useState(false);
  const [replayTrigger, setReplayTrigger] = useState(0);
  const [tabIndicator, setTabIndicator] = useState({ x: 0, w: 0 });

  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const trackRef = useRef(null);
  const tabRefs = useRef({});
  const switchTimerRef = useRef(null);

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await analyticsService.getAnalytics({
        month: selectedMonth,
        year: selectedYear,
        date: selectedDate || undefined,
      });
      setAnalytics(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to load analytics data."));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, selectedDate, refreshKey]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  useEffect(() => {
    const updateIndicator = () => {
      const track = trackRef.current;
      const btn = tabRefs.current[activeTab];
      if (!track || !btn) return;
      const trackRect = track.getBoundingClientRect();
      const btnRect = btn.getBoundingClientRect();
      setTabIndicator({
        x: Math.round(btnRect.left - trackRect.left),
        w: Math.round(btnRect.width),
      });
    };

    const rafId = requestAnimationFrame(updateIndicator);
    window.addEventListener("resize", updateIndicator);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateIndicator);
    };
  }, [activeTab]);

  useEffect(
    () => () => {
      if (switchTimerRef.current) clearTimeout(switchTimerRef.current);
    },
    []
  );

  const handleSelectTab = (tabId) => {
    if (tabId === activeTab) return;
    setIsSwitching(true);
    if (switchTimerRef.current) clearTimeout(switchTimerRef.current);

    switchTimerRef.current = setTimeout(() => {
      setActiveTab(tabId);
      setReplayTrigger((count) => count + 1);
      setIsSwitching(false);
    }, 140);
  };

  const isVisible = (panelKey) =>
    activeTab === "overview" || activeTab === panelKey;

  const isHighlighted = (panelKey) =>
    activeTab !== "overview" && activeTab === panelKey;

  const isInitialLoading = loading && analytics === null;
  const summary = analytics?.summary || {};
  const categoryValues = analytics?.category_breakdown
    ? analytics.category_breakdown.map((item) => item.amount)
    : null;
  const comparisonData = analytics?.month_comparison
    ? {
        lastMonth: analytics.month_comparison.last_month,
        thisMonth: analytics.month_comparison.this_month,
      }
    : null;

  const trendDelta =
    summary.month_change_percent != null
      ? `${summary.month_change_percent > 0 ? "+" : ""}${summary.month_change_percent}%`
      : "-";

  const trendDirection =
    summary.month_change_percent == null || summary.month_change_percent === 0
      ? "neutral"
      : summary.month_change_percent > 0
      ? "up"
      : "down";

  const budgetProgress =
    summary.monthly_budget != null && summary.budget_used_percent > 0
      ? Math.min(1, Number(summary.budget_used_percent) / 100)
      : 0;

  return (
    <>
      <Header
        title="Analytics"
        subtitle="Understand your spending patterns and insights"
        PageIcon={BarChart3}
        isDrawerOpen={isDrawerOpen}
        onToggleDrawer={onToggleDrawer}
        onNavigate={onNavigate}
      />

      {error && (
        <div className="api-error-banner" role="alert">
          <span>{error}</span>
          <button
            type="button"
            className="btn-retry-inline"
            onClick={fetchAnalytics}
          >
            <RefreshCw aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="summary-grid" aria-label="Analytics Summary">
        <SummaryCard
          label="Total Spending"
          value={isInitialLoading ? "-" : formatINR(summary.total_spending ?? 0)}
          variant="summary-pink"
          iconVariant="icon-pink"
          Icon={Wallet}
          showSkeleton={isInitialLoading}
          staggerMs={280}
        />
        <SummaryCard
          label="Average Monthly"
          value={
            isInitialLoading
              ? "-"
              : summary.average_monthly > 0
              ? formatINR(summary.average_monthly)
              : "-"
          }
          variant="summary-lavender"
          iconVariant="icon-lavender"
          Icon={CalendarRange}
          trendMode="arrow"
          trendText={trendDelta}
          trendDirection={trendDirection}
          showSkeleton={isInitialLoading}
          staggerMs={350}
        />
        <SummaryCard
          label="Highest Category"
          value={isInitialLoading ? "-" : summary.highest_category || "-"}
          variant="summary-mint"
          iconVariant="icon-mint"
          Icon={Award}
          showSkeleton={isInitialLoading}
          staggerMs={420}
        />
        <SummaryCard
          label="Budget Used"
          value={
            isInitialLoading
              ? "-"
              : summary.monthly_budget != null
              ? `${summary.budget_used_percent ?? 0}%`
              : "-"
          }
          variant="summary-budget-used"
          iconVariant="icon-violet-soft"
          Icon={PieChart}
          showSkeleton={isInitialLoading}
          showProgressBar
          progress={budgetProgress}
          staggerMs={490}
        />
      </section>

      <nav className="tabs-bar" aria-label="Analytics view tabs">
        <div className="tabs-track" ref={trackRef}>
          <span
            className="tab-indicator"
            aria-hidden="true"
            style={{
              "--tab-x": `${tabIndicator.x}px`,
              "--tab-w": `${tabIndicator.w}px`,
            }}
          />
          {ANALYTICS_TABS.map(({ id, label, Icon }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                ref={(el) => {
                  tabRefs.current[id] = el;
                }}
                type="button"
                className={`tab-pill${isActive ? " is-active" : ""}`}
                aria-pressed={isActive}
                onClick={() => handleSelectTab(id)}
              >
                <Icon className="tab-icon" aria-hidden="true" />
                <span>{label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      <div
        className={`analytics-panels${isSwitching ? " is-switching" : ""}`}
      >
        <section className="middle-grid" aria-label="Category and Trend Overview">
          <CategoryDonutCard
            categories={CATEGORIES}
            data={categoryValues}
            bodyClassName="category-analytics-body"
            showMenu={false}
            showWaitingShimmer={!analytics?.has_data}
            staggerMs={580}
            dataPanel="categories"
            isTabHidden={!isVisible("categories")}
            isTabHighlighted={isHighlighted("categories")}
          />
          <SpendingTrendCard
            labels={analytics?.monthly_trends?.labels}
            data={analytics?.monthly_trends?.values}
            showMenu={false}
            replayTrigger={replayTrigger}
            staggerMs={650}
            dataPanel="trends"
            isTabHidden={!isVisible("trends")}
            isTabHighlighted={isHighlighted("trends")}
          />
          <InsightsCard
            mode="placeholder"
            insights={analytics?.key_insights}
            staggerMs={720}
            dataPanel="insights"
            isTabHidden={activeTab !== "overview"}
          />
        </section>

        <section
          className="bottom-grid analytics-bottom-grid"
          aria-label="Comparison and Category Insights"
        >
          <ComparisonBarCard
            data={comparisonData}
            replayTrigger={replayTrigger}
            staggerMs={780}
            dataPanel="comparison"
            isTabHidden={!isVisible("comparison")}
            isTabHighlighted={isHighlighted("comparison")}
          />
          <CategoryInsightsCard
            insights={analytics?.category_insights}
            staggerMs={840}
            dataPanel="categories"
            isTabHidden={!isVisible("categories")}
            isTabHighlighted={isHighlighted("categories")}
          />
        </section>
      </div>
    </>
  );
}
