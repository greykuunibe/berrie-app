import type { ReactNode } from "react";
import { Icon } from "@components/primitives/Icons";
import { Favorite } from "@Icons";
import { getBibleBookCoverColor } from "@/lib/bible-book-cover-colors";
import { ContextMenu } from "./ContextMenu";

const FEATURE_SIZE = {
  lg: { w: 328, h: 420, r1: 24, r2: 20, r3: 16, pad: 4 },
  md: { w: 250, h: 316, r1: 20, r2: 16, r3: 12, pad: 4 },
  sm: { w: 110, h: 140, r1: 10, r2: 8, r3: 6, pad: 2 },
  xs: { w: 64, h: 82, r1: 6, r2: 5, r3: 3, pad: 1 },
  xxs: { w: 48, h: 62, r1: 5, r2: 4, r3: 3, pad: 1 },
} as const;

type FeatureCoverSize = keyof typeof FEATURE_SIZE;

const COVER_TEXT = {
  lg: { title: 36, label: 12 },
  md: { title: 30, label: 8 },
  sm: { title: 20, label: 4 },
  xs: { title: 14, label: 4 },
  xxs: { title: 11, label: 3 },
} as const;

const NOTE = {
  lg: { cardH: 220, titleFs: 20, subFs: 12, titlePad: 18, previewFs: 13, previewLine: 19, previewLines: 7, previewGap: 12 },
  md: { cardH: 170, titleFs: 16, subFs: 8, titlePad: 14, previewFs: 13, previewLine: 19, previewLines: 7, previewGap: 12 },
  sm: { cardH: 80, titleFs: 8, subFs: 4, titlePad: 6, previewFs: 6, previewLine: 8, previewLines: 5, previewGap: 6 },
  xs: { cardH: 47, titleFs: 6, subFs: 4, titlePad: 4, previewFs: 5, previewLine: 6, previewLines: 5, previewGap: 4 },
  xxs: { cardH: 36, titleFs: 5, subFs: 3, titlePad: 3, previewFs: 4, previewLine: 5, previewLines: 4, previewGap: 3 },
} as const;

const FEATURE_SHADOW = "0px 2px 6px rgba(0,0,0,0.04)";

const TITLE_MAX_LEN: Record<FeatureCoverSize, number> = {
  lg: 10,
  md: 7,
  sm: 4,
  xs: 2,
  xxs: 2,
};

const FAVORITE_SIZE = {
  lg: { badge: 24, icon: 13 },
  md: { badge: 20, icon: 11 },
  sm: { badge: 16, icon: 9 },
  xs: { badge: 12, icon: 7 },
  xxs: { badge: 10, icon: 6 },
} as const;

const COVER_VIEW_BOX = "0 0 224 272";

// Split by visible edge so each part of the cover outline is easy to adjust.
const COVER_PATH = [
  // Top edge and rounded top-right corner.
  "M14 1 H191 Q203 1 203 13",
  // Inward curl on the right edge.
  "V59 C203 70 200 77 193 86 L184 98 C179 104 177 110 177 118",
  "V153 C177 163 180 169 187 176 L197 187 C202 193 203 199 203 209",
  // Bottom edge and rounded left corners.
  "V259 Q203 271 191 271 H14",
  "C6.82 271 1 265.18 1 258 V14 C1 6.82 6.82 1 14 1 Z",
].join(" ");

interface BibleCoverArtworkProps {
  preview?: string;
  surfaceColor: string;
  accentColor: string;
}

function BibleCoverArtwork({
  preview,
  surfaceColor,
  accentColor,
}: BibleCoverArtworkProps) {
  return (
    <>
      {/* Paper layers sit behind the cover and peek out on the right. */}
      <div
        aria-hidden="true"
        className="absolute top-[2.5%] bottom-[2.5%] left-[5%] right-[4%] rounded-l-[22px] rounded-r-lg border border-border-gray-1 bg-surface-1 shadow-[0_5px_12px_rgba(0,0,0,0.10)] transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:translate-x-[1%]"
      />
      <div
        aria-hidden="true"
        className="absolute top-[1.5%] bottom-[1.5%] left-[2.5%] right-[6%] rounded-l-[22px] rounded-r-lg border border-border-gray-1 bg-surface-1 shadow-[0_3px_8px_rgba(0,0,0,0.07)] transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:translate-x-[2%]"
      />

      {/* Tab and page text show through the curled edge. */}
      <div
        aria-hidden="true"
        className="absolute right-[3%] top-[59%] h-[31%] w-[3%] rounded-r-full"
        style={{ backgroundColor: accentColor }}
      />
      {preview ? (
        <div
          aria-hidden="true"
          className="absolute right-[10%] top-[43%] h-[24%] w-[8%] overflow-hidden text-[4px] leading-tight text-text-muted"
        >
          {preview}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute right-[10%] top-[43%] flex h-[24%] w-[8%] animate-pulse flex-col justify-evenly overflow-hidden motion-reduce:animate-none"
        >
          {[100, 78, 92, 66, 96, 72, 86, 60].map((width) => (
            <span
              key={width}
              className="h-px shrink-0 rounded-full bg-border-gray-1"
              style={{ width: `${width}%` }}
            />
          ))}
        </div>
      )}

      <svg
        aria-hidden="true"
        viewBox={COVER_VIEW_BOX}
        preserveAspectRatio="none"
        className="absolute inset-0 h-full w-full overflow-visible"
      >
        <path
          d={COVER_PATH}
          fill={surfaceColor}
          stroke="var(--color-border-gray-1)"
          strokeWidth="1"
        />
      </svg>
    </>
  );
}

export interface FeatureCoverProps {
  type?: "bible" | "note";
  title: string;
  /** Shown instead of long Bible book titles at smaller sizes. */
  abbreviation?: string;
  /** Canonical Bible order, used to assign a stable cover color. */
  bookOrder?: number;
  /** Existing note metadata label, such as "Updated 2 days ago". */
  subtitle?: string;
  /** Text preview on the Bible page beneath the cover, or on the note page. */
  preview?: string;
  /** Label above the title on Bible covers. */
  label?: string;
  /** Shared fixed size for both types. Defaults to lg. */
  size?: FeatureCoverSize;
  /** Custom cover surface color. */
  surfaceColor?: string;
  /** Accent tab color for Bible covers. */
  accentColor?: string;
  className?: string;
  isFavorite?: boolean;
  contextMenu?: (close: () => void) => ReactNode;
  onClick?: () => void;
}

export function FeatureCover({
  type = "bible",
  title,
  abbreviation,
  bookOrder,
  subtitle,
  preview,
  label,
  size = "lg",
  surfaceColor,
  accentColor = "#A6E92D",
  className,
  isFavorite = false,
  contextMenu,
  onClick,
}: FeatureCoverProps) {
  const coverSize = size ?? "lg";
  const dimensions = FEATURE_SIZE[coverSize];
  const coverStyle: React.CSSProperties = {
    width: dimensions.w,
    height: dimensions.h,
  };
  const innerBorderWidth = ["sm", "xs", "xxs"].includes(coverSize) ? 0.5 : 1;

  if (type === "bible") {
    const textSize = COVER_TEXT[coverSize];
    const favoriteSize = FAVORITE_SIZE[coverSize];
    const Tag = onClick ? "button" : "div";
    const displayTitle =
      abbreviation && title.length > TITLE_MAX_LEN[coverSize] ? abbreviation : title;
    const coverLabel = label ?? subtitle ?? (title ? "Bible" : undefined);
    const bookCoverColor =
      surfaceColor ?? (bookOrder ? getBibleBookCoverColor(bookOrder) : "#C5D0D3");
    const cardClassName = [
      "group relative block shrink-0 overflow-visible text-left",
      onClick && "cursor-pointer",
      className,
    ]
      .filter(Boolean)
      .join(" ");

    const cover = (
      <Tag
        type={onClick ? "button" : undefined}
        onClick={onClick}
        className={cardClassName}
        style={coverStyle}
        aria-label={onClick ? `${coverLabel}: ${displayTitle}` : undefined}
      >
        <BibleCoverArtwork
          preview={preview}
          surfaceColor={bookCoverColor}
          accentColor={accentColor}
        />

        {isFavorite && (
          <span
            aria-label="Favorited"
            className="absolute top-[8%] right-[25%] z-10 flex items-center justify-center rounded-full border border-border-gray-1 bg-surface-1/90 element-box-shadow"
            style={{ width: favoriteSize.badge, height: favoriteSize.badge }}
          >
            <Icon icon={Favorite} size={favoriteSize.icon} color="brand" />
          </span>
        )}

        <div className="absolute bottom-[7%] left-[8%] right-[25%] flex flex-col gap-0.5">
          {coverLabel && (
            <span
              className="truncate font-normal text-text-muted"
              style={{ fontSize: textSize.label, lineHeight: `${textSize.label + 4}px` }}
            >
              {coverLabel}
            </span>
          )}
          <span
            className="line-clamp-3 text-text-primary"
            style={{
              fontFamily: "var(--font-alter-bridge)",
              fontSize: textSize.title,
              fontWeight: 400,
              lineHeight: `${textSize.title + 5}px`,
            }}
          >
            {displayTitle}
          </span>
        </div>
      </Tag>
    );

    return contextMenu ? <ContextMenu menu={contextMenu}>{cover}</ContextMenu> : cover;
  }

  const n = { ...dimensions, ...NOTE[coverSize] };
  const noteClassName = [
    onClick && "transition-transform duration-300 ease-out motion-reduce:transition-none hover:-translate-y-0.5",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  const cover = (
    <div
      onClick={onClick}
      style={{
        ...coverStyle,
        position: "relative",
        display: "flex",
        alignItems: "flex-end",
        borderRadius: n.r1,
        cursor: onClick ? "pointer" : "default",
        flexShrink: 0,
      }}
      className={noteClassName || undefined}
    >
      {/* Backing card — peeks out at the bottom */}
      <div
        style={{
          width: n.w,
          height: n.cardH,
          flexShrink: 0,
          background: "var(--color-surface-1)",
          border: "1px solid var(--color-border-gray-1)",
          boxShadow: FEATURE_SHADOW,
          borderRadius: n.r1,
          position: "relative",
        }}
      />

      {/* Floating page — positioned above the backing card */}
      <div
        style={{
          position: "absolute",
          left: n.pad,
          right: n.pad,
          top: 3,
          bottom: n.pad + 1,
          background: "var(--color-surface-1)",
          border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
          boxShadow: FEATURE_SHADOW,
          borderRadius: n.r2,
        }}
      >
        {/* Page surface */}
        <div
          style={{
            position: "absolute",
            inset: n.pad,
            background: surfaceColor ?? "var(--color-surface-1)",
            border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
            boxShadow: FEATURE_SHADOW,
            borderRadius: n.r3,
            overflow: "hidden",
          }}
        >
          {isFavorite && (
            <span
              aria-label="Favorited"
              className="absolute bottom-3 right-3 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-surface-1/90 border border-border-gray-1 element-box-shadow"
            >
              <Icon icon={Favorite} size={13} color="brand" />
            </span>
          )}
          {/* Title area at the top of the page */}
          <div style={{ padding: `${n.titlePad}px ${n.titlePad}px 0` }}>
            <div style={{ borderBottom: "1px solid var(--color-border-gray-1)", paddingBottom: 8 }}>
              <p
                style={{
                  fontFamily: "var(--font-inter)",
                  fontWeight: 500,
                  fontSize: n.titleFs,
                  lineHeight: `${n.titleFs + 6}px`,
                  color: "var(--color-text-primary)",
                  margin: 0,
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {title}
              </p>
              {(subtitle || label) && (
                <p
                  style={{
                    fontFamily: "var(--font-inter)",
                    fontWeight: 400,
                    fontSize: n.subFs,
                    lineHeight: `${n.subFs + 4}px`,
                    color: "var(--color-text-muted)",
                    margin: 0,
                  }}
                >
                  {subtitle ?? label}
                </p>
              )}
            </div>
          </div>
          {preview && (
            <div style={{ padding: `0 ${n.titlePad}px` }}>
              <p
                style={{
                  margin: `${n.previewGap}px 0 0`,
                  fontFamily: "var(--font-inter)",
                  fontSize: n.previewFs,
                  lineHeight: `${n.previewLine}px`,
                  color: "var(--color-text-muted)",
                  display: "-webkit-box",
                  WebkitBoxOrient: "vertical",
                  WebkitLineClamp: n.previewLines,
                  overflow: "hidden",
                  overflowWrap: "anywhere",
                }}
              >
                {preview}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return contextMenu ? <ContextMenu menu={contextMenu}>{cover}</ContextMenu> : cover;
}
