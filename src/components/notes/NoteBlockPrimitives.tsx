import type { MouseEvent, ReactNode } from "react";
import {
  FeatureCover,
  Icon,
  Menu,
  MenuItem,
} from "@components/primitives";
import {
  Attachment,
  ChevronRight,
  Download,
  More,
  Upload,
} from "@Icons";
import { SLASH_COMMANDS, type BlockOption } from "./block-options";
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

// ── 5. PageBlock (Figma: Sub-page link block with FeatureCover xs) ───────────

export interface PageBlockProps {
  title: string;
  subtitle?: string;
  /** `inline` renders the compact underlined sub-page link used inside the note editor; `card` renders a full-width card. */
  variant?: "card" | "inline";
  onClick?: (e: MouseEvent<HTMLButtonElement>) => void;
  className?: string;
}

export function PageBlock({
  title,
  subtitle = "Sub-page",
  variant = "card",
  onClick,
  className,
}: PageBlockProps) {
  if (variant === "inline") {
    return (
      <div className={["py-1.5 px-1", className].filter(Boolean).join(" ")}>
        <button
          type="button"
          onClick={onClick}
          className="inline-flex items-center gap-2.5 p-1 pr-2 rounded-[7px] hover:bg-surface-2 transition-colors cursor-pointer"
        >
          <FeatureCover type="note" size="xs" title="" />
          <span className="text-sm font-medium leading-[18px] text-text-primary underline underline-offset-2">
            {title}
          </span>
        </button>
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={[
        "flex items-center justify-between gap-3 w-full p-3 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow hover:bg-surface-2 transition-colors cursor-pointer text-left",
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

// ── 7. FileBlock (Figma: 400×50 File attachment card) ────────────────────────

export interface FileBlockProps {
  fileName?: string;
  fileSize?: string;
  fileType?: string;
  onDownload?: () => void;
  onReplace?: () => void;
  onPickFile?: () => void;
  className?: string;
}

export function FileBlock({
  fileName,
  fileSize = "240 KB",
  fileType = "FILE",
  onDownload,
  onReplace,
  onPickFile,
  className,
}: FileBlockProps) {
  if (!fileName) {
    return (
      <div className={["py-1 px-1", className].filter(Boolean).join(" ")}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onPickFile?.();
          }}
          className="w-[400px] max-w-full h-[50px] bg-surface-0 border border-dashed border-border-gray-2 rounded-lg px-3 flex items-center gap-2.5 text-sm text-text-muted hover:text-text-primary hover:border-border-brand transition-colors cursor-pointer"
        >
          <Icon icon={Attachment} size={16} color="muted" />
          <span>Click to attach a file</span>
        </button>
      </div>
    );
  }

  return (
    <div className={["py-1.5 px-1", className].filter(Boolean).join(" ")}>
      <div className="group/file w-[400px] max-w-full h-[50px] bg-surface-0 border border-border-gray-0 rounded-lg p-1 flex items-center gap-2.5">
        <div className="w-[42px] h-[42px] shrink-0 bg-surface-1 border border-border-gray-1 element-box-shadow rounded flex items-center justify-center">
          <span className="text-[11px] font-medium uppercase tracking-tight text-text-muted">
            {fileType}
          </span>
        </div>

        <div className="flex flex-col justify-center min-w-0 flex-1">
          <span className="text-sm font-normal leading-[18px] text-text-primary truncate">
            {fileName}
          </span>
          <span className="text-xs font-normal leading-4 text-text-muted">
            {fileSize}
          </span>
        </div>

        <div
          className={[
            "flex items-center gap-1 pr-1 transition-opacity",
            onReplace ? "opacity-0 group-hover/file:opacity-100" : "",
          ]
            .filter(Boolean)
            .join(" ")}
        >
          {onDownload && (
            <button
              type="button"
              title="Download file"
              aria-label={`Download ${fileName}`}
              onClick={(e) => {
                e.stopPropagation();
                onDownload();
              }}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <Icon icon={Download} size={15} color="muted" />
            </button>
          )}
          {onReplace && (
            <button
              type="button"
              title="Replace file"
              aria-label={`Replace ${fileName}`}
              onClick={(e) => {
                e.stopPropagation();
                onReplace();
              }}
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <Icon icon={Upload} size={15} color="muted" />
            </button>
          )}
        </div>
      </div>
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
  editable?: boolean;
  onChangeRows?: (rows: string[][]) => void;
  className?: string;
}

export function TableBlock({
  headers,
  rows,
  editable = false,
  onChangeRows,
  className,
}: TableBlockProps) {
  if (editable && onChangeRows) {
    const safeRows: string[][] =
      rows.length > 0
        ? rows
        : [
            ["", "", ""],
            ["", "", ""],
          ];
    const colCount = safeRows[0]?.length ?? 3;

    const updateCell = (rIdx: number, cIdx: number, val: string) => {
      const next = safeRows.map((row, ri) =>
        ri === rIdx ? row.map((cell, ci) => (ci === cIdx ? val : cell)) : row,
      );
      onChangeRows(next);
    };

    const addRow = () => {
      onChangeRows([...safeRows, Array.from({ length: colCount }, () => "")]);
    };

    const addCol = () => {
      onChangeRows(safeRows.map((row) => [...row, ""]));
    };

    return (
      <div
        className={["py-2 px-1 group/table flex flex-col gap-1.5", className]
          .filter(Boolean)
          .join(" ")}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-full overflow-x-auto border border-border-gray-1 rounded-md bg-surface-1">
          <table className="w-full border-collapse">
            <tbody>
              {safeRows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className={rIdx === 0 ? "bg-surface-0/60" : "bg-surface-1"}
                >
                  {row.map((cell, cIdx) => (
                    <td
                      key={cIdx}
                      className="h-[35px] border-b border-r border-border-gray-1 last:border-r-0 p-0"
                    >
                      <input
                        type="text"
                        value={cell}
                        onChange={(e) => updateCell(rIdx, cIdx, e.target.value)}
                        placeholder={rIdx === 0 ? `Column ${cIdx + 1}` : ""}
                        className={`w-full h-full px-2.5 bg-transparent outline-none text-sm text-text-primary placeholder:text-text-muted/40 ${
                          rIdx === 0 ? "font-medium" : "font-normal"
                        }`}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="flex items-center gap-2 opacity-0 group-hover/table:opacity-100 focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={addRow}
            className="text-xs text-text-muted hover:text-text-primary px-2 py-0.5 rounded hover:bg-surface-2 cursor-pointer"
          >
            + Row
          </button>
          <button
            type="button"
            onClick={addCol}
            className="text-xs text-text-muted hover:text-text-primary px-2 py-0.5 rounded hover:bg-surface-2 cursor-pointer"
          >
            + Column
          </button>
        </div>
      </div>
    );
  }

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
  commands?: BlockOption[];
  activeIndex?: number;
  onHoverIndex?: (index: number) => void;
  onSelect?: (type: string, index: number, cmd: BlockOption) => void;
  /** When true, prevents focus loss on mouseDown and triggers selection on mouseDown (for live text editors). */
  selectOnMouseDown?: boolean;
  emptyLabel?: string;
  className?: string;
}

export function SlashMenu({
  commands = SLASH_COMMANDS,
  activeIndex = 0,
  onHoverIndex,
  onSelect,
  selectOnMouseDown = false,
  emptyLabel = "No matching blocks",
  className,
}: SlashMenuProps) {
  return (
    <Menu className={className}>
      {commands.length === 0 ? (
        <div className="px-1 py-1.5 text-xs text-text-muted">{emptyLabel}</div>
      ) : (
        commands.map((cmd, idx) => (
          <MenuItem
            key={`${cmd.type}-${cmd.label}`}
            icon={cmd.icon}
            label={cmd.label}
            variant={idx === activeIndex ? "hovered" : "ghost"}
            rightIcon={More}
            onMouseEnter={onHoverIndex ? () => onHoverIndex(idx) : undefined}
            onMouseDown={
              selectOnMouseDown
                ? (e) => {
                    e.preventDefault();
                    onSelect?.(cmd.type, idx, cmd);
                  }
                : undefined
            }
            onClick={
              selectOnMouseDown ? undefined : () => onSelect?.(cmd.type, idx, cmd)
            }
          />
        ))
      )}
    </Menu>
  );
}
