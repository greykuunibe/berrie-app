import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Pause, Play } from "lucide-react";
import { Icon } from "@components/primitives/Icons";
import { Menu } from "@components/primitives/Menu";
import { MenuItem } from "@components/primitives/MenuItem";
import { Check, Download, Remove, More, Cloud, Info, Delete } from "@Icons";

const RING_RADIUS = 11.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;

export type ResourceDownloadStatus = "idle" | "downloading" | "paused";

export interface ResourceCardProps {
  abbr: string;
  title: string;
  subtitle?: string;
  variant?: "default" | "elevated";
  isSelected?: boolean;
  isLocal?: boolean;
  downloadStatus?: ResourceDownloadStatus;
  /** 0–100 download progress percentage */
  downloadProgress?: number;
  onSelect?: () => void;
  onDownload?: () => void;
  onPause?: () => void;
  onResume?: () => void;
  onRemove?: () => void;
  onMoreInfo?: () => void;
  onDelete?: () => void;
}

export function ResourceCard({
  abbr,
  title,
  subtitle,
  variant = "default",
  isSelected = false,
  isLocal = false,
  downloadStatus = "idle",
  downloadProgress = 0,
  onSelect,
  onDownload,
  onPause,
  onResume,
  onRemove,
  onMoreInfo,
  onDelete,
}: ResourceCardProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuPos, setMenuPos] = useState({ top: 0, left: 0 });
  const moreRef = useRef<HTMLButtonElement>(null);

  function handleMore(e: React.MouseEvent) {
    e.stopPropagation();
    if (!moreRef.current) return;
    const r = moreRef.current.getBoundingClientRect();
    setMenuPos({ top: r.bottom + 4, left: Math.max(8, r.right - 200) });
    setMenuOpen(v => !v);
  }

  const cardClass = [
    "flex flex-row items-center gap-2 rounded-lg w-full py-1 pl-1 pr-2",
    variant === "elevated"
      ? "bg-surface-1 border border-border-gray-1 element-box-shadow"
      : "bg-surface-1 hover:bg-surface-2 transition-colors",
  ].join(" ");

  const clampedProgress = Math.max(0, Math.min(100, downloadProgress));
  const progressOffset = RING_CIRCUMFERENCE * (1 - clampedProgress / 100);

  return (
    <>
      <div className={`${cardClass} cursor-pointer`} onClick={onSelect}>
        {/* Abbreviation badge */}
        <div className={`flex flex-col justify-center items-center w-10.5 h-10.5 shrink-0 overflow-hidden border element-box-shadow rounded-md ${isSelected ? "brand-gradient border-border-brand" : "bg-surface-0 border-border-gray-1"}`}>
          <span className={`text-xs leading-4 font-medium w-full text-center truncate px-0.5 ${isSelected ? "text-text-inverted" : "text-text-muted"}`}>
            {abbr}
          </span>
        </div>

        {/* Description */}
        <div className="flex flex-col justify-center items-start flex-1 min-w-0">
          <span className="text-sm leading-4.5 text-text-primary truncate w-full">{title}</span>
          {subtitle && (
            <span className="text-xs leading-4 text-text-muted truncate w-full">{subtitle}</span>
          )}
        </div>

        {/* Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {isSelected && (
            <span aria-label="Selected" className="flex items-center justify-center w-6 h-6">
              <Icon icon={Check} size={16} color="brand" />
            </span>
          )}

          {downloadStatus === "downloading" ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onPause?.();
              }}
              aria-label={`Pause download (${clampedProgress}%)`}
              title="Pause download"
              className="relative flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              {/* Static track + cumulative progress arc */}
              <svg
                viewBox="0 0 28 28"
                className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="14"
                  cy="14"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--color-border-gray-1)"
                  strokeWidth="2"
                />
                {clampedProgress > 0 && (
                  <circle
                    cx="14"
                    cy="14"
                    r={RING_RADIUS}
                    fill="none"
                    stroke="#3b8af7"
                    strokeOpacity="0.35"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={RING_CIRCUMFERENCE}
                    strokeDashoffset={progressOffset}
                    className="transition-[stroke-dashoffset] duration-200"
                  />
                )}
              </svg>
              {/* Continuously orbiting blue ring segment */}
              <svg
                viewBox="0 0 28 28"
                className="absolute inset-0 w-full h-full animate-spin pointer-events-none"
                style={{ animationDuration: "1.1s" }}
                aria-hidden="true"
              >
                <circle
                  cx="14"
                  cy="14"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#3b8af7"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={`${RING_CIRCUMFERENCE * 0.3} ${RING_CIRCUMFERENCE * 0.7}`}
                />
              </svg>
              <Pause size={11} className="relative z-10 text-[#3b8af7] fill-[#3b8af7]" />
            </button>
          ) : downloadStatus === "paused" ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onResume?.();
              }}
              aria-label={`Resume download (${clampedProgress}%)`}
              title="Resume download"
              className="relative flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            >
              <svg
                viewBox="0 0 28 28"
                className="absolute inset-0 w-full h-full -rotate-90 pointer-events-none"
                aria-hidden="true"
              >
                <circle
                  cx="14"
                  cy="14"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="var(--color-border-gray-1)"
                  strokeWidth="2"
                />
                <circle
                  cx="14"
                  cy="14"
                  r={RING_RADIUS}
                  fill="none"
                  stroke="#3b8af7"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeDasharray={RING_CIRCUMFERENCE}
                  strokeDashoffset={progressOffset}
                />
              </svg>
              <Play size={11} className="relative z-10 text-[#3b8af7] fill-[#3b8af7] translate-x-[0.5px]" />
            </button>
          ) : isLocal ? (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onRemove?.(); }}
              className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
              aria-label="Remove offline download"
              title="Remove offline download"
            >
              <Icon icon={Remove} size={16} color="muted" />
            </button>
          ) : (
            <button
              type="button"
              onClick={(e) => { e.stopPropagation(); onDownload?.(); }}
              className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
              aria-label="Download for offline use"
              title="Download for offline use"
            >
              <Icon icon={Download} size={16} color="muted" />
            </button>
          )}

          <button
            ref={moreRef}
            type="button"
            onClick={handleMore}
            className="flex items-center justify-center w-7 h-7 rounded-full hover:bg-surface-2 transition-colors cursor-pointer shrink-0"
            aria-label="More options"
          >
            <Icon icon={More} size={16} color="muted" />
          </button>
        </div>
      </div>

      {/* More menu — portal, positioned below the More button */}
      {menuOpen && createPortal(
        <>
          <div className="fixed inset-0 z-1100" onClick={() => setMenuOpen(false)} />
          <div className="fixed z-1101" style={{ top: menuPos.top, left: menuPos.left }}>
            <Menu>
              <MenuItem
                icon={Cloud}
                label="Revert to cloud"
                onClick={() => { onRemove?.(); setMenuOpen(false); }}
              />
              <MenuItem
                icon={Info}
                label="More info"
                onClick={() => { onMoreInfo?.(); setMenuOpen(false); }}
              />
              <MenuItem
                icon={Delete}
                label="Delete version"
                danger
                onClick={() => { onDelete?.(); setMenuOpen(false); }}
              />
            </Menu>
          </div>
        </>,
        document.body,
      )}
    </>
  );
}
