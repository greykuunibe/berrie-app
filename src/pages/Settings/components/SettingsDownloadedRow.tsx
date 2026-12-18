import { Button } from "@components/primitives";
import { Delete } from "@Icons";

export interface SettingsDownloadedRowProps {
  abbr: string;
  title: string;
  subtitle: string;
  mutedAbbr?: boolean;
  onRemove: () => void;
}

export function SettingsDownloadedRow({
  abbr,
  title,
  subtitle,
  mutedAbbr = false,
  onRemove,
}: SettingsDownloadedRowProps) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-xl border border-border-gray-1 bg-surface-0 px-3 py-2">
      <div className="flex min-w-0 items-center gap-3">
        <span
          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border-gray-1 bg-surface-1 text-xs font-medium ${
            mutedAbbr ? "text-text-muted" : "text-text-primary"
          }`}
        >
          {abbr}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-sm font-medium text-text-primary">
            {title}
          </span>
          <span className="text-xs text-text-muted">{subtitle}</span>
        </div>
      </div>
      <Button
        variant="ghost"
        size="sm"
        icon={Delete}
        iconSize={15}
        iconColor="danger"
        onClick={onRemove}
        className="shrink-0 text-danger"
      >
        Remove
      </Button>
    </div>
  );
}
