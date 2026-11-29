import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowRight,
  Coins,
  PiggyBank,
  PieChart,
  Plus,
  RefreshCw,
  Sparkles,
  Wallet,
} from "lucide-react";
import Header from "../components/Header";
import SummaryCard from "../components/SummaryCard";
import CategoryDonutCard from "../components/CategoryDonutCard";
import SpendingTrendCard from "../components/SpendingTrendCard";
import InsightsCard from "../components/InsightsCard";
import CategoryIcon from "../components/CategoryIcon";
import {
  CATEGORIES,
  DASHBOARD_LEGEND_CATEGORIES,
} from "../constants/categories";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { dashboardService } from "../services/featureServices";
import { formatINR } from "../utils/formatters";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

export default function DashboardPage({
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
  onOpenAddExpense,
}) {
  const { selectedMonth, selectedYear, selectedDate, refreshKey, setNotifications } =
    useExpenseData();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleMouseMove = useCursorGlow();
  const {
    ref: recentRef,
    revealClass: recentRevealClass,
    revealStyle: recentRevealStyle,
  } = useScrollReveal(760);
  const {
    ref: promoRef,
    revealClass: promoRevealClass,
    revealStyle: promoRevealStyle,
  } = useScrollReveal(830);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await dashboardService.getDashboard({
        month: selectedMonth,
        year: selectedYear,
        date: selectedDate || undefined,
      });
      setDashboard(data);
      setNotifications(data.notifications || []);
    } catch (err) {
      setError(extractApiError(err, "Unable to load dashboard data."));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, selectedDate, refreshKey, setNotifications]);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const isInitialLoading = loading && dashboard === null;
  const summary = dashboard?.summary || {};
  const recentExpenses = dashboard?.recent_expenses || [];

  const categoryChartConfig = useMemo(() => {
    const fullValues = dashboard?.category_spending?.values;
    const compactValues = dashboard?.category_spending?.compact_values;
    if (!Array.isArray(fullValues)) {
      return { categories: DASHBOARD_LEGEND_CATEGORIES, data: null };
    }
    const extraCategoryIndices = [4, 5, 6]; // Bills, Entertainment, Groceries
    const hasExtraCats = extraCategoryIndices.some(
      (idx) => Number(fullValues[idx] || 0) > 0
    );
    if (hasExtraCats) {
      return { categories: CATEGORIES, data: fullValues };
    }
    return { categories: DASHBOARD_LEGEND_CATEGORIES, data: compactValues };
  }, [dashboard]);

  const budgetProgress =
    dashboard?.has_budget && summary.budget_used_percent > 0
      ? Math.min(1, Number(summary.budget_used_percent) / 100)
      : 0;

  return (
    <>
      <Header
        showGreeting
        subtitle="Here's your spending overview"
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
            onClick={fetchDashboard}
          >
            <RefreshCw aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="summary-grid" aria-label="Monthly Financial Summary">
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
          label="Monthly Budget"
          value={
            isInitialLoading
              ? "-"
              : summary.monthly_budget != null
              ? formatINR(summary.monthly_budget)
              : "Not set"
          }
          variant="summary-lavender"
          iconVariant="icon-lavender"
          Icon={PiggyBank}
          showSkeleton={isInitialLoading}
          staggerMs={350}
        />
        <SummaryCard
          label="Remaining Budget"
          value={
            isInitialLoading
              ? "-"
              : summary.remaining_budget != null
              ? formatINR(summary.remaining_budget)
              : "-"
          }
          variant="summary-mint"
          iconVariant="icon-mint"
          Icon={Coins}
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
          skeletonShort
          showProgressBar
          progress={budgetProgress}
          staggerMs={490}
        />
      </section>

      <section className="middle-grid" aria-label="Spending Visualizations">
        <CategoryDonutCard
          categories={categoryChartConfig.categories}
          data={categoryChartConfig.data}
          staggerMs={560}
        />
        <SpendingTrendCard
          labels={dashboard?.monthly_trends?.labels}
          data={dashboard?.monthly_trends?.values}
          staggerMs={630}
        />
        <InsightsCard
          mode={isInitialLoading ? "skeleton" : "placeholder"}
          insights={dashboard?.insights}
          staggerMs={700}
        />
      </section>

      <section className="bottom-grid" aria-label="Recent Activity and Actions">
        <section
          ref={recentRef}
          className={`card glass-card ${recentRevealClass}`}
          style={recentRevealStyle}
          onMouseMove={handleMouseMove}
        >
          <div className="card-header">
            <div className="transactions-title-group">
              <h2 className="card-title">Recent Transactions</h2>
              <span className="empty-status-badge">
                {isInitialLoading
                  ? "Loading..."
                  : recentExpenses.length > 0
                  ? `${summary.expense_count || recentExpenses.length} recorded`
                  : "No transactions yet"}
              </span>
            </div>
            <button
              type="button"
              className="view-all-link"
              onClick={() => onNavigate("/transactions")}
            >
              View All
              <ArrowRight aria-hidden="true" />
            </button>
          </div>

          <div
            className="transactions-list"
            id="dashboard-recent-transactions"
            aria-label="Recent transactions"
          >
            {isInitialLoading ? (
              [0, 1, 2].map((rowIdx) => (
                <div
                  key={rowIdx}
                  className="transaction-skeleton-row"
                  aria-hidden="true"
                >
                  <span className="skeleton-circle" />
                  <div className="transaction-skeleton-lines">
                    <span
                      className={`skeleton-line ${
                        rowIdx === 1 ? "skeleton-tx-title-alt" : "skeleton-tx-title"
                      }`}
                    />
                    <span
                      className={`skeleton-line ${
                        rowIdx === 1 ? "skeleton-tx-sub-short" : "skeleton-tx-sub"
                      }`}
                    />
                  </div>
                  <span className="transaction-amount-placeholder">-</span>
                </div>
              ))
            ) : recentExpenses.length === 0 ? (
              <div className="recent-empty-box">
                <p className="empty-state-title">No transactions yet</p>
                <p className="recent-empty-sub">
                  Add an expense to see your latest activity here.
                </p>
              </div>
            ) : (
              recentExpenses.map((exp) => {
                const catMeta =
                  CATEGORIES.find((c) => c.name === exp.category) ||
                  CATEGORIES[CATEGORIES.length - 1];
                return (
                  <div key={exp.id} className="tx-recent-row">
                    <span
                      className={`tx-recent-icon-box ${catMeta.dotClass}`}
                      aria-hidden="true"
                    >
                      <CategoryIcon name={catMeta.icon} />
                    </span>
                    <div className="tx-recent-meta">
                      <span className="tx-recent-title">{exp.description}</span>
                      <span className="tx-recent-sub">
                        {exp.expense_date} · {exp.category}
                        {exp.payment_method ? ` · ${exp.payment_method}` : ""}
                      </span>
                    </div>
                    <strong className="tx-recent-amount">
                      {formatINR(exp.amount)}
                    </strong>
                  </div>
                );
              })
            )}
          </div>
        </section>

        <section
          ref={promoRef}
          className={`card promo-card ${promoRevealClass}`}
          style={promoRevealStyle}
        >
          <div>
            <h2 className="promo-title">Add a New Expense</h2>
            <p className="promo-description">
              Enter your spending description and let SpendWise AI organize
              and analyze your expenses cleanly.
            </p>
            <button
              type="button"
              className="btn-promo-add"
              onClick={onOpenAddExpense}
            >
              <Plus className="promo-btn-icon" aria-hidden="true" />
              <span>Add Expense</span>
              <span className="btn-shine" aria-hidden="true" />
              <span className="btn-pulse-ring" aria-hidden="true" />
            </button>
          </div>

          <div className="promo-illustration" aria-hidden="true">
            <Sparkles className="promo-sparkle sparkle-1" />
            <Sparkles className="promo-sparkle sparkle-2" />
            <Sparkles className="promo-sparkle sparkle-3" />

            <div className="floating-receipt">
              <div className="receipt-card-body">
                <div className="receipt-top-bar">
                  <span className="receipt-dot" />
                  <span className="receipt-dot" />
                  <span className="receipt-dot" />
                </div>
                <div className="receipt-lines">
                  <span className="receipt-line line-long" />
                  <span className="receipt-line line-mid" />
                  <span className="receipt-divider" />
                  <span className="receipt-line line-short" />
                  <span className="receipt-line line-long" />
                </div>
                <div className="receipt-zigzag" />
              </div>
              <div className="rupee-badge">₹</div>
            </div>
            <div className="receipt-shadow" />
          </div>
        </section>
      </section>
    </>
  );
}
