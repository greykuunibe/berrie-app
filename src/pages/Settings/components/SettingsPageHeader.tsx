import type { ReactNode } from "react";
import { Button } from "@components/primitives";
import { XMark } from "@Icons";
import { useUIStore } from "@/stores/ui.store";

export interface SettingsPageHeaderProps {
  title: string;
  action?: ReactNode;
  onClose?: () => void;
  className?: string;
}

export function SettingsPageHeader({
  title,
  action,
  onClose,
  className,
}: SettingsPageHeaderProps) {
  const closeSettingsDialog = useUIStore((s) => s.closeSettingsDialog);
  const handleClose = onClose ?? closeSettingsDialog;

  return (
    <header
      className={`flex shrink-0 items-center justify-between gap-4 border-b border-border-gray-1 bg-surface-1 px-4 py-3 ${className ?? ""}`.trim()}
    >
      <h2 className="min-w-0 truncate text-lg font-semibold leading-8 text-text-primary">
        {title}
      </h2>
      <div className="flex shrink-0 items-center gap-2">
        {action}
        <Button
          variant="secondary"
          size="sm"
          icon={XMark}
          iconButton
          iconSize={16}
          iconColor="muted"
          aria-label="Close settings"
          onClick={handleClose}
          className="h-8! w-8!"
        />
      </div>
    </header>
  );
}
