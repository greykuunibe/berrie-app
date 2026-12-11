export type HighlightColor = "yellow" | "green" | "blue" | "pink" | "purple";

export const HIGHLIGHT_COLORS: Record<HighlightColor, { bg: string; border: string; swatch: string }> = {
  yellow: { bg: "#614d1d", border: "#d9ae48", swatch: "#cfa036" },
  green:  { bg: "#294f3a", border: "#6db88d", swatch: "#519e72" },
  blue:   { bg: "#264968", border: "#73addc", swatch: "#4f8ec2" },
  pink:   { bg: "#683047", border: "#de82a6", swatch: "#c5638b" },
  purple: { bg: "#4b3970", border: "#a994e3", swatch: "#8a72cc" },
};

export const HIGHLIGHT_COLOR_ORDER: HighlightColor[] = ["yellow", "green", "blue", "pink", "purple"];

export const SELECTED_BG = "#63462a";
