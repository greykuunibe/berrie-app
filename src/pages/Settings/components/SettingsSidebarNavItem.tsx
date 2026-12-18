import { Icon } from "@components/primitives";
import type { SettingsSidebarIcon } from "../constants";

export interface SettingsSidebarNavItemProps {
  label: string;
  icon?: SettingsSidebarIcon;
  selected?: boolean;
  onClick: () => void;
}

export function SettingsSidebarNavItem({
  label,
  icon,
  selected = false,
  onClick,
}: SettingsSidebarNavItemProps) {
  return (
    <button
      type="button"
      aria-current={selected ? "page" : undefined}
      onClick={onClick}
      className={`flex min-h-9 w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm transition-colors ${
        selected
          ? "bg-surface-2 text-text-primary"
          : "text-text-primary hover:bg-surface-2"
      }`}
    >
      {icon && <Icon icon={icon} size={16} color="muted" />}
      <span className="truncate">{label}</span>
    </button>
  );
}
