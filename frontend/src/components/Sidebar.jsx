import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  Wallet,
  LayoutDashboard,
  PlusCircle,
  Receipt,
  BarChart3,
  Sparkles,
  User,
  Settings,
  LogOut,
  X
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { prefersReducedMotion } from "../utils/motionHelpers";

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", path: "/", icon: LayoutDashboard },
  { id: "add-expense", label: "Add Expense", path: null, icon: PlusCircle },
  { id: "transactions", label: "Transactions", path: "/transactions", icon: Receipt },
  { id: "analytics", label: "Analytics", path: "/analytics", icon: BarChart3 },
  { id: "ai-insights", label: "AI Insights", path: "/ai-insights", icon: Sparkles },
  { id: "settings", label: "Settings", path: "/settings", icon: Settings }
];

export default function Sidebar({
  activePath,
  isDrawerOpen,
  onCloseDrawer,
  onNavigate,
  onOpenAddExpense
}) {
  const { user, logout } = useAuth();
  const navRef = useRef(null);
  const itemRefs = useRef({});
  const [indicatorStyle, setIndicatorStyle] = useState({
    "--indicator-h": "48px",
    "--indicator-y": "0px"
  });

  const updateIndicator = () => {
    const activeItem = NAV_ITEMS.find((item) => item.path === activePath) || NAV_ITEMS[0];
    const el = itemRefs.current[activeItem.id];
    if (!el) return;
    setIndicatorStyle({
      "--indicator-h": `${el.offsetHeight}px`,
      "--indicator-y": `${el.offsetTop}px`
    });
  };

  useLayoutEffect(() => {
    updateIndicator();
  }, [activePath, isDrawerOpen]);

  useEffect(() => {
    window.addEventListener("resize", updateIndicator);
    return () => window.removeEventListener("resize", updateIndicator);
  }, [activePath]);

  useEffect(() => {
    document.body.classList.toggle("drawer-open", Boolean(isDrawerOpen));
    if (!isDrawerOpen) {
      return () => document.body.classList.remove("drawer-open");
    }
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        onCloseDrawer();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.classList.remove("drawer-open");
    };
  }, [isDrawerOpen, onCloseDrawer]);

  const spawnRipple = (button, event) => {
    if (prefersReducedMotion() || !button) return;
    const rect = button.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const ripple = document.createElement("span");
    ripple.className = "nav-ripple";
    ripple.style.setProperty("--ripple-size", `${size}px`);
    ripple.style.setProperty("--ripple-x", `${event.clientX - rect.left - size / 2}px`);
    ripple.style.setProperty("--ripple-y", `${event.clientY - rect.top - size / 2}px`);
    button.appendChild(ripple);
    ripple.addEventListener("animationend", () => ripple.remove(), { once: true });
  };

  const handleNavClick = (item, event) => {
    spawnRipple(event.currentTarget, event);
    if (item.id === "add-expense") {
      onOpenAddExpense(event.currentTarget);
      onCloseDrawer();
      return;
    }
    onCloseDrawer();
    if (item.path && item.path !== activePath) {
      onNavigate(item.path);
    }
  };

  return (
    <>
      <div
        className={`sidebar-overlay ${isDrawerOpen ? "is-active" : ""}`}
        aria-hidden={!isDrawerOpen}
        onClick={onCloseDrawer}
      />

      <aside
        className={`sidebar ${isDrawerOpen ? "is-drawer-open" : ""}`}
        id="sidebar"
        aria-label="Primary Navigation"
      >
        <div className="sidebar-brand">
          <div className="brand-logo" aria-hidden="true">
            <Wallet className="brand-wallet-icon" />
            <svg className="brand-sparkle" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2L14.3 9.7L22 12L14.3 14.3L12 22L9.7 14.3L2 12L9.7 9.7L12 2Z" />
            </svg>
          </div>
          <div className="brand-text">
            <span className="brand-name">
              SpendWise <span className="brand-ai">AI</span>
            </span>
            <span className="brand-tagline">Your Smart Expense Companion</span>
          </div>
          <button
            type="button"
            className="icon-btn sidebar-close-btn"
            aria-label="Close navigation menu"
            onClick={onCloseDrawer}
          >
            <X aria-hidden="true" />
          </button>
        </div>

        <nav className="sidebar-nav" ref={navRef} aria-label="Dashboard Sections">
          <div className="nav-indicator" style={indicatorStyle} aria-hidden="true" />

          {NAV_ITEMS.map((item, index) => {
            const Icon = item.icon;
            const isActive = item.path === activePath;
            return (
              <button
                key={item.id}
                ref={(el) => {
                  itemRefs.current[item.id] = el;
                }}
                type="button"
                className={`nav-item ${isActive ? "is-active" : ""}`}
                style={{ "--stagger-delay": `${160 + index * 60}ms` }}
                aria-label={item.label}
                title={item.label}
                aria-current={isActive ? "page" : undefined}
                onClick={(event) => handleNavClick(item, event)}
              >
                <span className="nav-icon-wrap" aria-hidden="true">
                  <Icon />
                </span>
                <span className="nav-label">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom User Card: Reflects authenticated user or placeholder */}
        <div className="sidebar-footer">
          <div className="user-card" id="sidebarUserCard">
            <div className="user-avatar-placeholder" aria-hidden="true">
              {user?.avatarUrl ? (
                <img
                  src={user.avatarUrl}
                  alt={user.fullName || "User avatar"}
                  className="user-avatar-img"
                />
              ) : (
                <User />
              )}
            </div>
            <div className="user-meta" aria-label="Authenticated user profile">
              {user?.fullName ? (
                <>
                  <span className="user-name-text" title={user.fullName}>
                    {user.fullName}
                  </span>
                  <span className="user-role-text" title={user.occupation || user.email}>
                    {user.occupation || user.email}
                  </span>
                </>
              ) : (
                <span className="user-name-bar" />
              )}
            </div>
            <button
              type="button"
              className="icon-btn settings-btn"
              aria-label="Account settings"
              title="Settings"
              onClick={() => {
                onCloseDrawer();
                if (activePath !== "/settings") {
                  onNavigate("/settings");
                }
              }}
            >
              <Settings />
            </button>
            <button
              type="button"
              className="icon-btn logout-btn"
              aria-label="Sign out"
              title="Sign out"
              onClick={() => {
                onCloseDrawer();
                logout();
              }}
            >
              <LogOut />
            </button>
          </div>
        </div>

        <svg
          className="decor-leaf decor-leaf-sidebar"
          viewBox="0 0 200 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
        >
          <path
            d="M16 184C18 112 58 56 122 30C148 19 172 18 188 26C182 68 158 118 118 152C82 182 42 190 16 184Z"
            fill="url(#leafGradSidebar)"
          />
          <path
            d="M24 176C72 122 122 76 182 32"
            stroke="rgba(124, 58, 237, 0.2)"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <defs>
            <linearGradient
              id="leafGradSidebar"
              x1="16"
              y1="184"
              x2="188"
              y2="26"
              gradientUnits="userSpaceOnUse"
            >
              <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.4" />
              <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.16" />
            </linearGradient>
          </defs>
        </svg>
      </aside>
    </>
  );
}
