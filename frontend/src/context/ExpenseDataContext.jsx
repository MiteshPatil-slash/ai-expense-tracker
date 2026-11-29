import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { insightsService } from "../services/featureServices";
import { getRecentMonthOptions } from "../utils/dateHelpers";
import { useAuth } from "./AuthContext";

const ExpenseDataContext = createContext(null);
const SYNC_CHANNEL_NAME = "spendwise_realtime_sync";

function formatDisplayLabel(month, year, exactDate) {
  if (exactDate) {
    const [y, m, d] = exactDate.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    return dt.toLocaleDateString("en-US", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  }
  const dt = new Date(year, month - 1, 1);
  return dt.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export function ExpenseDataProvider({ children }) {
  const { isAuthenticated } = useAuth();
  const monthOptions = useMemo(() => getRecentMonthOptions(6), []);

  const now = useMemo(() => new Date(), []);
  const [selectedMonth, setSelectedMonth] = useState(now.getMonth() + 1);
  const [selectedYear, setSelectedYear] = useState(now.getFullYear());
  const [selectedDate, setSelectedDate] = useState(null); // null => Full Month mode

  const [refreshKey, setRefreshKey] = useState(0);
  const [notifications, setNotifications] = useState([]);
  const channelRef = useRef(null);

  const selectedPeriod = useMemo(
    () => ({
      value: `${selectedYear}-${String(selectedMonth).padStart(2, "0")}`,
      label: formatDisplayLabel(selectedMonth, selectedYear, selectedDate),
      monthLabel: formatDisplayLabel(selectedMonth, selectedYear, null),
      date: selectedDate,
    }),
    [selectedMonth, selectedYear, selectedDate]
  );

  // Cross-tab BroadcastChannel + tab-focus live refresh
  useEffect(() => {
    if (!isAuthenticated) {
      setNotifications([]);
      setRefreshKey(0);
      return undefined;
    }

    if ("BroadcastChannel" in window) {
      const ch = new BroadcastChannel(SYNC_CHANNEL_NAME);
      channelRef.current = ch;
      ch.onmessage = (event) => {
        if (event?.data?.type === "DATA_UPDATED") {
          setRefreshKey((prev) => prev + 1);
        }
      };
    }

    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        setRefreshKey((prev) => prev + 1);
      }
    };

    window.addEventListener("focus", handleVisibilityOrFocus);
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);

    return () => {
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
      window.removeEventListener("focus", handleVisibilityOrFocus);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
    };
  }, [isAuthenticated]);

  // Keep Header notifications synced globally regardless of active route
  useEffect(() => {
    if (!isAuthenticated) return undefined;
    let active = true;
    insightsService
      .getInsights({
        month: selectedMonth,
        year: selectedYear,
        date: selectedDate || undefined,
      })
      .then((data) => {
        if (active && Array.isArray(data?.notifications)) {
          setNotifications(data.notifications);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [isAuthenticated, selectedMonth, selectedYear, selectedDate, refreshKey]);

  const selectDate = useCallback((dateStr) => {
    if (!dateStr) return;
    const [y, m] = dateStr.split("-").map(Number);
    if (!y || !m) return;
    setSelectedYear(y);
    setSelectedMonth(m);
    setSelectedDate(dateStr);
  }, []);

  const selectMonthYear = useCallback((month, year) => {
    setSelectedMonth(Number(month));
    setSelectedYear(Number(year));
    setSelectedDate(null);
  }, []);

  const selectMonthOption = useCallback((option) => {
    if (option?.value) {
      const [y, m] = String(option.value).split("-").map(Number);
      if (y && m) {
        setSelectedYear(y);
        setSelectedMonth(m);
        setSelectedDate(null);
      }
    }
  }, []);

  const triggerRefresh = useCallback(() => {
    setRefreshKey((prev) => prev + 1);
    try {
      channelRef.current?.postMessage({ type: "DATA_UPDATED", ts: Date.now() });
    } catch {
      // Ignore if BroadcastChannel unavailable
    }
  }, []);

  return (
    <ExpenseDataContext.Provider
      value={{
        monthOptions,
        selectedPeriod,
        selectedMonth,
        selectedYear,
        selectedDate,
        selectDate,
        selectMonthYear,
        selectMonthOption,
        refreshKey,
        triggerRefresh,
        notifications,
        setNotifications,
      }}
    >
      {children}
    </ExpenseDataContext.Provider>
  );
}

export function useExpenseData() {
  const ctx = useContext(ExpenseDataContext);
  if (!ctx) {
    throw new Error("useExpenseData must be used within an ExpenseDataProvider.");
  }
  return ctx;
}
