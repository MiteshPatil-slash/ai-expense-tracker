import { useEffect, useRef, useState } from "react";
import { Check, PlusCircle, Pencil, Sparkles } from "lucide-react";
import Modal from "./Modal";
import { CATEGORIES } from "../constants/categories";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { expenseService } from "../services/expenseService";
import { aiService } from "../services/featureServices";

const PAYMENT_METHODS = ["UPI", "Cash", "Card", "Bank Transfer"];

function getTodayDateString() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export default function ExpenseFormModal({
  isOpen,
  mode = "add",
  expense = null,
  onClose,
}) {
  const { triggerRefresh } = useExpenseData();
  const [values, setValues] = useState({
    amount: "",
    title: "",
    date: getTodayDateString(),
    category: "",
    payment_method: "UPI",
  });
  const [errors, setErrors] = useState({});
  const [shaking, setShaking] = useState({});
  const [apiError, setApiError] = useState("");
  const [saving, setSaving] = useState(false);

  // ML prediction & explicit feedback confirmation/correction state
  const [isPredicting, setIsPredicting] = useState(false);
  const [aiSuggestion, setAiSuggestion] = useState(null);
  // "none" | "pending" | "confirmed" | "corrected"
  const [feedbackStatus, setFeedbackStatus] = useState("none");
  const [manualCategorySelected, setManualCategorySelected] = useState(false);

  const manualCategoryRef = useRef(false);
  const lastPredictedDescRef = useRef("");
  const debounceTimerRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    manualCategoryRef.current = manualCategorySelected;
  }, [manualCategorySelected]);

  useEffect(() => {
    if (isOpen) {
      if (mode === "edit" && expense) {
        setValues({
          amount: String(expense.amount ?? ""),
          title: expense.description || "",
          date: expense.expense_date || getTodayDateString(),
          category: expense.category || "",
          payment_method: expense.payment_method || "UPI",
        });
        setManualCategorySelected(true);
        manualCategoryRef.current = true;
        if (expense.ai_categorized && expense.category) {
          setAiSuggestion({ category: expense.category, confidence: null });
          setFeedbackStatus("pending");
        } else {
          setAiSuggestion(null);
          setFeedbackStatus("none");
        }
      } else {
        setValues({
          amount: "",
          title: "",
          date: getTodayDateString(),
          category: "",
          payment_method: "UPI",
        });
        setManualCategorySelected(false);
        manualCategoryRef.current = false;
        setAiSuggestion(null);
        setFeedbackStatus("none");
      }
      setErrors({});
      setShaking({});
      setApiError("");
      setSaving(false);
      setIsPredicting(false);
      lastPredictedDescRef.current = "";
    }

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, [isOpen, mode, expense]);

  const runCategoryPrediction = async (rawDescription) => {
    const trimmed = String(rawDescription || "").trim();
    if (
      !isOpen ||
      mode === "edit" ||
      trimmed.length < 3 ||
      manualCategoryRef.current ||
      trimmed.toLowerCase() === lastPredictedDescRef.current
    ) {
      return;
    }

    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setIsPredicting(true);
    try {
      const res = await aiService.predictCategory(trimmed, controller.signal);
      if (!res?.success || !res?.predicted_category) return;

      lastPredictedDescRef.current = trimmed.toLowerCase();
      setAiSuggestion({
        category: res.predicted_category,
        confidence: res.confidence,
      });

      // Only auto-select if the user hasn't manually chosen a category
      if (!manualCategoryRef.current) {
        setValues((prev) => ({ ...prev, category: res.predicted_category }));
        setFeedbackStatus("pending");
        setErrors((prev) =>
          prev.category ? { ...prev, category: "" } : prev
        );
      }
    } catch {
      // Fail gracefully: form remains fully usable even if ML endpoint is unavailable
    } finally {
      if (abortControllerRef.current === controller) {
        setIsPredicting(false);
      }
    }
  };

  // Debounced prediction while typing description in Add mode
  useEffect(() => {
    if (!isOpen || mode === "edit") return undefined;

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    const trimmed = values.title.trim();

    if (trimmed.length < 3) {
      setIsPredicting(false);
      return undefined;
    }

    if (manualCategorySelected || trimmed.toLowerCase() === lastPredictedDescRef.current) {
      return undefined;
    }

    debounceTimerRef.current = setTimeout(() => {
      runCategoryPrediction(trimmed);
    }, 450);

    return () => {
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    };
  }, [values.title, isOpen, mode, manualCategorySelected]);

  const handleChange = (field) => (event) => {
    const val = event.target.value;

    if (field === "category") {
      const isExplicitManual = val !== "";
      setManualCategorySelected(isExplicitManual);
      manualCategoryRef.current = isExplicitManual;

      if (val === "" || val === "__auto__") {
        setFeedbackStatus("none");
      } else if (aiSuggestion) {
        setFeedbackStatus(
          val === aiSuggestion.category ? "confirmed" : "corrected"
        );
      } else {
        setFeedbackStatus("none");
      }
    }

    setValues((prev) => ({ ...prev, [field]: val }));
    setApiError("");
    if (errors[field]) {
      setErrors((prev) => ({ ...prev, [field]: "" }));
      setShaking((prev) => ({ ...prev, [field]: false }));
    }
  };

  const handleConfirmPrediction = () => {
    if (!aiSuggestion) return;
    setValues((prev) => ({ ...prev, category: aiSuggestion.category }));
    setManualCategorySelected(true);
    manualCategoryRef.current = true;
    setFeedbackStatus("confirmed");
  };

  const handleDescriptionBlur = () => {
    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    runCategoryPrediction(values.title);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setApiError("");
    const nextErrors = {};

    if (values.amount === "" || Number(values.amount) <= 0) {
      nextErrors.amount = "Please enter an amount greater than 0.";
    }
    if (values.title.trim() === "") {
      nextErrors.title = "Please enter an expense description.";
    }
    if (values.date === "") {
      nextErrors.date = "Please select a date.";
    }
    if (values.category === "") {
      nextErrors.category = "Please choose a category (or Auto-categorize).";
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setShaking({});
      requestAnimationFrame(() => {
        setShaking({
          amount: Boolean(nextErrors.amount),
          title: Boolean(nextErrors.title),
          date: Boolean(nextErrors.date),
          category: Boolean(nextErrors.category),
        });
      });
      return;
    }

    const isAutoOption = values.category === "__auto__";
    const matchedAiPrediction =
      aiSuggestion && values.category === aiSuggestion.category;
    const isEdit = mode === "edit" && Boolean(expense?.id);

    // Record feedback only when user confirmed/corrected or explicitly chose a category (never for __auto__)
    const feedbackConfirmed = isAutoOption
      ? false
      : isEdit
      ? feedbackStatus === "confirmed" ||
        feedbackStatus === "corrected" ||
        values.category !== expense?.category
      : Boolean(values.category);

    const payload = {
      amount: Number(values.amount),
      description: values.title.trim(),
      expense_date: values.date,
      category: isAutoOption ? "" : values.category,
      payment_method: values.payment_method || "UPI",
      ai_categorized: Boolean(isAutoOption || matchedAiPrediction),
      predicted_category: aiSuggestion?.category || undefined,
      feedback_confirmed: feedbackConfirmed,
    };

    setSaving(true);
    try {
      if (isEdit) {
        await expenseService.updateExpense(expense.id, payload);
      } else {
        await expenseService.createExpense(payload);
      }
      triggerRefresh();
      onClose();
    } catch (err) {
      setApiError(extractApiError(err, "Unable to save expense."));
    } finally {
      setSaving(false);
    }
  };

  const isEdit = mode === "edit";
  const pct =
    aiSuggestion?.confidence != null
      ? Math.round(Number(aiSuggestion.confidence) * 100)
      : null;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEdit ? "Edit Transaction" : "Add Expense"}
      titleId={isEdit ? "editModalTitle" : "addModalTitle"}
      Icon={isEdit ? Pencil : PlusCircle}
    >
      <form className="expense-form" onSubmit={handleSubmit} noValidate>
        {apiError && (
          <div className="api-inline-error" role="alert">
            {apiError}
          </div>
        )}

        <div
          className={`form-field ${errors.amount ? "has-error" : ""} ${
            shaking.amount ? "is-shaking" : ""
          }`}
          style={{ "--field-delay": "0ms" }}
        >
          <label className="form-label" htmlFor={`${mode}Amount`}>
            Amount (₹)
          </label>
          <div className="input-wrap">
            <input
              className="form-input"
              id={`${mode}Amount`}
              name="amount"
              type="number"
              min="0.01"
              step="0.01"
              placeholder="Enter amount"
              value={values.amount}
              onChange={handleChange("amount")}
              required
            />
          </div>
          <span className="error-message" role="alert">
            {errors.amount || ""}
          </span>
        </div>

        <div
          className={`form-field ${errors.title ? "has-error" : ""} ${
            shaking.title ? "is-shaking" : ""
          }`}
          style={{ "--field-delay": "40ms" }}
        >
          <label className="form-label" htmlFor={`${mode}Title`}>
            Title / Description
          </label>
          <div className="input-wrap">
            <input
              className="form-input"
              id={`${mode}Title`}
              name="title"
              type="text"
              placeholder="Enter expense description"
              value={values.title}
              onChange={handleChange("title")}
              onBlur={handleDescriptionBlur}
              required
            />
          </div>
          <span className="error-message" role="alert">
            {errors.title || ""}
          </span>
        </div>

        <div
          className={`form-field ${errors.date ? "has-error" : ""} ${
            shaking.date ? "is-shaking" : ""
          }`}
          style={{ "--field-delay": "80ms" }}
        >
          <label className="form-label" htmlFor={`${mode}Date`}>
            Date
          </label>
          <div className="input-wrap">
            <input
              className="form-input"
              id={`${mode}Date`}
              name="date"
              type="date"
              value={values.date}
              onChange={handleChange("date")}
              required
            />
          </div>
          <span className="error-message" role="alert">
            {errors.date || ""}
          </span>
        </div>

        <div
          className={`form-field ${errors.category ? "has-error" : ""} ${
            shaking.category ? "is-shaking" : ""
          }`}
          style={{ "--field-delay": "120ms" }}
        >
          <div className="form-label-row">
            <label className="form-label" htmlFor={`${mode}Category`}>
              Category
            </label>
            {isPredicting && (
              <span className="ai-suggestion-pill is-loading" aria-live="polite">
                <Sparkles aria-hidden="true" />
                <span>Predicting...</span>
              </span>
            )}
            {!isPredicting && aiSuggestion && values.category !== "__auto__" && (
              <div className="ai-feedback-controls" aria-live="polite">
                {feedbackStatus === "pending" && (
                  <>
                    <span className="ai-suggestion-pill">
                      <Sparkles aria-hidden="true" />
                      <span>
                        {pct != null ? `AI suggested · ${pct}%` : "AI predicted"}
                      </span>
                    </span>
                    <button
                      type="button"
                      className="ai-confirm-chip"
                      onClick={handleConfirmPrediction}
                      title="Confirm AI category for future training"
                    >
                      <Check aria-hidden="true" />
                      <span>Confirm</span>
                    </button>
                  </>
                )}
                {feedbackStatus === "confirmed" && (
                  <span className="ai-suggestion-pill is-confirmed">
                    <Check aria-hidden="true" />
                    <span>Confirmed</span>
                  </span>
                )}
                {feedbackStatus === "corrected" && (
                  <span className="ai-suggestion-pill is-corrected">
                    <span>Corrected from {aiSuggestion.category}</span>
                  </span>
                )}
              </div>
            )}
          </div>
          <div className="input-wrap">
            <select
              className="form-input form-select"
              id={`${mode}Category`}
              name="category"
              value={values.category}
              onChange={handleChange("category")}
              required
            >
              <option value="">Select category</option>
              {!isEdit && (
                <option value="__auto__">Auto-categorize (ML Predict)</option>
              )}
              {CATEGORIES.map((cat) => (
                <option key={cat.name} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>
          <span className="error-message" role="alert">
            {errors.category || ""}
          </span>
        </div>

        <div className="form-field" style={{ "--field-delay": "160ms" }}>
          <label className="form-label" htmlFor={`${mode}Payment`}>
            Payment Method
          </label>
          <div className="input-wrap">
            <select
              className="form-input form-select"
              id={`${mode}Payment`}
              name="payment_method"
              value={values.payment_method}
              onChange={handleChange("payment_method")}
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="modal-actions">
          <button
            type="button"
            className="btn-secondary"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button type="submit" className="btn-primary" disabled={saving}>
            {saving ? "Saving..." : isEdit ? "Update" : "Save"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
