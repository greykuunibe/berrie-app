import type { ReactNode } from "react";

export interface SettingsSectionProps {
  children: ReactNode;
  className?: string;
}

export function SettingsSection({ children, className }: SettingsSectionProps) {
  return (
    <div className={`flex flex-col gap-6 ${className ?? ""}`.trim()}>
      {children}
    </div>
  );
}
