import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeftRight,
  ArrowUpDown,
  ArrowUpRight,
  Calculator,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  Download,
  Image as ImageIcon,
  ListFilter,
  Pencil,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Wallet,
} from "lucide-react";
import Header from "../components/Header";
import SummaryCard from "../components/SummaryCard";
import CategoryDonutCard from "../components/CategoryDonutCard";
import CategoryIcon from "../components/CategoryIcon";
import { CATEGORIES } from "../constants/categories";
import { useAuth } from "../context/AuthContext";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { expenseService } from "../services/expenseService";
import { getRecentMonthOptions } from "../utils/dateHelpers";
import { formatINR } from "../utils/formatters";
import {
  downloadTransactionsCSV,
  downloadTransactionsPicture,
} from "../utils/exportTransactions";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

const PAYMENT_OPTIONS = ["All Payments", "UPI", "Cash", "Card", "Bank Transfer"];

const QUICK_FILTERS = [
  { id: "all", label: "All", Icon: ListFilter },
  { id: "month", label: "This Month", Icon: Calendar },
  { id: "highest", label: "Highest", Icon: ArrowUpRight },
  { id: "ai", label: "AI Categorized", Icon: Sparkles },
];

export default function TransactionsPage({
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
  onOpenAddExpense,
  onOpenEditExpense,
  onOpenDeleteExpense,
}) {
  const { user } = useAuth();
  const { refreshKey } = useExpenseData();

  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("All Categories");
  const [selectedPayment, setSelectedPayment] = useState("All Payments");

  const monthFilterOptions = useMemo(
    () => [{ value: "all", label: "All Months" }, ...getRecentMonthOptions(6)],
    []
  );
  const [selectedMonthOpt, setSelectedMonthOpt] = useState({
    value: "all",
    label: "All Months",
  });
  const [openDropdown, setOpenDropdown] = useState(null);

  const [sortColumn, setSortColumn] = useState("date");
  const [sortDirection, setSortDirection] = useState("descending");
  const [activeQuickFilter, setActiveQuickFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [txResponse, setTxResponse] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");

  const toolbarRef = useRef(null);
  const qfListRef = useRef(null);
  const qfItemRefs = useRef({});
  const [qfIndicator, setQfIndicator] = useState({ y: 0, h: 40 });

  const handleMouseMove = useCursorGlow();
  const {
    ref: toolbarRevealRef,
    revealClass: toolbarRevealClass,
    revealStyle: toolbarRevealStyle,
  } = useScrollReveal(520);
  const {
    ref: tableRevealRef,
    revealClass: tableRevealClass,
    revealStyle: tableRevealStyle,
  } = useScrollReveal(580);
  const {
    ref: qfRevealRef,
    revealClass: qfRevealClass,
    revealStyle: qfRevealStyle,
  } = useScrollReveal(560);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setPage(1);
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (toolbarRef.current && !toolbarRef.current.contains(event.target)) {
        setOpenDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, []);

  useEffect(() => {
    const updateQfIndicator = () => {
      const container = qfListRef.current;
      const activeBtn = qfItemRefs.current[activeQuickFilter];
      if (!container || !activeBtn) return;

      const listRect = container.getBoundingClientRect();
      const itemRect = activeBtn.getBoundingClientRect();
      setQfIndicator({
        y: Math.round(itemRect.top - listRect.top),
        h: Math.round(itemRect.height),
      });
    };

    const rafId = requestAnimationFrame(updateQfIndicator);
    window.addEventListener("resize", updateQfIndicator);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("resize", updateQfIndicator);
    };
  }, [activeQuickFilter]);

  const fetchExpenses = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = {
        search: debouncedSearch,
        category: selectedCategory,
        payment_method: selectedPayment,
        quick_filter: activeQuickFilter,
        sort_by: sortColumn,
        sort_order: sortDirection === "ascending" ? "asc" : "desc",
        page,
        limit: 8,
      };

      if (selectedMonthOpt.value !== "all") {
        const [yStr, mStr] = selectedMonthOpt.value.split("-");
        params.year = Number(yStr);
        params.month = Number(mStr);
      }

      const data = await expenseService.getExpenses(params);
      setTxResponse(data);
    } catch (err) {
      setError(extractApiError(err, "Unable to fetch transactions."));
    } finally {
      setLoading(false);
    }
  }, [
    debouncedSearch,
    selectedCategory,
    selectedPayment,
    selectedMonthOpt,
    activeQuickFilter,
    sortColumn,
    sortDirection,
    page,
    refreshKey,
  ]);

  useEffect(() => {
    fetchExpenses();
  }, [fetchExpenses]);

  const handleSortToggle = (column) => {
    setPage(1);
    if (sortColumn === column) {
      setSortDirection((prev) =>
        prev === "descending" ? "ascending" : "descending"
      );
    } else {
      setSortColumn(column);
      setSortDirection("descending");
    }
  };

  const handleDownloadAll = async (format) => {
    setOpenDropdown(null);
    if (downloading) return;
    setDownloading(true);
    setError("");
    try {
      const baseParams = {
        search: debouncedSearch,
        category: selectedCategory,
        payment_method: selectedPayment,
        quick_filter: activeQuickFilter,
        sort_by: sortColumn,
        sort_order: sortDirection === "ascending" ? "asc" : "desc",
        limit: 100,
      };
      if (selectedMonthOpt.value !== "all") {
        const [yStr, mStr] = selectedMonthOpt.value.split("-");
        baseParams.year = Number(yStr);
        baseParams.month = Number(mStr);
      }

      const firstPage = await expenseService.getExpenses({ ...baseParams, page: 1 });
      const allItems = [...(firstPage?.expenses || [])];
      const totalPages = firstPage?.pagination?.total_pages || 1;
      for (let p = 2; p <= totalPages; p += 1) {
        const nextPage = await expenseService.getExpenses({ ...baseParams, page: p });
        if (Array.isArray(nextPage?.expenses)) {
          allItems.push(...nextPage.expenses);
        }
      }

      if (allItems.length === 0) {
        setError("No transactions available to download yet.");
        return;
      }

      if (format === "csv") {
        downloadTransactionsCSV(allItems);
      } else {
        const activeFilterParts = [
          selectedCategory,
          selectedPayment,
          selectedMonthOpt.label,
        ].filter((label) => label && !label.startsWith("All "));
        await downloadTransactionsPicture({
          expenses: allItems,
          summary: firstPage?.summary || summary,
          userName: user?.fullName || "",
          filterLabel:
            activeFilterParts.length > 0
              ? activeFilterParts.join(" · ")
              : "All Transactions",
        });
      }
    } catch (err) {
      setError(extractApiError(err, "Unable to export transactions."));
    } finally {
      setDownloading(false);
    }
  };

  const isInitialLoading = loading && txResponse === null;
  const expenses = txResponse?.expenses || [];
  const pagination = txResponse?.pagination || {
    page: 1,
    limit: 8,
    total: 0,
    total_pages: 1,
  };
  const summary = txResponse?.summary || {};
  const quickCounts = txResponse?.quick_filter_counts || {};
  const categoryValues = txResponse?.category_breakdown?.values || null;

  const hasRows = expenses.length > 0;
  const startEntry = hasRows
    ? (pagination.page - 1) * pagination.limit + 1
    : 0;
  const endEntry = hasRows
    ? Math.min(pagination.total, startEntry + expenses.length - 1)
    : 0;

  return (
    <>
      <Header
        title="Transactions"
        subtitle="Manage and track all your expenses"
        PageIcon={ArrowLeftRight}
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
            onClick={fetchExpenses}
          >
            <RefreshCw aria-hidden="true" />
            <span>Retry</span>
          </button>
        </div>
      )}

      <section className="summary-grid" aria-label="Transactions Summary">
        <SummaryCard
          label="Total Transactions"
          value={
            isInitialLoading ? "-" : String(summary.total_transactions ?? 0)
          }
          variant="summary-lavender"
          iconVariant="icon-lavender"
          Icon={Receipt}
          showSkeleton={isInitialLoading}
          staggerMs={280}
        />
        <SummaryCard
          label="Filtered Spending"
          value={
            isInitialLoading
              ? "-"
              : summary.total_transactions > 0
              ? formatINR(summary.filtered_spending ?? 0)
              : "-"
          }
          variant="summary-pink"
          iconVariant="icon-pink"
          Icon={Wallet}
          showSkeleton={isInitialLoading}
          staggerMs={350}
        />
        <SummaryCard
          label="Average Expense"
          value={
            isInitialLoading
              ? "-"
              : summary.total_transactions > 0
              ? formatINR(summary.average_expense ?? 0)
              : "-"
          }
          variant="summary-mint"
          iconVariant="icon-mint"
          Icon={Calculator}
          showSkeleton={isInitialLoading}
          staggerMs={420}
        />
        <SummaryCard
          label="Top Category"
          value={isInitialLoading ? "-" : summary.top_category || "-"}
          variant="summary-lavender"
          iconVariant="icon-violet-soft"
          Icon={Tag}
          showSkeleton={isInitialLoading}
          staggerMs={490}
        />
      </section>

      <section
        className="transactions-workspace"
        aria-label="Transactions List and Filters"
      >
        <div className="transactions-left-col">
          <div
            ref={(el) => {
              toolbarRef.current = el;
              toolbarRevealRef.current = el;
            }}
            className={`card glass-card toolbar-card ${toolbarRevealClass}`}
            style={toolbarRevealStyle}
            onMouseMove={handleMouseMove}
          >
            <div className="search-input-wrap">
              <Search className="search-icon" aria-hidden="true" />
              <input
                type="search"
                className="search-input"
                id="transaction-search"
                placeholder="Search expenses..."
                aria-label="Search expenses"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="toolbar-dropdowns">
              {/* Category Filter */}
              <div
                className={`dropdown-wrapper${
                  openDropdown === "category" ? " is-open" : ""
                }`}
              >
                <button
                  type="button"
                  className="toolbar-select-btn"
                  aria-expanded={openDropdown === "category"}
                  aria-haspopup="listbox"
                  onClick={() =>
                    setOpenDropdown((prev) =>
                      prev === "category" ? null : "category"
                    )
                  }
                >
                  <Tag className="period-icon" aria-hidden="true" />
                  <span>{selectedCategory}</span>
                  <ChevronDown className="chevron-icon" aria-hidden="true" />
                </button>
                <div className="dropdown-menu filter-menu" role="listbox">
                  <button
                    type="button"
                    className={`dropdown-item${
                      selectedCategory === "All Categories" ? " is-selected" : ""
                    }`}
                    onClick={() => {
                      setSelectedCategory("All Categories");
                      setPage(1);
                      setOpenDropdown(null);
                    }}
                  >
                    All Categories
                  </button>
                  {CATEGORIES.map((cat) => (
                    <button
                      key={cat.name}
                      type="button"
                      className={`dropdown-item${
                        selectedCategory === cat.name ? " is-selected" : ""
                      }`}
                      onClick={() => {
                        setSelectedCategory(cat.name);
                        setPage(1);
                        setOpenDropdown(null);
                      }}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Payment Method Filter */}
              <div
                className={`dropdown-wrapper${
                  openDropdown === "payment" ? " is-open" : ""
                }`}
              >
                <button
                  type="button"
                  className="toolbar-select-btn"
                  aria-expanded={openDropdown === "payment"}
                  aria-haspopup="listbox"
                  onClick={() =>
                    setOpenDropdown((prev) =>
                      prev === "payment" ? null : "payment"
                    )
                  }
                >
                  <CreditCard className="period-icon" aria-hidden="true" />
                  <span>{selectedPayment}</span>
                  <ChevronDown className="chevron-icon" aria-hidden="true" />
                </button>
                <div className="dropdown-menu filter-menu" role="listbox">
                  {PAYMENT_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      className={`dropdown-item${
                        selectedPayment === option ? " is-selected" : ""
                      }`}
                      onClick={() => {
                        setSelectedPayment(option);
                        setPage(1);
                        setOpenDropdown(null);
                      }}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              {/* Month Filter */}
              <div
                className={`dropdown-wrapper${
                  openDropdown === "month" ? " is-open" : ""
                }`}
              >
                <button
                  type="button"
                  className="toolbar-select-btn"
                  aria-expanded={openDropdown === "month"}
                  aria-haspopup="listbox"
                  onClick={() =>
                    setOpenDropdown((prev) =>
                      prev === "month" ? null : "month"
                    )
                  }
                >
                  <Calendar className="period-icon" aria-hidden="true" />
                  <span>{selectedMonthOpt.label}</span>
                  <ChevronDown className="chevron-icon" aria-hidden="true" />
                </button>
                <div className="dropdown-menu filter-menu" role="listbox">
                  {monthFilterOptions.map((option) => (
                    <button
                      key={option.value}
                      type="button"
                      className={`dropdown-item${
                        selectedMonthOpt.value === option.value
                          ? " is-selected"
                          : ""
                      }`}
                      onClick={() => {
                        setSelectedMonthOpt(option);
                        setPage(1);
                        setOpenDropdown(null);
                      }}
                    >
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              {/* Download All Transactions */}
              <div
                className={`dropdown-wrapper${
                  openDropdown === "download" ? " is-open" : ""
                }`}
              >
                <button
                  type="button"
                  className="toolbar-select-btn"
                  aria-expanded={openDropdown === "download"}
                  aria-haspopup="menu"
                  disabled={downloading || pagination.total === 0}
                  title="Download all matching transactions"
                  onClick={() =>
                    setOpenDropdown((prev) =>
                      prev === "download" ? null : "download"
                    )
                  }
                >
                  <Download className="period-icon" aria-hidden="true" />
                  <span>{downloading ? "Downloading..." : "Download"}</span>
                  <ChevronDown className="chevron-icon" aria-hidden="true" />
                </button>
                <div className="dropdown-menu filter-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item dropdown-item-with-icon"
                    onClick={() => handleDownloadAll("png")}
                  >
                    <ImageIcon aria-hidden="true" />
                    <span>Download Picture (PNG)</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    className="dropdown-item dropdown-item-with-icon"
                    onClick={() => handleDownloadAll("csv")}
                  >
                    <Download aria-hidden="true" />
                    <span>Download CSV</span>
                  </button>
                </div>
              </div>
            </div>
          </div>

          <section
            ref={tableRevealRef}
            className={`card glass-card table-card ${tableRevealClass}`}
            style={tableRevealStyle}
            onMouseMove={handleMouseMove}
          >
            <div className="table-scroll-wrap">
              <table className="transactions-table">
                <thead>
                  <tr>
                    <th
                      className="th-sortable"
                      aria-sort={sortColumn === "date" ? sortDirection : "none"}
                    >
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSortToggle("date")}
                      >
                        <span>Date</span>
                        <ArrowUpDown className="sort-icon" aria-hidden="true" />
                      </button>
                    </th>
                    <th>Description</th>
                    <th>Category</th>
                    <th>Payment Method</th>
                    <th
                      className="th-sortable th-right"
                      aria-sort={
                        sortColumn === "amount" ? sortDirection : "none"
                      }
                    >
                      <button
                        type="button"
                        className="sort-header-btn"
                        onClick={() => handleSortToggle("amount")}
                      >
                        <span>Amount (₹)</span>
                        <ArrowUpDown className="sort-icon" aria-hidden="true" />
                      </button>
                    </th>
                    <th className="th-right">Actions</th>
                  </tr>
                </thead>
                <tbody id="transactions-table-body">
                  {!loading &&
                    hasRows &&
                    expenses.map((exp) => {
                      const catMeta =
                        CATEGORIES.find((c) => c.name === exp.category) ||
                        CATEGORIES[CATEGORIES.length - 1];
                      return (
                        <tr key={exp.id} className="tx-row-real">
                          <td className="td-date">{exp.expense_date}</td>
                          <td className="td-desc">
                            <span className="tx-desc-main">{exp.description}</span>
                            {exp.ai_categorized && (
                              <span className="ai-tag-chip" title="Smart categorized">
                                AI
                              </span>
                            )}
                          </td>
                          <td>
                            <span className="tx-cat-badge">
                              <span
                                className={`legend-dot ${catMeta.dotClass}`}
                                aria-hidden="true"
                              />
                              <CategoryIcon
                                name={catMeta.icon}
                                className="tx-cat-badge-icon"
                              />
                              <span>{exp.category}</span>
                            </span>
                          </td>
                          <td className="td-payment">
                            {exp.payment_method || "UPI"}
                          </td>
                          <td className="td-amount">
                            <strong>{formatINR(exp.amount)}</strong>
                          </td>
                          <td className="td-actions">
                            <div className="tx-row-actions">
                              <button
                                type="button"
                                className="tx-action-btn"
                                aria-label={`Edit ${exp.description}`}
                                title="Edit expense"
                                onClick={() => onOpenEditExpense(exp)}
                              >
                                <Pencil aria-hidden="true" />
                              </button>
                              <button
                                type="button"
                                className="tx-action-btn tx-action-delete"
                                aria-label={`Delete ${exp.description}`}
                                title="Delete expense"
                                onClick={() => onOpenDeleteExpense(exp)}
                              >
                                <Trash2 aria-hidden="true" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>

            {loading ? (
              <div className="table-loading-state" role="status" aria-live="polite">
                <span className="tx-loading-spinner" aria-hidden="true" />
                <span>Loading transactions...</span>
              </div>
            ) : (
              !hasRows && (
                <div className="table-empty-state" id="transactions-empty-state">
                  <div className="empty-illustration-wrap" aria-hidden="true">
                    <Sparkles className="empty-sparkle empty-sparkle-1" />
                    <Sparkles className="empty-sparkle empty-sparkle-2" />
                    <svg
                      className="empty-receipt-svg empty-illustration-float"
                      viewBox="0 0 112 112"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <rect
                        x="24"
                        y="16"
                        width="64"
                        height="80"
                        rx="14"
                        fill="#F5F3FF"
                        stroke="#DDD6FE"
                        strokeWidth="2"
                      />
                      <rect
                        x="36"
                        y="32"
                        width="40"
                        height="7"
                        rx="3.5"
                        fill="#DDD6FE"
                      />
                      <rect
                        x="36"
                        y="47"
                        width="28"
                        height="6"
                        rx="3"
                        fill="#E9D5FF"
                      />
                      <rect
                        x="36"
                        y="61"
                        width="34"
                        height="6"
                        rx="3"
                        fill="#E9D5FF"
                      />
                      <circle cx="78" cy="78" r="16" fill="#7C3AED" />
                      <path
                        d="M78 71V85M71 78H85"
                        stroke="#FFFFFF"
                        strokeWidth="2.4"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <p className="empty-state-title">
                    {debouncedSearch ||
                    selectedCategory !== "All Categories" ||
                    selectedPayment !== "All Payments" ||
                    selectedMonthOpt.value !== "all" ||
                    activeQuickFilter !== "all"
                      ? "No matching transactions found"
                      : "No transactions yet"}
                  </p>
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
              )
            )}

            <div className="table-footer">
              <span className="pagination-summary">
                {hasRows
                  ? `Showing ${startEntry}-${endEntry} of ${pagination.total} transactions`
                  : "Showing - of - transactions"}
              </span>
              <div className="pagination-controls">
                <button
                  type="button"
                  className="page-btn"
                  disabled={pagination.page <= 1}
                  aria-label="Previous page"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className={`page-btn${hasRows ? " is-active" : ""}`}
                  disabled={!hasRows}
                >
                  {hasRows ? `${pagination.page} / ${pagination.total_pages}` : "-"}
                </button>
                <button
                  type="button"
                  className="page-btn"
                  disabled={pagination.page >= pagination.total_pages || !hasRows}
                  aria-label="Next page"
                  onClick={() =>
                    setPage((p) => Math.min(pagination.total_pages, p + 1))
                  }
                >
                  <ChevronRight aria-hidden="true" />
                </button>
              </div>
            </div>
          </section>
        </div>

        <aside className="transactions-right-col" aria-label="Quick Filters">
          <section
            ref={qfRevealRef}
            className={`card glass-card ${qfRevealClass}`}
            style={qfRevealStyle}
            onMouseMove={handleMouseMove}
          >
            <div className="card-header">
              <h2 className="card-title">Quick Filters</h2>
            </div>

            <div className="quick-filters-list" ref={qfListRef}>
              <span
                className="quick-filter-indicator"
                aria-hidden="true"
                style={{
                  "--qf-indicator-y": `${qfIndicator.y}px`,
                  "--qf-indicator-h": `${qfIndicator.h}px`,
                }}
              />
              {QUICK_FILTERS.map(({ id, label, Icon }) => {
                const isActive = activeQuickFilter === id;
                const countVal = quickCounts[id];
                return (
                  <button
                    key={id}
                    ref={(el) => {
                      qfItemRefs.current[id] = el;
                    }}
                    type="button"
                    className={`quick-filter-row${isActive ? " is-active" : ""}`}
                    onClick={() => {
                      setActiveQuickFilter(id);
                      setPage(1);
                    }}
                  >
                    <span className="qf-left">
                      <Icon className="qf-icon" aria-hidden="true" />
                      <span>{label}</span>
                    </span>
                    <span className="qf-count">
                      {countVal !== undefined ? countVal : "-"}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          <CategoryDonutCard
            categories={CATEGORIES}
            data={categoryValues}
            stacked
            showMenu={false}
            showAmounts={false}
            showIcons={false}
            bodyClassName="category-stacked-body"
            staggerMs={650}
          />
        </aside>
      </section>
    </>
  );
}
