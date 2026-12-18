import type { ReactNode } from "react";

export interface SettingsGroupProps {
  /** Accessible label for the settings group. */
  label?: string;
  /** Optional visible heading rendered above the grouped rows. */
  heading?: string;
  children: ReactNode;
  className?: string;
}

export function SettingsGroup({
  label,
  heading,
  children,
  className,
}: SettingsGroupProps) {
  return (
    <section
      aria-label={!heading ? label : undefined}
      className={className}
    >
      {heading && (
        <h3 className="pb-3 text-base font-semibold text-text-primary">
          {heading}
        </h3>
      )}
      <div className="divide-y divide-border-gray-1">{children}</div>
    </section>
  );
}
