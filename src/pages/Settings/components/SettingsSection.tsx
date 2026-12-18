import type { ReactNode } from "react";

export interface SettingsSectionProps {
  header?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function SettingsSection({
  header,
  children,
  className,
}: SettingsSectionProps) {
  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden">
      {header}
      <div className="min-h-0 flex-1 overflow-y-auto p-4">
        <div className={`flex flex-col gap-6 ${className ?? ""}`.trim()}>
          {children}
        </div>
      </div>
    </div>
  );
}
