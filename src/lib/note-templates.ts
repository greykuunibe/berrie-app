import type { NoteBlock, NoteBlockType, NoteCoverPreset, NoteMeta } from "@/types";

export interface NoteTemplate {
  id: string;
  name: string;
  description: string;
  icon: string;
  cover: NoteCoverPreset | null;
  defaultTitle: string;
  tags: string[];
  blocks: Array<{ type: NoteBlockType; content: Record<string, unknown> }>;
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: "blank",
    name: "Blank Note",
    description: "Clean Craft page ready for your thoughts",
    icon: "📄",
    cover: null,
    defaultTitle: "Untitled",
    tags: [],
    blocks: [{ type: "text", content: { text: "" } }],
  },
  {
    id: "soap-study",
    name: "Bible Study (SOAP)",
    description: "Scripture, Observation, Application, and Prayer",
    icon: "📖",
    cover: "sky",
    defaultTitle: "Bible Study Notes",
    tags: ["study", "soap"],
    blocks: [
      { type: "h2", content: { text: "Scripture" } },
      {
        type: "bible_verse",
        content: {
          bookId: 43,
          bookName: "John",
          chapter: 1,
          verse: 1,
          reference: "John 1:1",
          translation: "KJV",
          text: "In the beginning was the Word, and the Word was with God, and the Word was God.",
        },
      },
      { type: "h2", content: { text: "Observation" } },
      { type: "bullet", content: { text: "What stands out in this passage?" } },
      { type: "bullet", content: { text: "What is the historical and literary context?" } },
      { type: "h2", content: { text: "Application" } },
      { type: "todo", content: { text: "One concrete step to live out today", checked: false } },
      { type: "h2", content: { text: "Prayer" } },
      {
        type: "callout",
        content: {
          text: "Write a short prayer responding to this passage...",
          tint: "blue",
          emoji: "🙏",
        },
      },
    ],
  },
  {
    id: "sermon",
    name: "Sermon Notes",
    description: "Capture passage, outline points, and takeaways",
    icon: "🎙️",
    cover: "sunrise",
    defaultTitle: "Sunday Sermon Notes",
    tags: ["sermon"],
    blocks: [
      {
        type: "callout",
        content: {
          text: "Speaker:  ·  Series:  ·  Date: ",
          tint: "neutral",
          emoji: "✨",
        },
      },
      { type: "h2", content: { text: "Main Passage" } },
      {
        type: "bible_verse",
        content: {
          bookId: 19,
          bookName: "Psalms",
          chapter: 23,
          verse: 1,
          reference: "Psalms 23:1",
          translation: "KJV",
          text: "The LORD is my shepherd; I shall not want.",
        },
      },
      { type: "h2", content: { text: "Key Points" } },
      { type: "numbered", content: { text: "" } },
      { type: "divider", content: {} },
      { type: "h2", content: { text: "Reflection & Action" } },
      { type: "todo", content: { text: "Share a takeaway with a friend or group", checked: false } },
    ],
  },
  {
    id: "devotional",
    name: "Daily Devotional",
    description: "Morning reading, gratitude, and intentions",
    icon: "☀️",
    cover: "meadow",
    defaultTitle: "Daily Devotional",
    tags: ["devotional"],
    blocks: [
      { type: "h2", content: { text: "Today's Reading" } },
      { type: "text", content: { text: "Type /verse to embed today's chapter or key verse." } },
      { type: "h2", content: { text: "Gratitude" } },
      { type: "bullet", content: { text: "" } },
      { type: "h2", content: { text: "Focus & Tasks" } },
      { type: "todo", content: { text: "Spend 15 minutes in quiet reading", checked: false } },
      { type: "todo", content: { text: "Pray for family and friends", checked: false } },
    ],
  },
];

export const COVER_PRESETS: Record<NoteCoverPreset, { label: string; gradient: string }> = {
  sky:      { label: "Sky",      gradient: "linear-gradient(135deg, #dbeafe 0%, #bfdbfe 50%, #e0f2fe 100%)" },
  sunrise:  { label: "Sunrise",  gradient: "linear-gradient(135deg, #fef3c7 0%, #fde68a 50%, #ffedd5 100%)" },
  meadow:   { label: "Meadow",   gradient: "linear-gradient(135deg, #dcfce7 0%, #bbf7d0 50%, #ecfdf5 100%)" },
  lavender: { label: "Lavender", gradient: "linear-gradient(135deg, #ede9fe 0%, #ddd6fe 50%, #f3e8ff 100%)" },
  sand:     { label: "Sand",     gradient: "linear-gradient(135deg, #f5f5f4 0%, #e7e5e4 50%, #fafaf9 100%)" },
  slate:    { label: "Slate",    gradient: "linear-gradient(135deg, #e2e8f0 0%, #cbd5e1 50%, #f1f5f9 100%)" },
};

export const BACKDROP_STYLES: Record<NoteMeta["backdrop"], { label: string; bg: string; swatch: string }> = {
  white: { label: "Paper",    bg: "#ffffff", swatch: "#ffffff" },
  cream: { label: "Cream",    bg: "#fcfaf5", swatch: "#f7f1e3" },
  sky:   { label: "Sky",      bg: "#f7faff", swatch: "#e6f0ff" },
  sage:  { label: "Sage",     bg: "#f6fbf7", swatch: "#e3f5e8" },
  rose:  { label: "Blush",    bg: "#fdf8fa", swatch: "#fce8f0" },
};

export const FOLDER_COLORS = [
  "#1e74dd",
  "#16a34a",
  "#d97706",
  "#dc2626",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#52525b",
];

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
    const subtitle = typeof c.subtitle === "string" ? c.subtitle : "";
    return `${title} ${subtitle}`.trim();
  }
  return typeof c.text === "string" ? c.text.replace(/<[^>]+>/g, "") : "";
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
      case "h2":
        lines.push(`## ${text}`, "");
        break;
      case "h3":
      case "h4":
      case "h5":
        lines.push(`### ${text}`, "");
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
        lines.push(`> ${text}`, "");
        break;
      case "callout":
        lines.push(`> ${typeof c.emoji === "string" ? `${c.emoji} ` : ""}${text}`, "");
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
        const pageTitle = typeof c.title === "string" ? c.title : "Sub-page";
        lines.push(`📄 **${pageTitle}**`, "");
        break;
      }
      default:
        lines.push(text, "");
        break;
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
