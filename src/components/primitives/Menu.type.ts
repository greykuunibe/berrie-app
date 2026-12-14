import type { IconComponent } from "@components/primitives/Icons";

export type MenuItemVariant = "ghost" | "primary" | "hovered" | "brand";

export interface MenuItemProps {
  icon?: IconComponent;
  iconClassName?: string;
  label: string;
  onClick?: () => void;
  onMouseEnter?: () => void;
  onMouseDown?: (e: React.MouseEvent<HTMLButtonElement>) => void;
  rightIcon?: IconComponent;
  selected?: boolean;
  danger?: boolean;
  disabled?: boolean;
  /** Visual variant matching Figma NavItem: ghost (default), primary, hovered, brand */
  variant?: MenuItemVariant;
}

export interface MenuProps {
  children: React.ReactNode;
  /** `default` = 200px (w-50), `sm` = 150px (w-37.5, Figma Sub Menu) */
  size?: "default" | "sm";
  className?: string;
}
