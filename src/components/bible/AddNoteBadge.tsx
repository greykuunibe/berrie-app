import { useState } from "react";
import { FeatureCover, Icon } from "@components/primitives";
import { Note } from "@Icons";

export interface AddNoteBadgeProps {
  /** Note title shown on the preview card when opened */
  title?: string;
  /** Note subtitle (e.g. "Updated 2 days ago") */
  subtitle?: string;
  /** Note content shown beneath the title divider */
  preview?: string;
  /** Controlled open state. Omit for uncontrolled toggle behavior. */
  open?: boolean;
  /** Default open state when uncontrolled */
  defaultOpen?: boolean;
  /** Callback when toggled */
  onOpenChange?: (open: boolean) => void;
  /** Callback when the user clicks the preview card to open the full note */
  onOpenNote?: () => void;
  /** Placement of the preview card relative to the 20×20 badge */
  placement?: "top" | "right" | "bottom";
  className?: string;
}

/**
 * Figma `AddNote` (Verse margin note badge & preview card).
 * - Closed (`AddNoteClosed`): 20×20 circular brand-gradient badge with 8px Note icon.
 * - Open (`AddNoteOpen`): badge + floating `FeatureCover[type="note", size="md"]` (250×316) preview.
 */
export function AddNoteBadge({
  title = "Study Note",
  subtitle = "Updated today",
  preview,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  onOpenNote,
  placement = "top",
  className,
}: AddNoteBadgeProps) {
  const [internalOpen, setInternalOpen] = useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const isOpen = isControlled ? controlledOpen : internalOpen;

  function toggle() {
    const next = !isOpen;
    if (!isControlled) setInternalOpen(next);
    onOpenChange?.(next);
  }

  const popoverPosition =
    placement === "right"
      ? "left-[calc(100%+10px)] top-1/2 -translate-y-1/2"
      : placement === "bottom"
        ? "right-0 top-[calc(100%+8px)]"
        : "right-0 bottom-[calc(100%+8px)]";

  return (
    <div className={["relative inline-flex items-center", className].filter(Boolean).join(" ")}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          toggle();
        }}
        aria-expanded={isOpen}
        aria-label={isOpen ? "Hide note preview" : "Show note preview"}
        className="shrink-0 flex items-center justify-center w-5 h-5 p-[3px] brand-gradient border border-border-brand rounded-full element-box-shadow cursor-pointer select-none transition-transform hover:scale-105"
      >
        <Icon icon={Note} size={9} color="white" />
      </button>

      {isOpen && (
        <div
          className={`absolute z-30 ${popoverPosition}`}
          onClick={(e) => e.stopPropagation()}
        >
          <FeatureCover
            type="note"
            size="md"
            title={title}
            subtitle={subtitle}
            preview={preview}
            onClick={onOpenNote ?? toggle}
          />
        </div>
      )}
    </div>
  );
}
