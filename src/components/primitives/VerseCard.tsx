import type { MouseEventHandler } from "react";
import { Button } from "./Button";
import { ChevronDown } from "@Icons";

export interface VerseCardProps {
  /** Scripture reference label (e.g. "Genesis 1:1") */
  reference: string;
  /** Optional context label shown below the reference */
  location?: string;
  /** Translation abbreviation shown in the top-right pill (e.g. "KJV", "BSB") */
  translation?: string;
  /** Scripture verse text */
  text: string;
  /** Optional text color override for note formatting */
  textColor?: string;
  /** When true, fills parent width (e.g. inside Notes) instead of the fixed 300px card width */
  fullWidth?: boolean;
  /** Called when the underlined reference link is clicked */
  onReferenceClick?: () => void;
  /** Called when the translation pill is clicked */
  onTranslationClick?: MouseEventHandler<HTMLButtonElement>;
  className?: string;
}

/**
 * Global `VerseCard` component (Figma `Verse Card`).
 * Top row: underlined 12px reference on left + compact 30px translation pill on right.
 * Body: 14px muted verse text.
 */
export function VerseCard({
  reference,
  location,
  translation = "KJV",
  text,
  textColor,
  fullWidth = false,
  onReferenceClick,
  onTranslationClick,
  className,
}: VerseCardProps) {
  return (
    <div
      className={[
        "flex flex-col justify-between gap-4 max-w-full p-4 rounded-xl",
        fullWidth ? "w-full min-h-28" : "w-75 min-h-37.5",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between gap-3 w-full">
        <div className="flex min-w-0 flex-col">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReferenceClick?.();
            }}
            className="text-xs font-medium leading-4 text-text-primary underline underline-offset-2 decoration-text-muted hover:text-text-brand hover:decoration-text-brand transition-colors cursor-pointer text-left truncate"
            style={textColor ? { color: textColor } : undefined}
          >
            {reference}
          </button>
          {location && <span className="text-xs leading-4 text-text-muted">{location}</span>}
        </div>

        <Button
          variant="primary"
          size="sm"
          icon={ChevronDown}
          iconPosition="right"
          iconSize={12}
          iconColor="muted"
          onClick={(e) => {
            e.stopPropagation();
            onTranslationClick?.(e);
          }}
          className="h-7.5! px-2.5! text-xs! shrink-0"
        >
          {translation}
        </Button>
      </div>

      {text && (
        <p
          className="text-sm leading-5 text-text-muted m-0"
          style={textColor ? { color: textColor } : undefined}
        >
          {text}
        </p>
      )}
    </div>
  );
}
