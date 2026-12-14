import { Icon } from "@components/primitives/Icons";
import { Check } from "@Icons";
import type { MenuItemProps } from "./Menu.type";

export function MenuItem({
  icon,
  iconClassName,
  label,
  onClick,
  onMouseEnter,
  onMouseDown,
  rightIcon,
  selected,
  danger,
  disabled,
  variant = "ghost",
}: MenuItemProps) {
  const isBrand = variant === "brand" && !danger;

  const variantClasses = danger
    ? "text-danger hover:bg-danger-surface"
    : variant === "brand"
      ? "brand-gradient border border-border-brand text-text-inverted element-box-shadow"
      : variant === "primary"
        ? "bg-surface-1 border border-border-gray-1 text-text-primary element-box-shadow hover:bg-surface-2"
        : variant === "hovered"
          ? "bg-surface-2 text-text-primary"
          : "text-text-primary hover:bg-surface-2";

  const iconColor = danger ? "danger" : isBrand ? "white" : "muted";
  const rightColor = danger ? "danger" : isBrand ? "white" : "muted";

  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      onMouseDown={onMouseDown}
      disabled={disabled}
      className={[
        "flex items-center justify-between w-full min-h-6.5 p-1 gap-1.5 rounded-md text-left transition-colors shrink-0",
        variantClasses,
        disabled ? "opacity-40 cursor-not-allowed" : "cursor-pointer",
      ].join(" ")}
    >
      <span className="flex items-center gap-1.5 min-w-0">
        {icon && <Icon icon={icon} size={16} color={iconColor} className={iconClassName} />}
        <span className="text-sm leading-4.5 truncate">
          {label}
        </span>
      </span>

      {selected && <Icon icon={Check} size={16} color={isBrand ? "white" : "brand"} />}
      {!selected && rightIcon && <Icon icon={rightIcon} size={16} color={rightColor} />}
    </button>
  );
}
