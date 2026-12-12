import { Button } from "@components/primitives";
import { ChevronDown } from "@Icons";

export interface VerseCardProps {
  /** Scripture reference label (e.g. "Genesis 1:1") */
  reference: string;
  /** Translation abbreviation shown in the top-right pill (e.g. "KJV", "BSB") */
  translation?: string;
  /** Scripture verse text */
  text: string;
  /** Called when the underlined reference link is clicked */
  onReferenceClick?: () => void;
  /** Called when the translation pill is clicked */
  onTranslationClick?: () => void;
  className?: string;
}

/**
 * Figma `Verse Card` (300px × min-h 150px).
 * Top row: underlined 12px reference on left + compact 30px translation pill on right.
 * Body: 14px muted verse text.
 */
export function VerseCard({
  reference,
  translation = "KJV",
  text,
  onReferenceClick,
  onTranslationClick,
  className,
}: VerseCardProps) {
  return (
    <div
      className={[
        "flex flex-col justify-between gap-6 w-75 max-w-full min-h-37.5 p-4 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="flex items-center justify-between gap-3 w-full">
        <button
          type="button"
          onClick={onReferenceClick}
          className="text-xs font-medium leading-4 text-text-primary underline underline-offset-2 decoration-text-muted hover:text-text-brand hover:decoration-text-brand transition-colors cursor-pointer text-left truncate"
        >
          {reference}
        </button>

        <Button
          variant="primary"
          size="sm"
          icon={ChevronDown}
          iconPosition="right"
          iconSize={12}
          iconColor="muted"
          onClick={onTranslationClick}
          className="h-7.5! px-2.5! text-xs! shrink-0"
        >
          {translation}
        </Button>
      </div>

      <p className="text-sm leading-5 text-text-muted m-0">
        {text}
      </p>
    </div>
  );
}
