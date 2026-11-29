import { Coins, Info } from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

/**
 * Budget Setting card for Settings.
 * Keeps total budget input empty initially so user budget data can be fetched dynamically.
 */
export default function BudgetSettingCard({
  budget,
  monthLabel = "",
  onChangeBudget,
  staggerMs = 360,
}) {
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  return (
    <section
      ref={cardRef}
      className={`card glass-card settings-card budget-settings-card reveal-card ${revealClass}`}
      style={revealStyle}
      onMouseMove={handleMouseMove}
      aria-labelledby="budget-settings-title"
    >
      <div className="settings-card-header">
        <span className="settings-card-icon" aria-hidden="true">
          <Coins />
        </span>
        <div>
          <h2 className="card-title" id="budget-settings-title">
            Budget Setting
          </h2>
          <p className="settings-card-subtitle">
            {monthLabel
              ? `Set your monthly limit for ${monthLabel}`
              : "Set your total budget for expense tracking"}
          </p>
        </div>
      </div>

      {/* Wallet & Coins Illustration matching SpendWise AI visual language */}
      <div className="budget-illustration-stage" aria-hidden="true">
        <div className="budget-illustration-halo">
          <svg
            className="budget-wallet-svg"
            viewBox="0 0 140 120"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <path
              d="M18 46L10 42M16 58L7 60M122 44L130 39M124 56L133 58"
              stroke="#A78BFA"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <circle cx="64" cy="36" r="16" fill="url(#coinGradBack)" />
            <circle cx="64" cy="36" r="11.5" stroke="#FEF08A" strokeWidth="1.5" opacity="0.65" />
            <circle cx="84" cy="31" r="15" fill="url(#coinGradFront)" />
            <circle cx="84" cy="31" r="10.5" stroke="#FEF9C3" strokeWidth="1.5" opacity="0.7" />
            <rect x="81" y="25" width="6" height="12" rx="3" fill="#FFFBEB" opacity="0.7" />

            <rect x="31" y="38" width="78" height="52" rx="14" fill="#6D28D9" />
            <rect x="31" y="44" width="78" height="52" rx="14" fill="url(#walletGrad)" />
            <path
              d="M41 51H99"
              stroke="rgba(255,255,255,0.28)"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <rect x="86" y="59" width="25" height="20" rx="10" fill="#6D28D9" />
            <circle cx="96" cy="69" r="4" fill="#DDD6FE" />

            <defs>
              <linearGradient id="walletGrad" x1="31" y1="44" x2="109" y2="96" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#9333EA" />
                <stop offset="55%" stopColor="#7C3AED" />
                <stop offset="100%" stopColor="#5B21B6" />
              </linearGradient>
              <linearGradient id="coinGradBack" x1="48" y1="20" x2="80" y2="52" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FDE047" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
              <linearGradient id="coinGradFront" x1="69" y1="16" x2="99" y2="46" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stopColor="#FEF08A" />
                <stop offset="100%" stopColor="#F59E0B" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      <div className="budget-form-block">
        <label htmlFor="settings-total-budget" className="budget-input-title">
          Total Budget (₹){monthLabel ? ` · ${monthLabel}` : ""}
        </label>
        <p className="budget-input-subtitle">
          Enter your overall monthly limit — updates Dashboard & Insights automatically
        </p>

        <div className="currency-input-group">
          <span className="currency-prefix" aria-hidden="true">
            ₹
          </span>
          <input
            id="settings-total-budget"
            name="totalBudget"
            type="number"
            min="0"
            step="1"
            inputMode="numeric"
            className="currency-input"
            placeholder="0"
            value={budget.totalBudget}
            onChange={(e) => onChangeBudget(e.target.value)}
          />
        </div>
      </div>

      <div className="budget-info-box" role="note">
        <span className="budget-info-icon" aria-hidden="true">
          <Info />
        </span>
        <p className="budget-info-text">
          This is your monthly budget limit. Your total spending, remaining amount,
          and budget alerts are calculated automatically from real transactions.
        </p>
      </div>
    </section>
  );
}
