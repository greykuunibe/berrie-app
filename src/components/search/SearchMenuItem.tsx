import { FeatureCover } from "@components/primitives";

interface SearchMenuItemProps {
  type: "bible" | "note";
  title: string;
  abbreviation?: string;
  subtitle?: string;
  preview?: string;
  ariaLabel: string;
  onClick: () => void;
}

export function SearchMenuItem({
  type,
  title,
  abbreviation,
  subtitle,
  preview,
  ariaLabel,
  onClick,
}: SearchMenuItemProps) {
  const location = type === "bible" ? "In Bible" : "In Notes";

  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className="flex min-h-20.5 w-full cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-left transition-colors hover:bg-surface-2"
      onClick={onClick}
    >
      <FeatureCover
        type={type}
        size="xxs"
        title={title}
        abbreviation={abbreviation}
        subtitle={subtitle}
        preview={preview}
      />
      <span className="flex min-w-0 flex-col">
        <span className="truncate text-sm text-text-primary">{title}</span>
        <span className="text-xs text-text-muted">{location}</span>
      </span>
    </button>
  );
}
