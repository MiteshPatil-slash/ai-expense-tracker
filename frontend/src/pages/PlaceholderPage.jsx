import { useCallback, useEffect, useState } from "react";
import {
  Lightbulb,
  Plus,
  RefreshCw,
  Sparkles,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import Header from "../components/Header";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { insightsService } from "../services/featureServices";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

function getInsightVisual(tone, type) {
  if (tone === "mint" || type === "saving" || type === "positive") {
    return { toneClass: "insight-mint", Icon: Lightbulb };
  }
  if (tone === "peach" || type === "warning" || type === "spike" || type === "tip") {
    return { toneClass: "insight-peach", Icon: TriangleAlert };
  }
  return { toneClass: "insight-lavender", Icon: Wallet };
}

/**
 * Rule-based Financial Insights view powered by GET /api/insights.
 * Shows clean empty state when user has no expenses or budget recorded.
 */
export default function PlaceholderPage({
  title = "AI Insights",
  subtitle = "Rule-based spending observations, budget alerts, and savings suggestions",
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
  onOpenAddExpense,
}) {
  const { selectedMonth, selectedYear, selectedDate, refreshKey } = useExpenseData();
  const [insightsPayload, setInsightsPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(260);

  const fetchInsights = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await insightsService.getInsights({
        month: selectedMonth,
        year: selectedYear,
        date: selectedDate || undefined,
      });
      setInsightsPayload(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to load insights."));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, selectedDate, refreshKey]);

  useEffect(() => {
    fetchInsights();
  }, [fetchInsights]);

  const items = insightsPayload?.items || [];

  return (
    <>
      <Header
        title={title}
        subtitle={subtitle}
        PageIcon={Sparkles}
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
            onClick={fetchInsights}
          >
            <RefreshCw aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section
        ref={cardRef}
        className={`card glass-card ${
          loading || items.length === 0 ? "table-card" : "insights-full-card"
        } ${revealClass}`}
        style={revealStyle}
        onMouseMove={handleMouseMove}
      >
        {loading ? (
          <div className="table-loading-state" role="status" aria-live="polite">
            <span className="tx-loading-spinner" aria-hidden="true" />
            <span>Analyzing your spending patterns...</span>
          </div>
        ) : items.length > 0 ? (
          <>
            <div className="card-header">
              <div className="insights-title">
                <span className="ai-sparkle-icon" aria-hidden="true">
                  <Sparkles />
                </span>
                <h2 className="card-title">Personalized Insights</h2>
              </div>
            </div>

            <div className="insights-full-grid">
              {items.map((item) => {
                const { toneClass, Icon } = getInsightVisual(item.tone, item.type);
                return (
                  <article key={item.id} className={`insight-item ${toneClass}`}>
                    <div className="insight-icon-wrap" aria-hidden="true">
                      <Icon />
                    </div>
                    <div className="insight-body">
                      <h3 className="insight-heading">{item.title}</h3>
                      <p className="insight-placeholder-text">{item.message}</p>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        ) : (
          <div className="table-empty-state">
            <div className="empty-illustration-wrap" aria-hidden="true">
              <Sparkles className="empty-sparkle empty-sparkle-1" />
              <Sparkles className="empty-sparkle empty-sparkle-2" />
              <div className="page-header-icon empty-illustration-float">
                <Sparkles />
              </div>
            </div>
            <p className="empty-state-title">No data yet</p>
            <button
              type="button"
              className="btn-empty-add"
              onClick={onOpenAddExpense}
            >
              <Plus className="btn-icon-sm" aria-hidden="true" />
              <span>Add Expense</span>
              <span className="btn-shine" aria-hidden="true" />
            </button>
          </div>
        )}
      </section>
    </>
  );
}
