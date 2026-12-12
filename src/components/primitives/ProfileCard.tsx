import { Button } from "./Button";
import { Camera } from "@Icons";

export interface ProfileCardProps {
  /** Optional profile photo URL */
  avatarUrl?: string | null;
  /** Optional display name / initials shown when no photo is provided */
  name?: string;
  /** Click handler for the bottom-right edit/upload action button */
  onEdit?: () => void;
  /** Optional accessible label for the edit action */
  editLabel?: string;
  className?: string;
}

function getInitials(name?: string): string {
  if (!name?.trim()) return "";
  const parts = name.trim().split(/\s+/);
  return parts
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function ProfileCard({
  avatarUrl,
  name,
  onEdit,
  editLabel = "Change profile image",
  className,
}: ProfileCardProps) {
  const initials = getInitials(name);

  return (
    <div className={["relative inline-block w-37.5 h-37.5 shrink-0", className].filter(Boolean).join(" ")}>
      {/* 150×150 brand gradient card */}
      <div className="relative flex items-center justify-center w-full h-full rounded-xl brand-gradient border border-border-brand element-box-shadow overflow-hidden">
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt={name ?? "Profile"}
            className="w-full h-full object-cover"
          />
        ) : (
          <>
            {/* Subtle botanical berry motif matching Figma Profile Card */}
            <svg
              viewBox="0 0 150 150"
              fill="none"
              aria-hidden="true"
              className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
            >
              <path
                d="M118 22C94 34 78 52 72 80C66 56 50 42 30 38"
                stroke="white"
                strokeWidth="2.5"
                strokeLinecap="round"
              />
              <circle cx="52" cy="86" r="16" fill="white" fillOpacity="0.45" />
              <circle cx="80" cy="96" r="18" fill="white" fillOpacity="0.55" />
              <circle cx="64" cy="112" r="14" fill="white" fillOpacity="0.4" />
              <circle cx="96" cy="74" r="12" fill="white" fillOpacity="0.35" />
              <path
                d="M78 46C86 30 104 24 118 26C114 40 102 52 84 54"
                fill="white"
                fillOpacity="0.3"
              />
              <path
                d="M66 54C56 40 42 36 28 40C34 52 46 60 62 60"
                fill="white"
                fillOpacity="0.25"
              />
            </svg>

            {initials ? (
              <span className="relative z-10 text-4xl font-semibold tracking-tight text-text-inverted select-none">
                {initials}
              </span>
            ) : (
              <div className="relative z-10 flex items-center justify-center w-16 h-16 rounded-full bg-white/15 border border-white/25 backdrop-blur-xs">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  aria-hidden="true"
                  className="w-8 h-8 text-text-inverted"
                >
                  <circle cx="12" cy="8" r="4" stroke="currentColor" strokeWidth="1.75" />
                  <path
                    d="M5 19.5C5.8 16.5 8.5 14.5 12 14.5C15.5 14.5 18.2 16.5 19 19.5"
                    stroke="currentColor"
                    strokeWidth="1.75"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}
          </>
        )}
      </div>

      {/* Overlapping 40×40 Brand edit IconButton at bottom-right */}
      {onEdit && (
        <div className="absolute -bottom-3 -right-3 z-20">
          <Button
            variant="brand"
            size="md"
            icon={Camera}
            iconButton
            iconSize={16}
            aria-label={editLabel}
            onClick={onEdit}
          />
        </div>
      )}
    </div>
  );
}
