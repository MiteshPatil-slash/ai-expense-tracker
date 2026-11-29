import { useEffect, useMemo, useRef, useState } from "react";
import { Calendar, ChevronDown, Bell, User } from "lucide-react";
import CustomCalendar from "./CustomCalendar";
import { useAuth } from "../context/AuthContext";
import { useExpenseData } from "../context/ExpenseDataContext";
import { getGreetingByTime } from "../utils/dateHelpers";
import { prefersReducedMotion } from "../utils/motionHelpers";

export default function Header({
  showGreeting = false,
  title = "",
  subtitle = "",
  PageIcon = null,
  isDrawerOpen,
  onToggleDrawer,
  onNavigate = null
}) {
  const { user } = useAuth();
  const {
    selectedPeriod,
    selectedMonth,
    selectedYear,
    selectedDate,
    selectDate,
    selectMonthYear,
    notifications,
  } = useExpenseData();

  const [openMenu, setOpenMenu] = useState(null);
  const [isWaving, setIsWaving] = useState(() => showGreeting && !prefersReducedMotion());
  const greetingText = useMemo(() => getGreetingByTime(), []);
  const actionsRef = useRef(null);

  useEffect(() => {
    const handleOutside = (event) => {
      if (actionsRef.current && !actionsRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    };
    const handleEsc = (event) => {
      if (event.key === "Escape") setOpenMenu(null);
    };
    document.addEventListener("click", handleOutside);
    document.addEventListener("keydown", handleEsc);
    return () => {
      document.removeEventListener("click", handleOutside);
      document.removeEventListener("keydown", handleEsc);
    };
  }, []);

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          type="button"
          className={`hamburger-btn ${isDrawerOpen ? "is-open" : ""}`}
          aria-label="Toggle navigation menu"
          aria-expanded={isDrawerOpen}
          aria-controls="sidebar"
          onClick={onToggleDrawer}
        >
          <span className="hamburger-line" />
          <span className="hamburger-line" />
          <span className="hamburger-line" />
        </button>

        <div className="page-title-wrap">
          {!showGreeting && PageIcon && (
            <div className="page-header-icon" aria-hidden="true">
              <PageIcon />
            </div>
          )}

          <div className="greeting-block">
            <h1 className="greeting-title">
              <span>{showGreeting ? greetingText : title}</span>
              {showGreeting && (
                <span
                  className={`wave-emoji ${isWaving ? "is-waving" : ""}`}
                  aria-hidden="true"
                  onAnimationEnd={() => setIsWaving(false)}
                >
                  👋
                </span>
              )}
            </h1>
            <p className="greeting-subtitle">{subtitle}</p>
          </div>
        </div>
      </div>

      <div className="header-actions" ref={actionsRef}>
        {/* Custom Calendar Date / Month Selector */}
        <div className={`dropdown-wrapper ${openMenu === "month" ? "is-open" : ""}`}>
          <button
            type="button"
            className="period-btn"
            aria-haspopup="dialog"
            aria-expanded={openMenu === "month"}
            aria-label="Select date or month"
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenu((prev) => (prev === "month" ? null : "month"));
            }}
          >
            <Calendar className="period-icon" aria-hidden="true" />
            <span>{selectedPeriod.label}</span>
            <ChevronDown className="chevron-icon" aria-hidden="true" />
          </button>

          <div className="dropdown-menu calendar-popover">
            <CustomCalendar
              selectedMonth={selectedMonth}
              selectedYear={selectedYear}
              selectedDate={selectedDate}
              onSelectDate={(dateStr) => {
                selectDate(dateStr);
                setOpenMenu(null);
              }}
              onSelectMonthYear={(month, year) => {
                selectMonthYear(month, year);
                setOpenMenu(null);
              }}
            />
          </div>
        </div>

        {/* Notification Bell */}
        <div className={`dropdown-wrapper ${openMenu === "notifications" ? "is-open" : ""}`}>
          <button
            type="button"
            className="icon-btn bell-btn"
            aria-label="Notifications"
            aria-expanded={openMenu === "notifications"}
            onClick={(e) => {
              e.stopPropagation();
              setOpenMenu((prev) => (prev === "notifications" ? null : "notifications"));
            }}
          >
            <Bell className="bell-icon" aria-hidden="true" />
            {notifications.length > 0 && (
              <span className="notification-dot" aria-hidden="true" />
            )}
          </button>

          <div className="dropdown-menu notification-menu" role="region" aria-label="Notifications">
            <div className="dropdown-header">Notifications</div>
            {notifications.length > 0 ? (
              <ul className="notification-list">
                {notifications.map((note, idx) => (
                  <li key={idx} className="notification-item">
                    {note}
                  </li>
                ))}
              </ul>
            ) : (
              <div className="dropdown-empty">No notifications yet</div>
            )}
          </div>
        </div>

        {/* Profile Avatar Button */}
        <button
          type="button"
          className="avatar-btn"
          aria-label="Open settings profile"
          title={user?.fullName || "Profile"}
          onClick={() => {
            if (typeof onNavigate === "function") {
              onNavigate("/settings");
            }
          }}
        >
          {user?.avatarUrl ? (
            <img
              src={user.avatarUrl}
              alt={user.fullName || "Profile"}
              className="header-avatar-img"
            />
          ) : (
            <User aria-hidden="true" />
          )}
        </button>
      </div>
    </header>
  );
}
