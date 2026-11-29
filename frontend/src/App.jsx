import { useCallback, useEffect, useRef, useState } from "react";
import {
  BrowserRouter,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import BackgroundDecor from "./components/BackgroundDecor";
import Sidebar from "./components/Sidebar";
import ExpenseFormModal from "./components/ExpenseFormModal";
import DeleteConfirmModal from "./components/DeleteConfirmModal";
import DashboardPage from "./pages/DashboardPage";
import TransactionsPage from "./pages/TransactionsPage";
import AnalyticsPage from "./pages/AnalyticsPage";
import PlaceholderPage from "./pages/PlaceholderPage";
import SettingsPage from "./pages/SettingsPage";
import AuthPage from "./pages/AuthPage";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { ExpenseDataProvider } from "./context/ExpenseDataContext";

function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();

  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [transitionStage, setTransitionStage] = useState("");
  const [expenseModal, setExpenseModal] = useState({
    isOpen: false,
    mode: "add",
    expense: null,
  });
  const [deleteModal, setDeleteModal] = useState({
    isOpen: false,
    expense: null,
  });

  const navTimerRef = useRef(null);
  const enterTimerRef = useRef(null);

  useEffect(
    () => () => {
      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);
    },
    []
  );

  const handleNavigate = useCallback(
    (targetPath) => {
      setIsDrawerOpen(false);
      if (location.pathname === targetPath) return;

      if (navTimerRef.current) clearTimeout(navTimerRef.current);
      if (enterTimerRef.current) clearTimeout(enterTimerRef.current);

      setTransitionStage("is-transitioning-out");
      navTimerRef.current = setTimeout(() => {
        navigate(targetPath);
        window.scrollTo({ top: 0, behavior: "instant" });
        setTransitionStage("is-transitioning-in");
        enterTimerRef.current = setTimeout(() => {
          setTransitionStage("");
        }, 340);
      }, 220);
    },
    [location.pathname, navigate]
  );

  const handleOpenAddExpense = useCallback(() => {
    setIsDrawerOpen(false);
    setExpenseModal({ isOpen: true, mode: "add", expense: null });
  }, []);

  const handleOpenEditExpense = useCallback((expense) => {
    setIsDrawerOpen(false);
    setExpenseModal({ isOpen: true, mode: "edit", expense });
  }, []);

  const handleCloseExpenseModal = useCallback(() => {
    setExpenseModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const handleOpenDeleteExpense = useCallback((expense) => {
    setIsDrawerOpen(false);
    setDeleteModal({ isOpen: true, expense });
  }, []);

  const handleCloseDeleteModal = useCallback(() => {
    setDeleteModal((prev) => ({ ...prev, isOpen: false }));
  }, []);

  return (
    <>
      <BackgroundDecor />

      <div className="app-shell">
        <Sidebar
          activePath={location.pathname}
          isDrawerOpen={isDrawerOpen}
          onCloseDrawer={() => setIsDrawerOpen(false)}
          onNavigate={handleNavigate}
          onOpenAddExpense={handleOpenAddExpense}
        />

        <main
          className={`main-content page-view ${transitionStage}`.trim()}
          id="main-content"
        >
          <Routes>
            <Route
              path="/"
              element={
                <DashboardPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                  onOpenAddExpense={handleOpenAddExpense}
                />
              }
            />
            <Route
              path="/transactions"
              element={
                <TransactionsPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                  onOpenAddExpense={handleOpenAddExpense}
                  onOpenEditExpense={handleOpenEditExpense}
                  onOpenDeleteExpense={handleOpenDeleteExpense}
                />
              }
            />
            <Route
              path="/analytics"
              element={
                <AnalyticsPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                />
              }
            />
            <Route
              path="/ai-insights"
              element={
                <PlaceholderPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                  onOpenAddExpense={handleOpenAddExpense}
                />
              }
            />
            <Route
              path="/settings"
              element={
                <SettingsPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                />
              }
            />
            <Route
              path="*"
              element={
                <DashboardPage
                  isDrawerOpen={isDrawerOpen}
                  onToggleDrawer={() => setIsDrawerOpen((prev) => !prev)}
                  onNavigate={handleNavigate}
                  onOpenAddExpense={handleOpenAddExpense}
                />
              }
            />
          </Routes>
        </main>
      </div>

      <ExpenseFormModal
        isOpen={expenseModal.isOpen}
        mode={expenseModal.mode}
        expense={expenseModal.expense}
        onClose={handleCloseExpenseModal}
      />
      <DeleteConfirmModal
        isOpen={deleteModal.isOpen}
        expense={deleteModal.expense}
        onClose={handleCloseDeleteModal}
      />
    </>
  );
}

function AppGate() {
  const { isAuthenticated, isAuthLoading } = useAuth();

  useEffect(() => {
    const rafId = requestAnimationFrame(() => {
      document.body.classList.add("is-loaded");
    });
    return () => cancelAnimationFrame(rafId);
  }, []);

  if (isAuthLoading) {
    return (
      <>
        <BackgroundDecor />
        <main className="auth-shell">
          <div className="card glass-card auth-loading-card" role="status">
            <span className="tx-loading-spinner" aria-hidden="true" />
            <span>Verifying your session...</span>
          </div>
        </main>
      </>
    );
  }

  if (!isAuthenticated) {
    return <AuthPage />;
  }

  return <AppShell />;
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ExpenseDataProvider>
          <AppGate />
        </ExpenseDataProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
