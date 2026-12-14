import type { ReactNode } from "react";
import { ResourceCard, type ResourceDownloadStatus } from "@components/primitives";

export interface BibleVersionItem {
  id: string | number;
  abbr: string;
  title: string;
  subtitle?: string;
  isLocal?: boolean;
  downloadStatus?: ResourceDownloadStatus;
  downloadProgress?: number;
}

export interface BibleVersionMenuProps {
  versions?: BibleVersionItem[];
  selectedId?: string | number | null;
  onSelect?: (id: string | number) => void;
  onDownload?: (id: string | number) => void;
  onPause?: (id: string | number) => void;
  onResume?: (id: string | number) => void;
  onRemove?: (id: string | number) => void;
  onMoreInfo?: (id: string | number) => void;
  onDelete?: (id: string | number) => void;
  footer?: ReactNode;
  className?: string;
}

const DEFAULT_VERSIONS: BibleVersionItem[] = [
  { id: "bsb", abbr: "BSB", title: "Berean Standard Bible", subtitle: "Public Domain", isLocal: true },
  { id: "kjv", abbr: "KJV", title: "King James Version", subtitle: "Public Domain", isLocal: true },
  { id: "web", abbr: "WEB", title: "World English Bible", subtitle: "Public Domain", isLocal: false },
  { id: "asv", abbr: "ASV", title: "American Standard Version", subtitle: "Public Domain", isLocal: false },
];

/**
 * Figma `Bible Version Menu` (350px card listing `ResourceCard` rows with sub-menu support).
 */
export function BibleVersionMenu({
  versions = DEFAULT_VERSIONS,
  selectedId = "bsb",
  onSelect,
  onDownload,
  onPause,
  onResume,
  onRemove,
  onMoreInfo,
  onDelete,
  footer,
  className,
}: BibleVersionMenuProps) {
  return (
    <div
      className={[
        "flex flex-col gap-1 w-87.5 max-w-full p-1.5 rounded-xl",
        "bg-surface-1 border border-border-gray-1 element-box-shadow",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {versions.map((v) => (
        <ResourceCard
          key={v.id}
          abbr={v.abbr}
          title={v.title}
          subtitle={v.subtitle}
          isSelected={v.id === selectedId}
          isLocal={v.isLocal}
          downloadStatus={v.downloadStatus}
          downloadProgress={v.downloadProgress}
          onSelect={() => onSelect?.(v.id)}
          onDownload={() => onDownload?.(v.id)}
          onPause={() => onPause?.(v.id)}
          onResume={() => onResume?.(v.id)}
          onRemove={() => onRemove?.(v.id)}
          onMoreInfo={() => onMoreInfo?.(v.id)}
          onDelete={() => onDelete?.(v.id)}
        />
      ))}
      {footer}
    </div>
  );
}
