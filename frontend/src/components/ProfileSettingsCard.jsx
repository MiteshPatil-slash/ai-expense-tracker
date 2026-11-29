import { useEffect, useRef } from "react";
import {
  Briefcase,
  Building2,
  Camera,
  ChevronDown,
  Mail,
  Phone,
  Trash2,
  User,
} from "lucide-react";
import { useCursorGlow } from "../hooks/useCursorGlow";
import { useScrollReveal } from "../hooks/useScrollReveal";

const OCCUPATION_OPTIONS = [
  "Student",
  "Employed / Salaried",
  "Self-Employed / Freelancer",
  "Business Owner",
  "Homemaker",
  "Other",
];

/**
 * Profile Information card for Settings.
 * Starts completely empty so user data can be fetched and hydrated automatically.
 */
export default function ProfileSettingsCard({
  profile,
  onChangeField,
  onAvatarChange,
  onAvatarRemove,
  staggerMs = 280,
}) {
  const fileInputRef = useRef(null);
  const objectUrlRef = useRef(null);
  const handleMouseMove = useCursorGlow();
  const { ref: cardRef, revealClass, revealStyle } = useScrollReveal(staggerMs);

  useEffect(() => {
    return () => {
      if (objectUrlRef.current) {
        URL.revokeObjectURL(objectUrlRef.current);
      }
    };
  }, []);

  const handleFileChange = (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
    }
    const previewUrl = URL.createObjectURL(file);
    objectUrlRef.current = previewUrl;
    onAvatarChange(previewUrl, file);
  };

  const handleRemoveClick = () => {
    if (objectUrlRef.current) {
      URL.revokeObjectURL(objectUrlRef.current);
      objectUrlRef.current = null;
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    if (typeof onAvatarRemove === "function") {
      onAvatarRemove();
    }
  };

  return (
    <section
      ref={cardRef}
      className={`card glass-card settings-card reveal-card ${revealClass}`}
      style={revealStyle}
      onMouseMove={handleMouseMove}
      aria-labelledby="profile-settings-title"
    >
      <div className="settings-card-header">
        <span className="settings-card-icon" aria-hidden="true">
          <User />
        </span>
        <div>
          <h2 className="card-title" id="profile-settings-title">
            Profile Information
          </h2>
          <p className="settings-card-subtitle">Update your personal details</p>
        </div>
      </div>

      {/* Avatar placeholder & optional local file preview */}
      <div className="settings-avatar-section">
        <div className="settings-avatar-wrap">
          <div className="settings-avatar-circle">
            {profile.avatarUrl ? (
              <img
                src={profile.avatarUrl}
                alt="User profile avatar"
                className="settings-avatar-img"
              />
            ) : (
              <User className="settings-avatar-placeholder-icon" aria-hidden="true" />
            )}
          </div>
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="sr-only-input"
            id="settings-avatar-input"
            aria-label="Upload profile photo"
            onChange={handleFileChange}
          />
          <button
            type="button"
            className="avatar-upload-btn"
            aria-label="Change profile photo"
            title="Upload profile photo"
            onClick={() => fileInputRef.current?.click()}
          >
            <Camera aria-hidden="true" />
          </button>
          {profile.avatarUrl && (
            <button
              type="button"
              className="avatar-remove-btn"
              aria-label="Remove profile photo"
              title="Remove profile photo"
              onClick={handleRemoveClick}
            >
              <Trash2 aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {/* DATA HOOK: Fields reflect fetched user profile values dynamically */}
      <div className="settings-fields-list">
        <div className="settings-field-row">
          <span className="settings-field-icon" aria-hidden="true">
            <User />
          </span>
          <div className="settings-field-control">
            <label htmlFor="settings-full-name" className="settings-field-label">
              Full Name
            </label>
            <input
              id="settings-full-name"
              name="fullName"
              type="text"
              className="settings-input"
              placeholder="Enter your full name"
              value={profile.fullName}
              onChange={(e) => onChangeField("fullName", e.target.value)}
            />
          </div>
        </div>

        <div className="settings-field-row">
          <span className="settings-field-icon" aria-hidden="true">
            <Mail />
          </span>
          <div className="settings-field-control">
            <label htmlFor="settings-email" className="settings-field-label">
              Email
            </label>
            <input
              id="settings-email"
              name="email"
              type="email"
              className="settings-input"
              placeholder="Enter your email address"
              value={profile.email}
              onChange={(e) => onChangeField("email", e.target.value)}
            />
          </div>
        </div>

        <div className="settings-field-row">
          <span className="settings-field-icon" aria-hidden="true">
            <Phone />
          </span>
          <div className="settings-field-control">
            <label htmlFor="settings-phone" className="settings-field-label">
              Phone
            </label>
            <input
              id="settings-phone"
              name="phone"
              type="tel"
              className="settings-input"
              placeholder="Enter your phone number"
              value={profile.phone}
              onChange={(e) => onChangeField("phone", e.target.value)}
            />
          </div>
        </div>

        <div className="settings-field-row">
          <span className="settings-field-icon" aria-hidden="true">
            <Briefcase />
          </span>
          <div className="settings-field-control">
            <label htmlFor="settings-occupation" className="settings-field-label">
              Occupation / Work
            </label>
            <div className="settings-select-wrap">
              <select
                id="settings-occupation"
                name="occupation"
                className={`settings-input settings-select${
                  profile.occupation ? "" : " is-placeholder"
                }`}
                value={profile.occupation}
                onChange={(e) => onChangeField("occupation", e.target.value)}
              >
                <option value="">Select occupation</option>
                {OCCUPATION_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option}
                  </option>
                ))}
              </select>
              <ChevronDown className="settings-select-chevron" aria-hidden="true" />
            </div>
          </div>
        </div>

        <div className="settings-field-row">
          <span className="settings-field-icon" aria-hidden="true">
            <Building2 />
          </span>
          <div className="settings-field-control">
            <label htmlFor="settings-institution" className="settings-field-label">
              Institution / Company
            </label>
            <input
              id="settings-institution"
              name="institution"
              type="text"
              className="settings-input"
              placeholder="Enter your institution or company"
              value={profile.institution}
              onChange={(e) => onChangeField("institution", e.target.value)}
            />
          </div>
        </div>
      </div>
    </section>
  );
}
