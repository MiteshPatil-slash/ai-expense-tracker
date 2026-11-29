import { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import Modal from "./Modal";
import { useExpenseData } from "../context/ExpenseDataContext";
import { extractApiError } from "../services/api";
import { expenseService } from "../services/expenseService";
import { formatINR } from "../utils/formatters";

export default function DeleteConfirmModal({
  isOpen,
  expense = null,
  onClose,
}) {
  const { triggerRefresh } = useExpenseData();
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (isOpen) {
      setDeleting(false);
      setError("");
    }
  }, [isOpen]);

  const handleDelete = async () => {
    if (!expense?.id) {
      onClose();
      return;
    }
    setDeleting(true);
    setError("");
    try {
      await expenseService.deleteExpense(expense.id);
      triggerRefresh();
      onClose();
    } catch (err) {
      setError(extractApiError(err, "Failed to delete expense."));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Delete Transaction"
      titleId="deleteModalTitle"
      Icon={Trash2}
      iconDanger
      small
    >
      {error && (
        <div className="api-inline-error" role="alert">
          {error}
        </div>
      )}
      <p className="delete-confirm-text">
        {expense
          ? `Are you sure you want to delete "${expense.description}" (${formatINR(
              expense.amount || 0
            )})? This action cannot be undone.`
          : "Are you sure you want to delete this transaction? This action cannot be undone."}
      </p>
      <div className="modal-actions">
        <button
          type="button"
          className="btn-secondary"
          onClick={onClose}
          disabled={deleting}
        >
          Cancel
        </button>
        <button
          type="button"
          className="btn-danger"
          onClick={handleDelete}
          disabled={deleting}
        >
          {deleting ? "Deleting..." : "Delete"}
        </button>
      </div>
    </Modal>
  );
}
