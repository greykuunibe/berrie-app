import type { ReactNode } from "react";
import type { IconComponent } from "@components/primitives/Icons";

export interface ToggleOption {
  icon?: IconComponent;
  label?: string;
  value: string;
}

export type ToggleGroupProps =
  | {
      variant: "toggle";
      /** The group surface is primary; the selected tab is secondary and the rest are ghost. */
      appearance?: "default" | "flat" | "elevated";
      options: ToggleOption[];
      value: string;
      onChange: (value: string) => void;
      ariaLabel?: string;
      iconOnly?: boolean;
      stretch?: boolean;
      maxVisibleOptions?: number;
    }
  | {
      variant: "openMenu";
      children: ReactNode;
    };
