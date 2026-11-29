import { X } from "lucide-react";
import { useFocusTrap } from "../hooks/useFocusTrap";

export default function Modal({
  isOpen,
  onClose,
  title,
  titleId,
  Icon,
  iconDanger = false,
  small = false,
  children
}) {
  const dialogRef = useFocusTrap(isOpen, onClose);

  return (
    <div
      className={`modal-backdrop ${isOpen ? "is-open" : ""}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-hidden={!isOpen}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div ref={dialogRef} className={`modal-dialog ${small ? "modal-dialog-sm" : ""}`}>
        <div className="modal-header">
          <div className="modal-title-group">
            <span
              className={`modal-icon-badge ${iconDanger ? "modal-icon-danger" : ""}`}
              aria-hidden="true"
            >
              <Icon />
            </span>
            <h2 className="modal-title" id={titleId}>
              {title}
            </h2>
          </div>

          <button
            type="button"
            className="icon-btn modal-close-btn"
            aria-label={`Close ${title} modal`}
            onClick={onClose}
          >
            <X />
          </button>
        </div>

        {children}
      </div>
    </div>
  );
}
