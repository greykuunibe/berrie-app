import {
  Heading1,
  Heading2,
  Heading3,
  Type,
  CheckSquare,
  List,
  ListOrdered,
  ChevronRight,
  Quote,
  Sparkles,
  Code2,
  Minus,
  Table as TableIcon,
  BookOpen,
  FileText,
} from "lucide-react";
import type { NoteBlockType } from "@/types";

export interface BlockOption {
  type: NoteBlockType;
  label: string;
  description: string;
  keywords: string[];
  icon: typeof Type;
  defaultContent: () => Record<string, unknown>;
}

export const SLASH_COMMANDS: BlockOption[] = [
  {
    type: "text",
    label: "Text",
    description: "Plain paragraph block",
    keywords: ["paragraph", "text", "p"],
    icon: Type,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h1",
    label: "Heading 1",
    description: "Large section title",
    keywords: ["h1", "heading", "title"],
    icon: Heading1,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h2",
    label: "Heading 2",
    description: "Medium section heading",
    keywords: ["h2", "heading", "subtitle"],
    icon: Heading2,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h3",
    label: "Heading 3",
    description: "Compact subheading",
    keywords: ["h3", "heading", "small"],
    icon: Heading3,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "todo",
    label: "To-Do",
    description: "Interactive task checkbox",
    keywords: ["todo", "task", "checkbox", "check"],
    icon: CheckSquare,
    defaultContent: () => ({ text: "", checked: false }),
  },
  {
    type: "bullet",
    label: "Bullet List",
    description: "Unordered list item",
    keywords: ["bullet", "list", "ul"],
    icon: List,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "numbered",
    label: "Numbered List",
    description: "Auto-numbered list item",
    keywords: ["numbered", "ordered", "ol", "1"],
    icon: ListOrdered,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "toggle",
    label: "Toggle",
    description: "Collapsible section block",
    keywords: ["toggle", "collapse", "accordion", "details"],
    icon: ChevronRight,
    defaultContent: () => ({ text: "", body: "", open: true }),
  },
  {
    type: "callout",
    label: "Callout Card",
    description: "Highlighted Craft focus block",
    keywords: ["callout", "focus", "highlight", "note", "card"],
    icon: Sparkles,
    defaultContent: () => ({ text: "", tint: "blue", emoji: "💡" }),
  },
  {
    type: "quote",
    label: "Quote",
    description: "Editorial pull quote",
    keywords: ["quote", "blockquote"],
    icon: Quote,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "bible_verse",
    label: "Bible Verse",
    description: "Embed a live Scripture passage",
    keywords: ["bible", "verse", "scripture", "passage"],
    icon: BookOpen,
    defaultContent: () => ({
      bookId: 43,
      bookName: "John",
      chapter: 3,
      verse: 16,
      reference: "John 3:16",
      translation: "KJV",
      text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life.",
    }),
  },
  {
    type: "page",
    label: "Sub-Page Card",
    description: "Craft nested page card inside this doc",
    keywords: ["page", "subpage", "card", "nested"],
    icon: FileText,
    defaultContent: () => ({
      title: "Untitled Sub-Page",
      subtitle: "Click to open nested page",
      icon: "📑",
    }),
  },
  {
    type: "table",
    label: "Table",
    description: "Editable rows & columns grid",
    keywords: ["table", "grid", "columns"],
    icon: TableIcon,
    defaultContent: () => ({
      rows: [
        ["Passage", "Observation", "Application"],
        ["", "", ""],
      ],
    }),
  },
  {
    type: "code",
    label: "Code Block",
    description: "Monospace snippet with copy",
    keywords: ["code", "snippet", "pre"],
    icon: Code2,
    defaultContent: () => ({ text: "", language: "plain" }),
  },
  {
    type: "divider",
    label: "Divider",
    description: "Clean horizontal separator",
    keywords: ["divider", "hr", "line", "separator"],
    icon: Minus,
    defaultContent: () => ({}),
  },
];
