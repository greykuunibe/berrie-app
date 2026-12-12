export type NoteBlockType =
  | "text"
  | "title"
  | "subtitle"
  | "h1"
  | "h2"
  | "h3"
  | "h4"
  | "h5"
  | "caption"
  | "todo"
  | "bullet"
  | "numbered"
  | "toggle"
  | "quote"
  | "callout"
  | "code"
  | "bible_verse"
  | "divider"
  | "table"
  | "file"
  | "page";

export type NoteBackdrop = "white" | "cream" | "sky" | "sage" | "rose";
export type NoteFont = "sans" | "serif" | "mono";
export type NoteWidth = "standard" | "wide";
export type BlockAlign = "left" | "center" | "right" | "justify";
export type BlockTint =
  | "none"
  | "brand"
  | "purple"
  | "yellow"
  | "green"
  | "teal"
  | "red";

export interface NoteFolder {
  id: string;
  name: string;
  color: string;
  created_at: string;
}

export interface NoteMeta {
  folderId: string | null;
  isStarred: boolean;
  isDailyNote?: boolean;
  dailyDate?: string;
  parentNoteId?: string | null;
  backdrop: NoteBackdrop;
  font: NoteFont;
  width: NoteWidth;
  tags: string[];
}

export interface Note {
  id: string;
  user_id: string;
  title: string;
  is_deleted: boolean;
  created_at: string;
  updated_at: string;
}

export interface NoteBlock {
  id: string;
  note_id: string;
  type: NoteBlockType;
  content: Record<string, unknown>;
  position: number;
  created_at: string;
  updated_at: string;
}

export interface NoteFile {
  id: number;
  name: string;
  type: string;
  size: number;
  path: string;
  created_at: string;
}

export const DEFAULT_NOTE_META: NoteMeta = {
  folderId: null,
  isStarred: false,
  isDailyNote: false,
  dailyDate: undefined,
  parentNoteId: null,
  backdrop: "white",
  font: "sans",
  width: "standard",
  tags: [],
};
