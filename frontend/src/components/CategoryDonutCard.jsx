import { useEffect, useMemo, useRef, useState } from "react";
import Chart from "chart.js/auto";
import { MoreHorizontal } from "lucide-react";
import CategoryIcon from "./CategoryIcon";
import { CATEGORIES } from "../constants/categories";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { prefersReducedMotion } from "../utils/motionHelpers";

/**
 * Reusable category breakdown donut chart card.
 * Renders an empty gray placeholder ring with "-" center value until real data is provided.
 */
export default function CategoryDonutCard({
  categories = CATEGORIES,
  data = null,
  stacked = false,
  showMenu = true,
  showAmounts = true,
  showIcons = true,
  showWaitingShimmer = false,
  bodyClassName = "category-body",
  staggerMs = 600,
  dataPanel = null,
  isTabHidden = false,
  isTabHighlighted = false,
}) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const [hoveredIndex, setHoveredIndex] = useState(null);
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  const values = useMemo(() => {
    if (!Array.isArray(data) || data.length === 0) return [];
    return categories.map((_, idx) => Number(data[idx] || 0));
  }, [categories, data]);

  const total = useMemo(
    () => values.reduce((sum, val) => sum + val, 0),
    [values]
  );
  const hasData = total > 0;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reduced = prefersReducedMotion();

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const chart = new Chart(canvas, {
      type: "doughnut",
      data: hasData
        ? {
            labels: categories.map((cat) => cat.name),
            datasets: [
              {
                data: values,
                backgroundColor: categories.map((cat) => cat.color),
                borderColor: "#ffffff",
                borderWidth: 2,
                hoverOffset: 8,
              },
            ],
          }
        : {
            labels: ["No data yet"],
            datasets: [
              {
                data: [1],
                backgroundColor: ["#eef0f7"],
                borderWidth: 0,
                hoverOffset: 0,
              },
            ],
          },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        cutout: "74%",
        rotation: 0,
        animation: reduced
          ? false
          : {
              animateRotate: true,
              animateScale: true,
              duration: 900,
              easing: "easeOutQuart",
            },
        plugins: {
          legend: { display: false },
          tooltip: {
            enabled: hasData,
            backgroundColor: "rgba(30, 27, 75, 0.92)",
            padding: 10,
            cornerRadius: 10,
            callbacks: {
              label(ctx) {
                const amount = Number(ctx.parsed || 0);
                const pct = total > 0 ? Math.round((amount / total) * 100) : 0;
                return ` ${ctx.label}: ₹${amount.toLocaleString("en-IN")} (${pct}%)`;
              },
            },
          },
        },
        onHover(_event, elements) {
          if (!hasData) {
            setHoveredIndex(null);
            return;
          }
          setHoveredIndex(elements.length > 0 ? elements[0].index : null);
        },
      },
    });

    chartRef.current = chart;

    return () => {
      chart.destroy();
      chartRef.current = null;
    };
  }, [categories, hasData, total, values]);

  const handleLegendEnter = (index) => {
    setHoveredIndex(index);
    const chart = chartRef.current;
    if (chart && hasData) {
      chart.setActiveElements([{ datasetIndex: 0, index }]);
      chart.update("none");
    }
  };

  const handleLegendLeave = () => {
    setHoveredIndex(null);
    const chart = chartRef.current;
    if (chart && hasData) {
      chart.setActiveElements([]);
      chart.update("none");
    }
  };

  const tabClass = isTabHidden
    ? "is-tab-hidden"
    : isTabHighlighted
    ? "is-tab-highlighted"
    : "";

  return (
    <section
      ref={cardRef}
      className={`card glass-card ${revealClass} ${tabClass}`.trim()}
      data-panel={dataPanel || undefined}
      style={revealStyle}
      onMouseMove={handleMouseMove}
    >
      <div className="card-header">
        <h2 className="card-title">Spending by Category</h2>
        {showMenu && (
          <button
            type="button"
            className="card-menu-btn"
            aria-label="Category chart options"
          >
            <MoreHorizontal aria-hidden="true" />
          </button>
        )}
      </div>

      <div
        className={
          stacked ? "category-stacked-body" : bodyClassName
        }
      >
        <div
          className={`donut-wrapper${hasData ? " has-data" : ""}`}
        >
          <canvas
            ref={canvasRef}
            aria-label="Spending by Category donut chart"
          />
          {showWaitingShimmer && (
            <span className="donut-shimmer-arc" aria-hidden="true" />
          )}
          <div className="donut-center">
            <span className="donut-center-label">Total</span>
            <strong className="donut-center-value">
              {hasData ? `₹${total.toLocaleString("en-IN")}` : "-"}
            </strong>
          </div>
        </div>

        <ul className="category-legend">
          {categories.map((cat, idx) => {
            const amount = hasData ? values[idx] : 0;
            const pct =
              hasData && total > 0 ? Math.round((amount / total) * 100) : 0;

            return (
              <li
                key={cat.name}
                className={`legend-row${
                  hoveredIndex === idx ? " is-highlighted" : ""
                }`}
                onMouseEnter={() => handleLegendEnter(idx)}
                onMouseLeave={handleLegendLeave}
              >
                <span className="legend-left">
                  <span
                    className={`legend-dot ${cat.dotClass}`}
                    aria-hidden="true"
                  />
                  {showIcons && (
                    <CategoryIcon name={cat.icon} className="legend-icon" />
                  )}
                  <span className="legend-name">{cat.name}</span>
                </span>
                <span className="legend-right">
                  <span className="legend-percent">
                    {hasData ? `${pct}%` : "-"}
                  </span>
                  {showAmounts && (
                    <span className="legend-amount">
                      {hasData ? `₹${amount.toLocaleString("en-IN")}` : "-"}
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
