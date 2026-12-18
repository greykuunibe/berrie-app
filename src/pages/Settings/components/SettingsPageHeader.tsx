import type { ReactNode } from "react";

export interface SettingsPageHeaderProps {
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function SettingsPageHeader({
  title,
  description,
  action,
  className,
}: SettingsPageHeaderProps) {
  return (
    <header
      className={`flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between ${className ?? ""}`.trim()}
    >
      <div className="flex min-w-0 flex-col gap-0.5">
        <h2 className="w-full text-lg font-semibold leading-8 text-text-primary">
          {title}
        </h2>
        {description && (
          <p className="text-sm text-text-muted">{description}</p>
        )}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </header>
  );
}
