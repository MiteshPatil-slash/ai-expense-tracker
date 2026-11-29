import { useEffect, useMemo, useRef } from "react";
import Chart from "chart.js/auto";
import { MoreHorizontal } from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { getLastSixMonthLabels } from "../utils/dateHelpers";
import { prefersReducedMotion } from "../utils/motionHelpers";

/**
 * Monthly Spending Trend line/area chart card.
 * Uses provided labels/data or falls back to dynamic 6-month Date labels in empty state.
 */
export default function SpendingTrendCard({
  labels = null,
  data = null,
  showMenu = true,
  replayTrigger = 0,
  staggerMs = 670,
  dataPanel = null,
  isTabHidden = false,
  isTabHighlighted = false,
}) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  const monthLabels = useMemo(
    () => (Array.isArray(labels) && labels.length > 0 ? labels : getLastSixMonthLabels()),
    [labels]
  );
  const hasData =
    Array.isArray(data) && data.some((val) => Number(val) > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reduced = prefersReducedMotion();
    let gridAlpha = reduced || hasData ? 1 : 0;
    let labelsAlpha = reduced || hasData ? 1 : 0;
    let rafId = null;

    const lastPointPulsePlugin = {
      id: "lastPointPulse",
      afterDatasetsDraw(chart) {
        if (!hasData) return;
        const meta = chart.getDatasetMeta(0);
        if (!meta?.data?.length) return;
        const lastPoint = meta.data[meta.data.length - 1];
        if (!lastPoint) return;

        const { ctx } = chart;
        ctx.save();
        ctx.beginPath();
        ctx.arc(lastPoint.x, lastPoint.y, 10, 0, Math.PI * 2);
        ctx.fillStyle = "rgba(124, 58, 237, 0.16)";
        ctx.fill();
        ctx.restore();
      },
    };

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const ctx = canvas.getContext("2d");
    const gradient = ctx.createLinearGradient(0, 0, 0, 220);
    gradient.addColorStop(0, "rgba(124, 58, 237, 0.24)");
    gradient.addColorStop(1, "rgba(124, 58, 237, 0)");

    const chart = new Chart(canvas, {
      type: "line",
      data: {
        labels: monthLabels,
        datasets: [
          {
            label: "Monthly Spending",
            data: hasData ? data : [],
            borderColor: "#7c3aed",
            borderWidth: 3,
            tension: 0.4,
            fill: true,
            backgroundColor: gradient,
            pointRadius: hasData ? 4.5 : 0,
            pointHoverRadius: 7,
            pointBackgroundColor: "#ffffff",
            pointBorderColor: "#7c3aed",
            pointBorderWidth: 2.5,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced
          ? false
          : {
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
              label(context) {
                return ` ₹${Number(context.parsed.y || 0).toLocaleString("en-IN")}`;
              },
            },
          },
        },
        scales: {
          x: {
            grid: { display: false },
            border: { display: false },
            ticks: {
              color: () => `rgba(107, 114, 128, ${labelsAlpha})`,
              font: { family: "Inter", size: 12, weight: "500" },
              padding: 8,
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: hasData ? undefined : 100,
            border: { display: false },
            grid: {
              color: () => `rgba(139, 92, 246, ${0.1 * gridAlpha})`,
              drawTicks: false,
            },
            ticks: {
              display: hasData,
              color: "#6b7280",
              font: { family: "Inter", size: 11 },
              callback(val) {
                return `₹${Number(val).toLocaleString("en-IN")}`;
              },
            },
          },
        },
      },
      plugins: [lastPointPulsePlugin],
    });

    chartRef.current = chart;

    if (!reduced && !hasData) {
      const startTime = performance.now();
      const step = (now) => {
        const elapsed = now - startTime;
        gridAlpha = Math.min(1, elapsed / 450);
        labelsAlpha = Math.min(1, Math.max(0, (elapsed - 160) / 420));
        chart.draw();
        if (elapsed < 620) {
          rafId = requestAnimationFrame(step);
        }
      };
      rafId = requestAnimationFrame(step);
    }

    return () => {
      if (rafId) cancelAnimationFrame(rafId);
      chart.destroy();
      chartRef.current = null;
    };
  }, [data, hasData, monthLabels, replayTrigger]);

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
        <h2 className="card-title">Monthly Spending Trend</h2>
        {showMenu && (
          <button
            type="button"
            className="card-menu-btn"
            aria-label="Spending trend options"
          >
            <MoreHorizontal aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="trend-chart-wrapper">
        <canvas
          ref={canvasRef}
          aria-label="Monthly Spending Trend chart"
        />
        {!hasData && (
          <div className="chart-empty-state">
            <span className="empty-pill">No data yet</span>
          </div>
        )}
      </div>
    </section>
  );
}
