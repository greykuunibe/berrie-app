import type { ReactNode } from "react";

export interface SettingsRowProps {
  title: ReactNode;
  description?: ReactNode;
  badge?: string;
  tone?: "default" | "danger";
  density?: "default" | "compact";
  action?: ReactNode;
  className?: string;
}

const DENSITY_CLASSES = {
  default: "py-4 gap-6",
  compact: "py-2 gap-4",
} as const;

export function SettingsRow({
  title,
  description,
  badge,
  tone = "default",
  density = "default",
  action,
  className,
}: SettingsRowProps) {
  return (
    <div
      className={`flex items-center justify-between ${DENSITY_CLASSES[density]} ${className ?? ""}`.trim()}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <span
          className={`flex items-center gap-2 text-sm font-medium ${
            tone === "danger" ? "text-danger" : "text-text-primary"
          }`}
        >
          {title}
          {badge && (
            <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-text-muted">
              {badge}
            </span>
          )}
        </span>
        {description && (
          <span className="text-sm text-text-muted">{description}</span>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
