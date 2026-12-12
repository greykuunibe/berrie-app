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
      /** `default` = subtle pill track, `flat` = transparent track (Figma Flat), `elevated` = bordered surface-1 track (Figma Elevated) */
      appearance?: "default" | "flat" | "elevated";
      options: ToggleOption[];
      value: string;
      onChange: (value: string) => void;
      iconOnly?: boolean;
      stretch?: boolean;
    }
  | {
      variant: "openMenu";
      children: ReactNode;
    };
