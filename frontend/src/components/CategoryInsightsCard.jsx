import { ArrowDown, ArrowUp, Award, Utensils } from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

/**
 * Category Insights panel showing empty "-" slots for Highest Spending, Increased Spending, and Potential Saving.
 */
export default function CategoryInsightsCard({
  insights = null,
  staggerMs = 840,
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

  const rows = [
    {
      key: "highest",
      title: "Highest Spending",
      tone: "cat-insight-pink",
      Icon: Utensils,
      iconClass: "",
      value: insights?.highest ?? "-",
    },
    {
      key: "increased",
      title: "Increased Spending",
      tone: "cat-insight-green",
      Icon: ArrowUp,
      iconClass: "arrow-up-anim",
      value: insights?.increased ?? "-",
    },
    {
      key: "saving",
      title: "Potential Saving",
      tone: "cat-insight-blue",
      Icon: ArrowDown,
      iconClass: "arrow-down-anim",
      value: insights?.saving ?? "-",
    },
  ];

  return (
    <section
      ref={cardRef}
      className={`card glass-card ${revealClass} ${tabClass}`.trim()}
      data-panel={dataPanel || undefined}
      style={revealStyle}
      onMouseMove={handleMouseMove}
    >
      <div className="card-header">
        <div className="title-with-icon">
          <span className="card-title-icon" aria-hidden="true">
            <Award />
          </span>
          <h2 className="card-title">Category Insights</h2>
        </div>
      </div>

      <div className="category-insights-list">
        {rows.map(({ key, title, tone, Icon, iconClass, value }) => (
          <article key={key} className={`cat-insight-row ${tone}`}>
            <div className="cat-insight-icon" aria-hidden="true">
              <Icon className={iconClass} />
            </div>
            <div className="cat-insight-body">
              <h3 className="cat-insight-title">{title}</h3>
              <p className="cat-insight-value">{value}</p>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
