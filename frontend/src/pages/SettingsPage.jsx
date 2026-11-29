import { useCallback, useEffect, useState } from "react";
import { Check, RefreshCw, RotateCcw, Settings } from "lucide-react";
import Header from "../components/Header";
import ProfileSettingsCard from "../components/ProfileSettingsCard";
import BudgetSettingCard from "../components/BudgetSettingCard";
import { useAuth } from "../context/AuthContext";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { budgetService } from "../services/budgetService";
import { settingsService } from "../services/featureServices";

export const EMPTY_USER_SETTINGS = {
  profile: {
    fullName: "",
    email: "",
    phone: "",
    occupation: "",
    institution: "",
    avatarUrl: "",
  },
  budget: {
    totalBudget: "",
  },
};

/**
 * Settings page hydrated directly from backend /api/settings/profile and /api/budgets.
 */
export default function SettingsPage({
  isDrawerOpen,
  onToggleDrawer,
  onNavigate,
}) {
  const { updateLocalUser } = useAuth();
  const { selectedMonth, selectedYear, selectedPeriod, refreshKey, triggerRefresh } =
    useExpenseData();

  const [formState, setFormState] = useState(EMPTY_USER_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saveNotice, setSaveNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [profileRes, budgetRes] = await Promise.all([
        settingsService.getProfile(),
        budgetService.getBudget({ month: selectedMonth, year: selectedYear }),
      ]);
      const prof = profileRes?.profile || {};
      const bud = budgetRes?.budget;

      setFormState({
        profile: {
          fullName: prof.fullName || "",
          email: prof.email || "",
          phone: prof.phone || "",
          occupation: prof.occupation || "",
          institution: prof.institution || "",
          avatarUrl: prof.avatarUrl || "",
        },
        budget: {
          totalBudget: bud && bud.amount != null ? String(bud.amount) : "",
        },
      });
    } catch (err) {
      setError(extractApiError(err, "Unable to load profile and budget settings."));
    } finally {
      setLoading(false);
    }
  }, [selectedMonth, selectedYear, refreshKey]);

  useEffect(() => {
    loadSettings();
  }, [loadSettings]);

  const handleProfileFieldChange = (field, value) => {
    setSaveNotice("");
    setError("");
    setFormState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        [field]: value,
      },
    }));
  };

  const handleAvatarChange = (_previewUrl, file) => {
    setSaveNotice("");
    setError("");
    if (!file) return;
    if (file.size > 1_200_000) {
      setError("Please select an image smaller than 1.2 MB.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setFormState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            avatarUrl: reader.result,
          },
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleAvatarRemove = async () => {
    setSaveNotice("");
    setError("");
    setFormState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        avatarUrl: "",
      },
    }));

    setSaving(true);
    try {
      const profileRes = await settingsService.updateProfile({ avatarUrl: "" });
      if (profileRes?.user) {
        updateLocalUser(profileRes.user);
      } else {
        updateLocalUser({ avatarUrl: "" });
      }
      triggerRefresh();
      setSaveNotice("Profile photo removed");
    } catch (err) {
      setError(extractApiError(err, "Unable to remove profile photo."));
    } finally {
      setSaving(false);
    }
  };

  const handleBudgetChange = (value) => {
    setSaveNotice("");
    setError("");
    setFormState((prev) => ({
      ...prev,
      budget: {
        ...prev.budget,
        totalBudget: value,
      },
    }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setSaveNotice("");

    const profilePayload = {
      fullName: formState.profile.fullName.trim(),
      email: formState.profile.email.trim(),
      phone: formState.profile.phone.trim(),
      occupation: formState.profile.occupation,
      institution: formState.profile.institution.trim(),
      avatarUrl: formState.profile.avatarUrl || "",
    };

    if (profilePayload.fullName.length < 2) {
      setError("Full Name must be at least 2 characters.");
      return;
    }

    const rawBudget = String(formState.budget.totalBudget ?? "").trim();
    if (rawBudget !== "" && (Number.isNaN(Number(rawBudget)) || Number(rawBudget) < 0)) {
      setError("Total Budget must be a valid non-negative amount.");
      return;
    }

    setSaving(true);
    try {
      const profileRes = await settingsService.updateProfile(profilePayload);
      if (profileRes?.user) {
        updateLocalUser(profileRes.user);
      }

      if (rawBudget !== "") {
        await budgetService.upsertBudget({
          amount: Number(rawBudget),
          month: selectedMonth,
          year: selectedYear,
        });
      }

      triggerRefresh();
      setSaveNotice(`Saved profile & ${selectedPeriod.label} budget`);
    } catch (err) {
      setError(extractApiError(err, "Failed to save settings."));
    } finally {
      setSaving(false);
    }
  };

  const handleResetData = async () => {
    const confirmed = window.confirm(
      "Clear all saved expenses and monthly budgets for your account? Your profile will stay intact."
    );
    if (!confirmed) return;

    setSaving(true);
    setError("");
    setSaveNotice("");
    try {
      await settingsService.resetData();
      setFormState((prev) => ({
        ...prev,
        budget: { totalBudget: "" },
      }));
      triggerRefresh();
      setSaveNotice("All expenses and budgets cleared");
    } catch (err) {
      setError(extractApiError(err, "Unable to reset account data."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Header
        title="Settings"
        subtitle="Manage your profile and budget"
        PageIcon={Settings}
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
            onClick={loadSettings}
          >
            <RefreshCw aria-hidden="true" />
            <span>Reload</span>
          </button>
        </div>
      )}

      <form className="settings-form" onSubmit={handleSubmit} noValidate>
        <div className="settings-grid">
          <ProfileSettingsCard
            profile={formState.profile}
            onChangeField={handleProfileFieldChange}
            onAvatarChange={handleAvatarChange}
            onAvatarRemove={handleAvatarRemove}
            staggerMs={280}
          />
          <BudgetSettingCard
            budget={formState.budget}
            monthLabel={selectedPeriod.monthLabel || selectedPeriod.label}
            onChangeBudget={handleBudgetChange}
            staggerMs={360}
          />
        </div>

        <div className="settings-actions">
          {loading && (
            <span className="settings-loading-status" role="status">
              Loading profile...
            </span>
          )}
          {saveNotice && (
            <span className="settings-save-status" role="status" aria-live="polite">
              {saveNotice}
            </span>
          )}
          <button
            type="button"
            className="btn-secondary btn-reset-settings"
            disabled={loading || saving}
            onClick={handleResetData}
          >
            <RotateCcw className="btn-icon-sm" aria-hidden="true" />
            <span>Reset Data</span>
          </button>
          <button
            type="submit"
            className="btn-save-settings"
            disabled={loading || saving}
          >
            <Check className="btn-icon-sm" aria-hidden="true" />
            <span>{saving ? "Saving..." : "Save Changes"}</span>
            <span className="btn-shine" aria-hidden="true" />
          </button>
        </div>
      </form>
    </>
  );
}
