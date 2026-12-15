import type { BlockTint, NoteBlock } from "@/types";

export const FOLDER_COLORS = [
  "#1e74dd",
  "#15803d",
  "#b45309",
  "#c82333",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#52525b",
];

/**
 * Calibrated note highlight color swatches matching the Format tab palette
 * while maintaining high-contrast dark ink (#1a1a1a) readability on light paper.
 */
export const NOTE_COLOR_SWATCHES: Array<{
  id: Exclude<BlockTint, "none">;
  label: string;
  swatchBg: string;
  swatchBorder: string;
  textColor: string;
  blockBg: string;
  blockBorder: string;
}> = [
  {
    id: "brand",
    label: "Blue",
    swatchBg: "var(--color-brand)",
    swatchBorder: "var(--color-border-brand)",
    textColor: "var(--color-text-brand)",
    blockBg: "#DBEAFE",
    blockBorder: "#93C5FD",
  },
  {
    id: "purple",
    label: "Purple",
    swatchBg: "#C2C4FF",
    swatchBorder: "#B6B8FC",
    textColor: "#6D28D9",
    blockBg: "#E8E9FF",
    blockBorder: "#B6B8FC",
  },
  {
    id: "yellow",
    label: "Yellow",
    swatchBg: "#FEF999",
    swatchBorder: "#F4EE93",
    textColor: "#854D0E",
    blockBg: "#FEF9C3",
    blockBorder: "#E5CF47",
  },
  {
    id: "green",
    label: "Green",
    swatchBg: "#DEFFC6",
    swatchBorder: "#D1F6B5",
    textColor: "#166534",
    blockBg: "#E6FBD8",
    blockBorder: "#B9E89C",
  },
  {
    id: "teal",
    label: "Teal",
    swatchBg: "#C2FFFE",
    swatchBorder: "#B0FEFD",
    textColor: "#0F766E",
    blockBg: "#D8FFFE",
    blockBorder: "#99F0EE",
  },
  {
    id: "red",
    label: "Rose",
    swatchBg: "#FFC2C3",
    swatchBorder: "#F9B1B2",
    textColor: "var(--color-danger)",
    blockBg: "#FFE1E2",
    blockBorder: "#F5B3B5",
  },
];

export function getBlockTintStyle(tint?: string): { bg: string; border: string } | null {
  if (!tint || tint === "none") return null;
  const match = NOTE_COLOR_SWATCHES.find((s) => s.id === tint);
  if (match) return { bg: match.blockBg, border: match.blockBorder };
  // Backwards-compatibility mapping for any previously persisted tint keys
  if (tint === "blue") return { bg: "#DBEAFE", border: "#93C5FD" };
  if (tint === "amber") return { bg: "#FEF9C3", border: "#E5CF47" };
  if (tint === "rose") return { bg: "#FFE1E2", border: "#F5B3B5" };
  if (tint === "neutral") return { bg: "var(--color-surface-0)", border: "var(--color-border-gray-1)" };
  return null;
}

export function getBlockTextColor(color?: string): string | null {
  if (!color || color === "none") return null;
  const match = NOTE_COLOR_SWATCHES.find((swatch) => swatch.id === color);
  if (match) return match.textColor;
  if (color === "blue") return "var(--color-text-brand)";
  if (color === "amber") return "var(--color-warning)";
  if (color === "rose") return "var(--color-danger)";
  if (color === "neutral") return "var(--color-text-primary)";
  return null;
}

export function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "just now";
  if (min < 60) return `${min}m ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr}h ago`;
  const days = Math.floor(hr / 24);
  if (days === 1) return "1 day ago";
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)}kb`;
  return `${(bytes / (1024 * 1024)).toFixed(1)}mb`;
}

export function formatDailyTitle(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export function todayIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function extractBlockPlainText(block: NoteBlock): string {
  const c = block.content ?? {};
  if (block.type === "bible_verse") {
    const ref = typeof c.reference === "string" ? c.reference : "";
    const txt = typeof c.text === "string" ? c.text : "";
    return `${ref} ${txt}`.trim();
  }
  if (block.type === "table") {
    const rows = Array.isArray(c.rows) ? (c.rows as string[][]) : [];
    return rows.flat().join(" ").trim();
  }
  if (block.type === "toggle") {
    const title = typeof c.text === "string" ? c.text : "";
    const body = typeof c.body === "string" ? c.body : "";
    return `${title} ${body}`.trim();
  }
  if (block.type === "page") {
    const title = typeof c.title === "string" ? c.title : "";
    return title.trim();
  }
  if (block.type === "file") {
    const name = typeof c.name === "string" ? c.name : "";
    return name.trim();
  }
  return typeof c.text === "string" ? c.text.replace(/<[^>]+>/g, "") : "";
}

export function buildNotePreview(blocks: NoteBlock[]): string {
  const text = [...blocks]
    .sort((a, b) => a.position - b.position)
    .map(extractBlockPlainText)
    .map((value) => value.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .join(" ");
  return text.length > 500 ? `${text.slice(0, 500).trimEnd()}…` : text;
}

export function exportNoteToMarkdown(title: string, blocks: NoteBlock[]): string {
  const lines: string[] = [`# ${title || "Untitled"}`, ""];
  let numIndex = 1;

  for (const block of blocks) {
    const c = block.content ?? {};
    const text = typeof c.text === "string" ? c.text : "";
    if (block.type !== "numbered") numIndex = 1;

    switch (block.type) {
      case "title":
      case "h1":
        lines.push(`# ${text}`, "");
        break;
      case "subtitle":
      case "h2":
        lines.push(`## ${text}`, "");
        break;
      case "h3":
      case "h4":
      case "h5":
        lines.push(`### ${text}`, "");
        break;
      case "caption":
        lines.push(`*${text}*`, "");
        break;
      case "todo":
        lines.push(`- [${c.checked ? "x" : " "}] ${text}`);
        break;
      case "bullet":
        lines.push(`- ${text}`);
        break;
      case "numbered":
        lines.push(`${numIndex++}. ${text}`);
        break;
      case "quote":
      case "callout":
        lines.push(`> ${text}`, "");
        break;
      case "toggle": {
        const body = typeof c.body === "string" ? c.body : "";
        lines.push(`<details>`, `<summary>${text}</summary>`, "", body, `</details>`, "");
        break;
      }
      case "code": {
        const lang = typeof c.language === "string" ? c.language : "";
        lines.push(`\`\`\`${lang}`, text, `\`\`\``, "");
        break;
      }
      case "bible_verse": {
        const ref = typeof c.reference === "string" ? c.reference : "";
        const trans = typeof c.translation === "string" ? ` (${c.translation})` : "";
        lines.push(`> "${text}"`, `> — **${ref}${trans}**`, "");
        break;
      }
      case "divider":
        lines.push("---", "");
        break;
      case "table": {
        const rows = Array.isArray(c.rows) ? (c.rows as string[][]) : [];
        if (rows.length > 0) {
          const header = rows[0];
          lines.push(`| ${header.join(" | ")} |`);
          lines.push(`| ${header.map(() => "---").join(" | ")} |`);
          for (const row of rows.slice(1)) {
            lines.push(`| ${row.join(" | ")} |`);
          }
          lines.push("");
        }
        break;
      }
      case "page": {
        const pageTitle = typeof c.title === "string" ? c.title : "Untitled Page";
        lines.push(`**${pageTitle}**`, "");
        break;
      }
      case "file": {
        const fileName = typeof c.name === "string" ? c.name : "Attachment";
        lines.push(`[${fileName}]`, "");
        break;
      }
      default:
        lines.push(text, "");
        break;
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
