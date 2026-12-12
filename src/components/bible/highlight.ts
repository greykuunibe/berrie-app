export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";

export const HIGHLIGHT_COLORS: Record<HighlightColor, { bg: string; border: string; swatch: string }> = {
  yellow: { bg: "#FEF6A8", border: "#E5CF47", swatch: "#FDE047" },
  green:  { bg: "#DCFCE7", border: "#86EFAC", swatch: "#A7F3D0" },
  blue:   { bg: "#DBEAFE", border: "#93C5FD", swatch: "#BFDBFE" },
  pink:   { bg: "#FCE7F3", border: "#F9A8D4", swatch: "#FBCFE8" },
  purple: { bg: "#EDE9FE", border: "#C4B5FD", swatch: "#DDD6FE" },
};

export const HIGHLIGHT_COLOR_ORDER: HighlightColor[] = ["yellow", "green", "blue", "pink", "purple"];

export const SELECTED_BG = "#DBEAFE";
