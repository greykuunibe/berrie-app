import { useState } from "react";
import { Button, Icon, Menu, MenuItem } from "@components/primitives";
import {
  AddNote,
  Bold,
  Copy,
  Italic,
  Note,
  Share,
  Underline,
  Upload,
} from "@Icons";
import type { HighlightColor } from "./highlight";

const PILL_SWATCHES: Array<{
  color: HighlightColor;
  label: string;
  bg: string;
  border: string;
}> = [
  { color: "green", label: "Green highlight", bg: "#bbf7d0", border: "#4ade80" },
  { color: "yellow", label: "Yellow highlight", bg: "#fef08a", border: "#facc15" },
  { color: "purple", label: "Purple highlight", bg: "#e9d5ff", border: "#c084fc" },
];

const CLEAR_BG =
  "linear-gradient(135deg, var(--color-surface-1) 44%, var(--color-border-gray-2) 44%, var(--color-border-gray-2) 56%, var(--color-surface-1) 56%)";

function ColorSwatches({
  activeColor,
  onSelect,
}: {
  activeColor?: HighlightColor | null;
  onSelect?: (color: HighlightColor | null) => void;
}) {
  return (
    <div className="flex items-center gap-1.5 px-1">
      <button
        type="button"
        title="Clear highlight"
        aria-label="Clear highlight"
        onClick={() => onSelect?.(null)}
        className="w-5.5 h-5.5 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
        style={{
          background: CLEAR_BG,
          border: "1px solid var(--color-border-gray-2)",
          outline: activeColor === null ? "2px solid var(--color-border-brand)" : undefined,
          outlineOffset: activeColor === null ? 1 : undefined,
        }}
      />
      {PILL_SWATCHES.map((s) => (
        <button
          key={s.color}
          type="button"
          title={s.label}
          aria-label={s.label}
          onClick={() => onSelect?.(s.color)}
          className="w-5.5 h-5.5 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
          style={{
            background: s.bg,
            border: `1px solid ${s.border}`,
            outline: activeColor === s.color ? "2px solid var(--color-border-brand)" : undefined,
            outlineOffset: activeColor === s.color ? 1 : undefined,
          }}
        />
      ))}
    </div>
  );
}

// ── NoteSelectToolbar (Figma: TextSelectionToolbar / NoteSelect) ──────────

export interface NoteToolbarSwatch {
  id: string;
  label: string;
  bg: string;
  border: string;
}

export interface NoteSelectToolbarProps {
  activeColor?: HighlightColor | null;
  /** Optional custom swatch palette (e.g. NOTE_COLOR_SWATCHES in Notes editor) */
  swatches?: NoteToolbarSwatch[];
  activeSwatchId?: string | null;
  onSelectSwatch?: (id: string | null) => void;
  bold?: boolean;
  underline?: boolean;
  italic?: boolean;
  onHighlight?: (color: HighlightColor | null) => void;
  onCopy?: () => void;
  onToggleBold?: () => void;
  onToggleUnderline?: () => void;
  onToggleItalic?: () => void;
  onShare?: () => void;
}

export function NoteSelectToolbar({
  activeColor,
  swatches,
  activeSwatchId,
  onSelectSwatch,
  bold,
  underline,
  italic,
  onHighlight,
  onCopy,
  onToggleBold,
  onToggleUnderline,
  onToggleItalic,
  onShare,
}: NoteSelectToolbarProps) {
  return (
    <div className="inline-flex items-center h-10 px-1.5 gap-1 rounded-full bg-surface-1 border border-border-gray-1 element-box-shadow">
      {swatches ? (
        <div className="flex items-center gap-1.5 px-1">
          <button
            type="button"
            title="Clear highlight"
            aria-label="Clear highlight"
            onClick={() => onSelectSwatch?.(null)}
            className="w-5.5 h-5.5 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
            style={{
              background: CLEAR_BG,
              border: "1px solid var(--color-border-gray-2)",
              outline: !activeSwatchId ? "2px solid var(--color-border-brand)" : undefined,
              outlineOffset: !activeSwatchId ? 1 : undefined,
            }}
          />
          {swatches.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.label}
              aria-label={s.label}
              onClick={() => onSelectSwatch?.(s.id)}
              className="w-5.5 h-5.5 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
              style={{
                background: s.bg,
                border: `1px solid ${s.border}`,
                outline: activeSwatchId === s.id ? "2px solid var(--color-border-brand)" : undefined,
                outlineOffset: activeSwatchId === s.id ? 1 : undefined,
              }}
            />
          ))}
        </div>
      ) : (
        <ColorSwatches activeColor={activeColor} onSelect={onHighlight} />
      )}
      <div className="w-px h-5 bg-border-gray-1 mx-0.5" />
      <Button
        variant="ghost"
        size="sm"
        icon={Copy}
        iconButton
        iconSize={15}
        iconColor="muted"
        aria-label="Copy"
        onClick={onCopy}
        className="h-8! w-8!"
      />
      <Button
        variant={bold ? "secondary" : "ghost"}
        size="sm"
        icon={Bold}
        iconButton
        iconSize={15}
        iconColor={bold ? "primary" : "muted"}
        aria-label="Bold"
        onClick={onToggleBold}
        className="h-8! w-8!"
      />
      <Button
        variant={underline ? "secondary" : "ghost"}
        size="sm"
        icon={Underline}
        iconButton
        iconSize={15}
        iconColor={underline ? "primary" : "muted"}
        aria-label="Underline"
        onClick={onToggleUnderline}
        className="h-8! w-8!"
      />
      <Button
        variant={italic ? "secondary" : "ghost"}
        size="sm"
        icon={Italic}
        iconButton
        iconSize={15}
        iconColor={italic ? "primary" : "muted"}
        aria-label="Italic"
        onClick={onToggleItalic}
        className="h-8! w-8!"
      />
      <Button
        variant="secondary"
        size="sm"
        icon={Share}
        iconSize={14}
        iconColor="muted"
        onClick={onShare}
        className="h-8! px-3! text-xs!"
      >
        Share
      </Button>
    </div>
  );
}

// ── SendNoteToolbar (Figma: TextSelectionToolbar / Send Note) ─────────────

export interface SendNoteDestination {
  id: string;
  label: string;
}

export interface SendNoteToolbarProps {
  noteText?: string;
  destinations?: SendNoteDestination[];
  selectedDestinationId?: string;
  showMenu?: boolean;
  onSelectDestination?: (id: string) => void;
  onSend?: (text: string, destinationId?: string) => void;
}

const DEFAULT_DESTINATIONS: SendNoteDestination[] = [
  { id: "genesis-study", label: "Genesis Study" },
  { id: "sermon-notes", label: "Sunday Sermon" },
  { id: "quick-notes", label: "Quick Notes" },
];

export function SendNoteToolbar({
  noteText: initialText = "Notice the parallel between Genesis 1:1 and John 1:1.",
  destinations = DEFAULT_DESTINATIONS,
  selectedDestinationId,
  showMenu = true,
  onSelectDestination,
  onSend,
}: SendNoteToolbarProps) {
  const [text, setText] = useState(initialText);
  const [selectedId, setSelectedId] = useState(
    selectedDestinationId ?? destinations[0]?.id,
  );
  const [menuVisible, setMenuVisible] = useState(showMenu);

  const activeDestId = selectedDestinationId ?? selectedId;

  return (
    <div className="relative inline-flex flex-col items-start gap-2 w-75 max-w-full">
      <div className="flex items-end justify-between w-full min-h-14.25 py-2 pl-3 pr-1.5 gap-2 rounded-xl bg-surface-1 border border-border-gray-1 element-box-shadow">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={2}
          placeholder="Write a note..."
          className="flex-1 min-w-0 bg-transparent text-sm leading-5 text-text-primary placeholder:text-text-muted outline-none resize-none"
        />
        <Button
          variant="brand"
          size="sm"
          icon={Upload}
          iconButton
          iconSize={15}
          aria-label="Send to note"
          onClick={() => {
            onSend?.(text, activeDestId);
            setMenuVisible((v) => !v);
          }}
          className="h-8.5! w-8.5! shrink-0"
        />
      </div>

      {menuVisible && destinations.length > 0 && (
        <Menu className="w-full!">
          {destinations.map((dest) => (
            <MenuItem
              key={dest.id}
              icon={Note}
              label={dest.label}
              selected={dest.id === activeDestId}
              onClick={() => {
                setSelectedId(dest.id);
                onSelectDestination?.(dest.id);
              }}
            />
          ))}
          <div className="flex items-center gap-1.5 px-2 pt-1 text-xs text-text-muted">
            <Icon icon={AddNote} size={13} color="muted" />
            <span>Select a note destination</span>
          </div>
        </Menu>
      )}
    </div>
  );
}
