import type { ReactNode } from "react";
import {
  FeatureCover,
  Icon,
  Menu,
  MenuItem,
} from "@components/primitives";
import {
  Attachment,
  Bible,
  ChevronRight,
  Download,
  More,
} from "@Icons";
import { SLASH_COMMANDS } from "./block-options";
import { getBlockTintStyle } from "@/lib/note-templates";
import type { BlockTint } from "@/types";

// ── 1. SidePane (Figma: SidePane shell) ──────────────────────────────────────

export interface SidePaneProps {
  children?: ReactNode;
  className?: string;
  emptyText?: string;
}

export function SidePane({
  children,
  className,
  emptyText = "Select an option or block to inspect.",
}: SidePaneProps) {
  return (
    <aside
      className={[
        "flex flex-col items-start gap-8 w-76.5 max-w-80 min-h-80 px-2 py-4 rounded-xl bg-surface-0 border border-border-gray-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children ?? (
        <div className="flex flex-1 items-center justify-center w-full text-center px-4">
          <span className="text-sm text-text-muted">{emptyText}</span>
        </div>
      )}
    </aside>
  );
}

// ── 2. HeadingBlock (Figma: Title, Subtitle, H1, H2, H3) ─────────────────────

export type HeadingVariant = "title" | "subtitle" | "h1" | "h2" | "h3";

const HEADING_CLASSES: Record<HeadingVariant, string> = {
  title: "text-[28px] font-bold leading-9 tracking-tight text-text-primary",
  subtitle: "text-xl font-semibold leading-7 text-text-muted",
  h1: "text-2xl font-bold leading-8 text-text-primary",
  h2: "text-xl font-semibold leading-7 text-text-primary",
  h3: "text-base font-semibold leading-6 text-text-primary",
};

export interface HeadingBlockProps {
  variant: HeadingVariant;
  children: ReactNode;
  className?: string;
}

export function HeadingBlock({
  variant,
  children,
  className,
}: HeadingBlockProps) {
  const Tag =
    variant === "title" || variant === "h1"
      ? "h1"
      : variant === "subtitle" || variant === "h2"
        ? "h2"
        : "h3";

  return (
    <Tag className={[HEADING_CLASSES[variant], className].filter(Boolean).join(" ")}>
      {children}
    </Tag>
  );
}

// ── 3. BodyTextBlock (Figma: Text, Caption, Highlighted variants) ────────────

export interface BodyTextBlockProps {
  variant?: "text" | "caption";
  highlightTint?: BlockTint;
  children: ReactNode;
  className?: string;
}

export function BodyTextBlock({
  variant = "text",
  highlightTint = "none",
  children,
  className,
}: BodyTextBlockProps) {
  const tint = getBlockTintStyle(highlightTint);

  return (
    <p
      style={
        tint
          ? { backgroundColor: tint.bg, borderColor: tint.border }
          : undefined
      }
      className={[
        variant === "caption"
          ? "text-xs leading-4.5 text-text-muted"
          : "text-sm leading-6 text-text-primary",
        tint && "px-3 py-2 rounded-lg border",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </p>
  );
}

// ── 4. ListItemBlock (Figma: Unordered & Ordered list items) ─────────────────

export interface ListItemBlockProps {
  ordered?: boolean;
  index?: number;
  children: ReactNode;
  className?: string;
}

export function ListItemBlock({
  ordered = false,
  index = 1,
  children,
  className,
}: ListItemBlockProps) {
  return (
    <div
      className={["flex items-baseline gap-2.5 text-sm leading-6 text-text-primary", className]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="shrink-0 w-4 text-right text-text-muted select-none">
        {ordered ? `${index}.` : "\u2022"}
      </span>
      <span className="flex-1 min-w-0">{children}</span>
    </div>
  );
}

// ── 5. BibleVerseBlock (Figma: Embedded Bible Verse Block in Notes) ──────────

export interface BibleVerseBlockProps {
  reference: string;
  translation?: string;
  text: string;
  onOpenPassage?: () => void;
  className?: string;
}

export function BibleVerseBlock({
  reference,
  translation = "BSB",
  text,
  onOpenPassage,
  className,
}: BibleVerseBlockProps) {
  return (
    <div
      className={[
        "flex flex-col gap-2 w-full p-4 rounded-xl bg-surface-0 border border-border-gray-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onOpenPassage}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-text-brand hover:underline cursor-pointer"
        >
          <Icon icon={Bible} size={14} color="brand" />
          <span>{reference}</span>
        </button>
        <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-surface-1 border border-border-gray-1 text-text-muted">
          {translation}
        </span>
      </div>
      <p className="text-sm leading-6 text-text-primary font-serif italic m-0">
        "{text}"
      </p>
    </div>
  );
}

// ── 6. PageBlock (Figma: Sub-page link block with FeatureCover xs) ───────────

export interface PageBlockProps {
  title: string;
  subtitle?: string;
  onClick?: () => void;
  className?: string;
}

export function PageBlock({
  title,
  subtitle = "Sub-page",
  onClick,
  className,
}: PageBlockProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex items-center justify-between gap-3 w-full p-3 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow hover:bg-surface-0 transition-colors cursor-pointer text-left",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center gap-3 min-w-0">
        <FeatureCover type="note" size="xs" title={title} />
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium text-text-primary truncate">
            {title}
          </span>
          <span className="text-xs text-text-muted truncate">{subtitle}</span>
        </div>
      </div>
      <Icon icon={ChevronRight} size={16} color="muted" />
    </button>
  );
}

// ── 7. FileBlock (Figma: File attachment card) ───────────────────────────────

export interface FileBlockProps {
  fileName: string;
  fileSize?: string;
  fileType?: string;
  onDownload?: () => void;
  className?: string;
}

export function FileBlock({
  fileName,
  fileSize = "240 KB",
  fileType = "PDF",
  onDownload,
  className,
}: FileBlockProps) {
  return (
    <div
      className={[
        "flex items-center justify-between gap-3 w-full px-3.5 py-2.5 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center justify-center w-9 h-9 rounded-lg bg-surface-0 border border-border-gray-1 shrink-0">
          <Icon icon={Attachment} size={16} color="muted" />
        </div>
        <div className="flex flex-col min-w-0">
          <span className="text-sm font-medium text-text-primary truncate">
            {fileName}
          </span>
          <span className="text-xs text-text-muted">
            {fileType} · {fileSize}
          </span>
        </div>
      </div>
      <button
        type="button"
        onClick={onDownload}
        aria-label={`Download ${fileName}`}
        className="flex items-center justify-center w-8 h-8 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
      >
        <Icon icon={Download} size={16} color="muted" />
      </button>
    </div>
  );
}

// ── 8. DividerBlock (Figma: Horizontal rule block) ───────────────────────────

export function DividerBlock({ className }: { className?: string }) {
  return (
    <div className={["w-full py-2", className].filter(Boolean).join(" ")}>
      <div className="w-full h-px bg-border-gray-1" role="separator" />
    </div>
  );
}

// ── 9. TableBlock (Figma: Editable / Structured Note Table Block) ────────────

export interface TableBlockProps {
  headers?: string[];
  rows: string[][];
  className?: string;
}

export function TableBlock({ headers, rows, className }: TableBlockProps) {
  return (
    <div
      className={[
        "w-full overflow-x-auto rounded-xl border border-border-gray-1 bg-surface-1",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <table className="w-full border-collapse text-sm">
        {headers && headers.length > 0 && (
          <thead>
            <tr className="bg-surface-0 border-b border-border-gray-1">
              {headers.map((h, i) => (
                <th
                  key={i}
                  className="px-3 py-2 text-left font-medium text-text-primary border-r last:border-r-0 border-border-gray-1"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
        )}
        <tbody>
          {rows.map((row, ri) => (
            <tr
              key={ri}
              className="border-b last:border-b-0 border-border-gray-1"
            >
              {row.map((cell, ci) => (
                <td
                  key={ci}
                  className="px-3 py-2 text-text-muted border-r last:border-r-0 border-border-gray-1"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// ── 10. SlashMenu (Figma: Block insertion slash menu) ────────────────────────

export interface SlashMenuProps {
  activeIndex?: number;
  onSelect?: (type: string, index: number) => void;
  className?: string;
}

export function SlashMenu({
  activeIndex = 0,
  onSelect,
  className,
}: SlashMenuProps) {
  return (
    <Menu className={className}>
      {SLASH_COMMANDS.map((cmd, idx) => (
        <MenuItem
          key={cmd.type}
          icon={cmd.icon}
          label={cmd.label}
          variant={idx === activeIndex ? "hovered" : "ghost"}
          rightIcon={More}
          onClick={() => onSelect?.(cmd.type, idx)}
        />
      ))}
    </Menu>
  );
}
