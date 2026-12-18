export interface SettingsStatCardProps {
  label: string;
  value: string;
  dotClassName?: string;
}

export function SettingsStatCard({
  label,
  value,
  dotClassName,
}: SettingsStatCardProps) {
  return (
    <div className="flex flex-col gap-0.5 rounded-xl border border-border-gray-1 bg-surface-0 p-3">
      <span className="flex items-center gap-1.5 text-xs text-text-muted">
        {dotClassName && (
          <span className={`h-2 w-2 rounded-full ${dotClassName}`} />
        )}
        {label}
      </span>
      <span className="text-sm font-medium text-text-primary tabular-nums">
        {value}
      </span>
    </div>
  );
}
