import { ToggleGroup } from "@components/primitives";
import { Commentary, Concordance, Grid, Lexicon, Map } from "@Icons";

export type ResourceCategoryTab =
  | "all"
  | "commentary"
  | "lexicon"
  | "concordance"
  | "maps";

export interface ResourcePanelToggleBarProps {
  value: ResourceCategoryTab;
  onChange: (value: ResourceCategoryTab) => void;
}

const RESOURCE_TABS = [
  { label: "All", value: "all", icon: Grid },
  { label: "Commentary", value: "commentary", icon: Commentary },
  { label: "Lexicon", value: "lexicon", icon: Lexicon },
  { label: "Concordance", value: "concordance", icon: Concordance },
  { label: "Maps", value: "maps", icon: Map },
];

/**
 * Figma `Resource Panel Toggle Bar` — Elevated pill bar with All, Commentary, Lexicon, Concordance, Maps.
 */
export function ResourcePanelToggleBar({
  value,
  onChange,
}: ResourcePanelToggleBarProps) {
  return (
    <ToggleGroup
      variant="toggle"
      appearance="elevated"
      value={value}
      onChange={(v) => onChange(v as ResourceCategoryTab)}
      options={RESOURCE_TABS}
    />
  );
}
