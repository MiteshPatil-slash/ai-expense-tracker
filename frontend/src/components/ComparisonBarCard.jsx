import { useEffect, useMemo, useRef } from "react";
import Chart from "chart.js/auto";
import { CATEGORIES } from "../constants/categories";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";
import { prefersReducedMotion } from "../utils/motionHelpers";

/**
 * Grouped bar chart comparing Last Month vs This Month across the 8 fixed categories.
 * Keeps Y-axis labels hidden and shows "No data yet" overlay when empty.
 */
export default function ComparisonBarCard({
  data = null,
  replayTrigger = 0,
  staggerMs = 780,
  dataPanel = null,
  isTabHidden = false,
  isTabHighlighted = false,
}) {
  const canvasRef = useRef(null);
  const chartRef = useRef(null);
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  const categoryLabels = useMemo(
    () => CATEGORIES.map((cat) => cat.name),
    []
  );

  const lastMonthValues = useMemo(
    () =>
      Array.isArray(data?.lastMonth)
        ? CATEGORIES.map((_, idx) => Number(data.lastMonth[idx] || 0))
        : [],
    [data]
  );

  const thisMonthValues = useMemo(
    () =>
      Array.isArray(data?.thisMonth)
        ? CATEGORIES.map((_, idx) => Number(data.thisMonth[idx] || 0))
        : [],
    [data]
  );

  const hasData =
    lastMonthValues.some((v) => v > 0) || thisMonthValues.some((v) => v > 0);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    const reduced = prefersReducedMotion();
    let baselineProgress = reduced || hasData ? 1 : 0;
    let labelsAlpha = reduced || hasData ? 1 : 0;
    let rafId = null;

    const comparisonMotionPlugin = {
      id: "comparisonMotion",
      afterDraw(chart) {
        const { ctx, chartArea, scales } = chart;
        if (!chartArea || !scales?.x) return;

        // Progressive X-axis baseline draw in empty/animated state
        const yBottom = scales.y.bottom;
        const left = chartArea.left;
        const width = (chartArea.right - chartArea.left) * baselineProgress;

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(left, yBottom);
        ctx.lineTo(left + width, yBottom);
        ctx.strokeStyle = "rgba(139, 92, 246, 0.22)";
        ctx.lineWidth = 1.5;
        ctx.stroke();
        ctx.restore();

        // Draw value tags above bars when real data exists
        if (!hasData) return;
        ctx.save();
        ctx.font = "600 11px Inter, sans-serif";
        ctx.fillStyle = "#4b5563";
        ctx.textAlign = "center";

        chart.data.datasets.forEach((dataset, dsIdx) => {
          const meta = chart.getDatasetMeta(dsIdx);
          meta.data.forEach((bar, index) => {
            const rawVal = Number(dataset.data[index] || 0);
            if (rawVal <= 0) return;
            const currentHeight = Math.max(0, yBottom - bar.y);
            const fullVal = rawVal;
            const barBaseRatio =
              bar.height > 0 ? Math.min(1, currentHeight / bar.height) : 1;
            const shownVal = Math.round(fullVal * barBaseRatio);
            if (shownVal > 0) {
              ctx.fillText(`₹${shownVal.toLocaleString("en-IN")}`, bar.x, bar.y - 6);
            }
          });
        });

        ctx.restore();
      },
    };

    if (chartRef.current) {
      chartRef.current.destroy();
      chartRef.current = null;
    }

    const chart = new Chart(canvas, {
      type: "bar",
      data: {
        labels: categoryLabels,
        datasets: [
          {
            label: "Last Month",
            data: hasData ? lastMonthValues : [],
            backgroundColor: "#c4b5fd",
            borderRadius: { topLeft: 8, topRight: 8 },
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68,
          },
          {
            label: "This Month",
            data: hasData ? thisMonthValues : [],
            backgroundColor: "#7c3aed",
            borderRadius: { topLeft: 8, topRight: 8 },
            borderSkipped: false,
            barPercentage: 0.72,
            categoryPercentage: 0.68,
          },
        ],
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: reduced
          ? false
          : {
              duration: 950,
              easing: "easeOutBack",
              delay(ctx) {
                if (ctx.type !== "data") return 0;
                return ctx.dataIndex * 90 + ctx.datasetIndex * 120;
              },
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
                return ` ${context.dataset.label}: ₹${Number(
                  context.parsed.y || 0
                ).toLocaleString("en-IN")}`;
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
              font: { family: "Inter", size: 11.5, weight: "500" },
              padding: 8,
            },
          },
          y: {
            beginAtZero: true,
            suggestedMax: hasData ? undefined : 100,
            border: { display: false },
            grid: {
              color: "rgba(139, 92, 246, 0.1)",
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
      plugins: [comparisonMotionPlugin],
    });

    chartRef.current = chart;

    if (!reduced && !hasData) {
      const startTime = performance.now();
      const step = (now) => {
        const elapsed = now - startTime;
        baselineProgress = Math.min(1, elapsed / 520);
        labelsAlpha = Math.min(1, Math.max(0, (elapsed - 180) / 440));
        chart.draw();
        if (elapsed < 660) {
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
  }, [categoryLabels, hasData, lastMonthValues, replayTrigger, thisMonthValues]);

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
        <h2 className="card-title">Monthly Comparison</h2>
        <div className="comparison-legend" aria-label="Chart legend">
          <span className="comp-legend-item">
            <span className="comp-dot comp-dot-last" aria-hidden="true" />
            Last Month
          </span>
          <span className="comp-legend-item">
            <span className="comp-dot comp-dot-this" aria-hidden="true" />
            This Month
          </span>
        </div>
      </div>

      <div className="comparison-chart-wrapper">
        <canvas
          ref={canvasRef}
          aria-label="Monthly Comparison bar chart"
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
