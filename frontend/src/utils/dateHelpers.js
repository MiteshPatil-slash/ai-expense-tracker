/**
 * Date helpers driven strictly by JavaScript's Date object (no hardcoded months/years).
 */

export function getGreetingByTime(date = new Date()) {
  const hour = date.getHours();
  if (hour >= 12 && hour < 17) return "Good Afternoon!";
  if (hour >= 17 && hour < 21) return "Good Evening!";
  if (hour >= 21 || hour < 5) return "Good Night!";
  return "Good Morning!";
}

export function getCurrentMonthYearLabel(date = new Date()) {
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function getRecentMonthOptions(count = 6, baseDate = new Date()) {
  const options = [];
  for (let i = 0; i < count; i += 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
    options.push({
      value: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`,
      label: d.toLocaleDateString("en-US", { month: "short", year: "numeric" })
    });
  }
  return options;
}

export function getLastSixMonthLabels(baseDate = new Date()) {
  const labels = [];
  for (let i = 5; i >= 0; i -= 1) {
    const d = new Date(baseDate.getFullYear(), baseDate.getMonth() - i, 1);
    labels.push(d.toLocaleDateString("en-US", { month: "short" }));
  }
  return labels;
}
