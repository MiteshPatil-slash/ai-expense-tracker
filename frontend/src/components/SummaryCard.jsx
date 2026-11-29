import { ArrowDown, ArrowUp } from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

export default function SummaryCard({
  label,
  value = "-",
  variant = "summary-lavender",
  iconVariant = "icon-lavender",
  Icon,
  showSkeleton = false,
  skeletonShort = false,
  trendMode = "none", // "none" | "skeleton" | "dash" | "arrow"
  trendText = "-",
  trendDirection = "neutral", // "up" | "down" | "neutral"
  showProgressBar = false,
  progress = 0,
  staggerMs = 280
}) {
  const onMouseMove = useCursorGlow();
  const { ref, revealClass, revealStyle } = useScrollReveal(staggerMs);

  return (
    <article
      ref={ref}
      className={`card glass-card summary-card ${variant} reveal-card ${revealClass}`}
      style={revealStyle}
      onMouseMove={onMouseMove}
    >
      <div className={`summary-icon-box ${iconVariant}`} aria-hidden="true">
        <Icon />
      </div>

      <div className="summary-content">
        <div className="summary-top-row">
          <span className="summary-label">{label}</span>

          {trendMode === "skeleton" && (
            <span className="trend-badge is-empty" aria-label="Trend placeholder">
              <span className="skeleton-line skeleton-badge" />
            </span>
          )}

          {trendMode === "dash" && (
            <span className="trend-badge is-empty" aria-label="Trend slot">
              -
            </span>
          )}

          {trendMode === "arrow" && (
            <span className="trend-badge is-empty" aria-label="Trend indicator">
              {trendDirection === "up" && (
                <ArrowUp className="trend-arrow-icon arrow-up-anim" aria-hidden="true" />
              )}
              {trendDirection === "down" && (
                <ArrowDown className="trend-arrow-icon arrow-down-anim" aria-hidden="true" />
              )}
              <span className="trend-value">{trendText}</span>
            </span>
          )}
        </div>

        <div className="summary-value-slot">
          {!showSkeleton ? (
            <span className="summary-value">{value}</span>
          ) : (
            <span
              className={`skeleton-line ${skeletonShort ? "skeleton-value-short" : "skeleton-value"}`}
              aria-hidden="true"
            />
          )}
        </div>

        {showProgressBar && (
          <div
            className="progress-track"
            role="progressbar"
            aria-label="Monthly budget used"
            aria-valuemin="0"
            aria-valuemax="100"
            aria-valuenow={Math.round(progress * 100)}
          >
            <div className="progress-fill" style={{ "--progress": String(progress) }} />
          </div>
        )}
      </div>
    </article>
  );
}
