import type { ReactNode } from "react";

export interface SettingsCardProps {
  title?: string;
  description?: ReactNode;
  headerAction?: ReactNode;
  surface?: "elevated" | "subtle";
  children?: ReactNode;
  className?: string;
}

const SURFACE_CLASSES = {
  elevated: "bg-surface-1 element-box-shadow",
  subtle: "bg-surface-2",
} as const;

export function SettingsCard({
  title,
  description,
  headerAction,
  surface = "elevated",
  children,
  className,
}: SettingsCardProps) {
  const hasHeader = Boolean(title || description || headerAction);

  return (
    <div
      className={`flex flex-col gap-3 rounded-2xl border border-border-gray-1 p-4 ${SURFACE_CLASSES[surface]} ${className ?? ""}`.trim()}
    >
      {hasHeader && (
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 flex-col gap-1">
            {title && (
              <h3 className="text-sm font-medium text-text-primary">{title}</h3>
            )}
            {description && (
              <p className="text-sm text-text-muted">{description}</p>
            )}
          </div>
          {headerAction && <div className="shrink-0">{headerAction}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
