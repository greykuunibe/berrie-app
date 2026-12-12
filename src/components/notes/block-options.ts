import {
  Text,
  H1,
  H2,
  H3,
  Bible,
  Note,
  Attachment,
  Divider,
  Table,
  UnorderedList,
  ListOrdered,
} from "@Icons";
import type { NoteBlockType } from "@/types";

export interface BlockOption {
  type: NoteBlockType;
  label: string;
  keywords: string[];
  icon: typeof Text;
  defaultContent: () => Record<string, unknown>;
}

/**
 * Slash-menu block entries matching the compact Figma Slash Menu spec.
 * Zero emojis; icons are sourced from the shared `@Icons` registry.
 */
export const SLASH_COMMANDS: BlockOption[] = [
  {
    type: "text",
    label: "Text",
    keywords: ["paragraph", "text", "body", "p"],
    icon: Text,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h1",
    label: "Heading 1",
    keywords: ["h1", "heading", "title"],
    icon: H1,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h2",
    label: "Heading 2",
    keywords: ["h2", "heading", "subtitle"],
    icon: H2,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "h3",
    label: "Heading 3",
    keywords: ["h3", "heading", "small"],
    icon: H3,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "bible_verse",
    label: "Bible Verse",
    keywords: ["bible", "verse", "scripture", "passage", "reference"],
    icon: Bible,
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
    label: "Page",
    keywords: ["page", "subpage", "nested", "note"],
    icon: Note,
    defaultContent: () => ({
      title: "Untitled Page",
    }),
  },
  {
    type: "file",
    label: "File Attachment",
    keywords: ["file", "attachment", "upload", "pdf", "json"],
    icon: Attachment,
    defaultContent: () => ({
      name: "",
      ext: "",
      size: 0,
    }),
  },
  {
    type: "divider",
    label: "Divider",
    keywords: ["divider", "hr", "line", "separator"],
    icon: Divider,
    defaultContent: () => ({}),
  },
  {
    type: "table",
    label: "Table",
    keywords: ["table", "grid", "columns", "rows"],
    icon: Table,
    defaultContent: () => ({
      rows: [
        ["", "", ""],
        ["", "", ""],
        ["", "", ""],
      ],
    }),
  },
  {
    type: "bullet",
    label: "Bullet List",
    keywords: ["bullet", "list", "ul"],
    icon: UnorderedList,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "numbered",
    label: "Numbered List",
    keywords: ["numbered", "ordered", "ol", "1"],
    icon: ListOrdered,
    defaultContent: () => ({ text: "" }),
  },
  {
    type: "caption",
    label: "Caption",
    keywords: ["caption", "small", "note", "muted"],
    icon: Text,
    defaultContent: () => ({ text: "" }),
  },
];
