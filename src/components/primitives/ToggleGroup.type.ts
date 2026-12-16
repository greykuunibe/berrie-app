import type { IconComponent } from "@components/primitives/Icons";

export interface ToggleOption {
  icon?: IconComponent;
  label?: string;
  value: string;
}

export interface ToggleGroupProps {
  options: ToggleOption[];
  value: string;
  onChange: (value: string) => void;
  ariaLabel?: string;
  iconOnly?: boolean;
  stretch?: boolean;
  maxVisibleOptions?: number;
}
