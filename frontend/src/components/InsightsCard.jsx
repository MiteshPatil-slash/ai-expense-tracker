import { Lightbulb, Sparkles, TriangleAlert, Wallet } from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

const DEFAULT_INSIGHT_SLOTS = [
  {
    key: "summary",
    title: "Monthly Summary",
    tone: "insight-lavender",
    Icon: Wallet,
  },
  {
    key: "saving",
    title: "Saving Opportunity",
    tone: "insight-mint",
    Icon: Lightbulb,
  },
  {
    key: "alert",
    title: "Budget Alert",
    tone: "insight-peach",
    Icon: TriangleAlert,
  },
];

/**
 * AI / Key Insights card supporting skeleton bars (Dashboard) and "No data yet" placeholders (Analytics).
 */
export default function InsightsCard({
  mode = "skeleton",
  insights = null,
  staggerMs = 740,
  dataPanel = null,
  isTabHidden = false,
  isTabHighlighted = false,
}) {
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  const tabClass = isTabHidden
    ? "is-tab-hidden"
    : isTabHighlighted
    ? "is-tab-highlighted"
    : "";

  return (
    <section
      ref={cardRef}
      className={`card glass-card insights-card ${revealClass} ${tabClass}`.trim()}
      data-panel={dataPanel || undefined}
      style={revealStyle}
      onMouseMove={handleMouseMove}
    >
      <div className="card-header">
        <div className="insights-title">
          <span className="ai-sparkle-icon" aria-hidden="true">
            <Sparkles />
          </span>
          <h2 className="card-title">
            {mode === "placeholder" ? "Key Insights" : "AI Insights"}
          </h2>
        </div>
      </div>

      <div className="insights-list">
        {DEFAULT_INSIGHT_SLOTS.map(({ key, title, tone, Icon }) => {
          const text = insights?.[key] ?? null;

          return (
            <article key={key} className={`insight-item ${tone}`}>
              <div className="insight-icon-wrap" aria-hidden="true">
                <Icon />
              </div>
              <div className="insight-body">
                <h3 className="insight-heading">{title}</h3>
                {text ? (
                  <p className="insight-placeholder-text">{text}</p>
                ) : mode === "placeholder" ? (
                  <p className="insight-placeholder-text">No data yet</p>
                ) : (
                  <div className="insight-skeletons" aria-hidden="true">
                    <span className="skeleton-line skeleton-full" />
                    <span
                      className={`skeleton-line ${
                        key === "saving"
                          ? "skeleton-two-third"
                          : "skeleton-three-quarter"
                      }`}
                    />
                  </div>
                )}
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}
