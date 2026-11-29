/**
 * Single source of truth for SpendWise AI expense categories.
 * All legends, dropdowns, quick filters, and chart datasets derive from this list.
 */
export const CATEGORIES = [
  { name: "Food", icon: "utensils", color: "#f472b6", dotClass: "dot-food" },
  { name: "Transport", icon: "car", color: "#38bdf8", dotClass: "dot-transport" },
  { name: "Shopping", icon: "shopping-bag", color: "#a78bfa", dotClass: "dot-shopping" },
  { name: "Education", icon: "book-open", color: "#34d399", dotClass: "dot-education" },
  { name: "Bills", icon: "zap", color: "#fbbf24", dotClass: "dot-bills" },
  { name: "Entertainment", icon: "film", color: "#c084fc", dotClass: "dot-entertainment" },
  { name: "Groceries", icon: "shopping-cart", color: "#4ade80", dotClass: "dot-groceries" },
  { name: "Others", icon: "layers", color: "#fb923c", dotClass: "dot-others" }
];

/**
 * Dashboard compact legend categories (5 core groups)
 */
export const DASHBOARD_LEGEND_CATEGORIES = CATEGORIES.filter((cat) =>
  ["Food", "Transport", "Shopping", "Education", "Others"].includes(cat.name)
);
