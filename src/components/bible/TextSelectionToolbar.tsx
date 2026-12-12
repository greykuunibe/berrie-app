import { useRef, useState } from "react";
import { Button } from "@components/primitives";
import { Icon } from "@components/primitives/Icons";
import { CopyOutline, ShareOutline, AddNoteOutline, Upload } from "@Icons";
import { toast } from "@/lib/toast";
import { HIGHLIGHT_COLORS, HIGHLIGHT_COLOR_ORDER, type HighlightColor } from "./highlight";

const CLEAR_SWATCH = {
  bg: "linear-gradient(135deg, var(--color-surface-1) 45%, var(--color-border-gray-2) 45%, var(--color-border-gray-2) 55%, var(--color-surface-1) 55%)",
  border: "var(--color-border-gray-2)",
};

// ── TextSelectionToolbar ──────────────────────────────────────────────────────

export interface TextSelectionToolbarProps {
  activeColor?: HighlightColor | null;
  selectedText?: string;
  onHighlight: (color: HighlightColor | null) => void;
  onSaveNote: (text: string) => void;
  onClose: () => void;
}

export function TextSelectionToolbar({
  activeColor,
  selectedText,
  onHighlight,
  onSaveNote,
  onClose,
}: TextSelectionToolbarProps) {
  const [noteText, setNoteText] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const getText = () => selectedText ?? window.getSelection()?.toString() ?? "";

  return (
    <div className="relative w-fit">
      <div
        className="flex flex-col gap-2 bg-surface-1 border border-border-gray-1 element-box-shadow rounded-2xl overflow-hidden"
        onMouseDown={(e) => e.preventDefault()}
      >
        {/* ── Actions row ── */}
        <div className="flex items-center justify-between gap-2 px-2 pt-2">
          {[
            {
              icon: AddNoteOutline,
              label: "Save",
              action: () => {
                const text = getText().trim();
                if (text) onSaveNote(text);
                else onClose();
              },
            },
            {
              icon: CopyOutline,
              label: "Copy",
              action: () => {
                const text = getText();
                if (text) {
                  navigator.clipboard
                    .writeText(text)
                    .then(() => toast.success("Copied to clipboard"))
                    .catch(() => toast.error("Failed to copy"));
                }
                onClose();
              },
            },
            { icon: ShareOutline, label: "Share", action: onClose },
          ].map(({ icon, label, action }) => (
            <button
              key={label}
              type="button"
              onClick={action}
              className="flex flex-col items-center gap-1 px-3 py-3 w-full rounded-lg bg-surface-0 hover:bg-surface-2 transition-colors cursor-pointer"
            >
              <Icon icon={icon} size={24} color="muted" />
              <span className="text-xs text-text-muted">{label}</span>
            </button>
          ))}
        </div>

        {/* ── Color row ── */}
        <div className="flex items-center gap-2 px-3 py-2.5">
          <button
            type="button"
            title="Remove highlight"
            onClick={() => onHighlight(null)}
            className="w-7 h-7 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
            style={{
              background: CLEAR_SWATCH.bg,
              border: `1.5px solid ${CLEAR_SWATCH.border}`,
              outline: activeColor === null ? "2px solid var(--color-border-brand)" : undefined,
              outlineOffset: activeColor === null ? 1 : undefined,
            }}
          />
          {HIGHLIGHT_COLOR_ORDER.map((c) => {
            const { swatch, border } = HIGHLIGHT_COLORS[c];
            return (
              <button
                key={c}
                type="button"
                title={c}
                onClick={() => onHighlight(c)}
                className="w-7 h-7 rounded-full cursor-pointer shrink-0 transition-transform hover:scale-110"
                style={{
                  background: swatch,
                  border: `1.5px solid ${border}`,
                  outline: activeColor === c ? "2px solid var(--color-border-brand)" : undefined,
                  outlineOffset: activeColor === c ? 1 : undefined,
                }}
              />
            );
          })}
        </div>

        {/* ── Note input ── */}
        <div className="px-2 pb-2">
          <div className="flex items-end gap-1 w-full rounded-xl bg-surface-1 border border-border-gray-1 pl-3 pr-1 py-1 transition-[border-color] focus-within:border-border-brand">
            <textarea
              ref={textareaRef}
              value={noteText}
              rows={1}
              placeholder="Add a note…"
              className="flex-1 min-w-0 bg-transparent py-1.5 text-sm text-text-primary placeholder:text-text-muted outline-none resize-none overflow-hidden leading-5"
              onMouseDown={(e) => {
                e.preventDefault();
                textareaRef.current?.focus();
              }}
              onChange={(e) => {
                setNoteText(e.target.value);
                e.target.style.height = "auto";
                e.target.style.height = `${e.target.scrollHeight}px`;
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (noteText.trim()) {
                    onSaveNote(noteText.trim());
                    setNoteText("");
                    e.currentTarget.style.height = "auto";
                  }
                }
                if (e.key === "Escape") onClose();
              }}
            />
            <Button
              variant="ghost"
              size="sm"
              icon={Upload}
              iconButton
              iconSize={18}
              iconColor={noteText.trim() ? "brand" : "muted"}
              className="w-8! h-8! shrink-0"
              onClick={() => {
                if (noteText.trim()) {
                  onSaveNote(noteText.trim());
                  setNoteText("");
                  if (textareaRef.current) {
                    textareaRef.current.style.height = "auto";
                  }
                }
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
