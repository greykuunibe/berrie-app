import type { ReactNode } from "react";
import { Icon, Sync } from "@Icons";

interface ComponentShowcaseProps {
  /** Component name shown in the footer. */
  title: string;
  /** Optional short description of variants shown. */
  description?: string;
  /** Anchor id for deep-linking. */
  id?: string;
  /** Interactive demo content. */
  children: ReactNode;
  /** When provided, a reset button is shown in the footer. */
  onReset?: () => void;
  /** Remove content padding so children fill the card edge-to-edge. */
  flush?: boolean;
  /** Surface background of the preview canvas (`surface-1` default, or `surface-0` for elevated white cards). */
  canvasBg?: "surface-1" | "surface-0";
}

export function ComponentShowcase({
  title,
  description,
  id,
  children,
  onReset,
  flush,
  canvasBg = "surface-1",
}: ComponentShowcaseProps) {
  return (
    <section
      id={id}
      className="scroll-mt-20 flex items-center justify-center w-full p-1 rounded-2xl border border-border-gray-1 bg-surface-1"
    >
      <div className="card-shadow w-full overflow-hidden rounded-xl border border-border-gray-1 bg-surface-1">
        <div
          className={[
            canvasBg === "surface-0" ? "bg-surface-0" : "bg-surface-1",
            flush ? "" : "flex flex-col items-center space-y-6 p-6",
          ].join(" ")}
        >
          {children}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-border-gray-1 bg-surface-1 px-4 py-3.5">
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="text-sm font-medium text-text-primary">{title}</span>
            {description && (
              <span className="text-xs text-text-muted">{description}</span>
            )}
          </div>
          {onReset && (
            <button
              type="button"
              onClick={onReset}
              aria-label={`Reset ${title} demo`}
              title="Reset demo"
              className="inline-flex cursor-pointer items-center justify-center rounded-md p-1.5 text-text-muted transition-colors hover:bg-surface-2 hover:text-text-primary shrink-0"
            >
              <Icon icon={Sync} size={14} color="muted" />
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
