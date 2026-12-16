import { useId, type ReactNode } from "react";
import { Icon } from "@components/primitives/Icons";
import { Favorite } from "@Icons";
import { BIBLE_COVER_COLORS } from "@/lib/bible-book-cover-colors";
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
  previewFontSize: string;
}

function BibleCoverArtwork({
  preview,
  previewFontSize,
}: BibleCoverArtworkProps) {
  const gradientId = `bible-cover-${useId().replace(/:/g, "")}`;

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
        style={{ backgroundColor: BIBLE_COVER_COLORS.accent }}
      />
      {preview ? (
        <div
          aria-hidden="true"
          dir="ltr"
          className="absolute left-[12%] right-[12%] top-[8%] bottom-[8%] overflow-hidden whitespace-normal rounded-[5%] text-left leading-tight text-text-muted wrap-break-word"
          style={{ fontSize: previewFontSize }}
        >
          {preview}
        </div>
      ) : (
        <div
          aria-hidden="true"
          className="absolute left-[12%] right-[12%] top-[8%] bottom-[8%] flex animate-pulse flex-col justify-evenly overflow-hidden rounded-[5%] motion-reduce:animate-none"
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
        <defs>
          <linearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={BIBLE_COVER_COLORS.frontStart} />
            <stop offset="100%" stopColor={BIBLE_COVER_COLORS.frontEnd} />
          </linearGradient>
        </defs>
        <path
          d={COVER_PATH}
          fill={`url(#${gradientId})`}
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
  /** Legacy book-order metadata retained for existing Bible cover callers. */
  bookOrder?: number;
  /** Existing note metadata label, such as "Updated 2 days ago". */
  subtitle?: string;
  /** Text preview on the Bible page beneath the cover, or on the note page. */
  preview?: string;
  /** Label above the title on Bible covers. */
  label?: string;
  /** Shared fixed size for both types. Defaults to lg. */
  size?: FeatureCoverSize;
  /** Fills its grid cell and scales the cover artwork proportionally. */
  fluid?: boolean;
  /** Custom page surface color for note covers. */
  surfaceColor?: string;
  className?: string;
  isFavorite?: boolean;
  contextMenu?: (close: () => void) => ReactNode;
  onClick?: () => void;
}

export function FeatureCover({
  type = "bible",
  title,
  abbreviation,
  subtitle,
  preview,
  label,
  size = "lg",
  fluid = false,
  surfaceColor,
  className,
  isFavorite = false,
  contextMenu,
  onClick,
}: FeatureCoverProps) {
  const coverSize = size ?? "lg";
  const dimensions = FEATURE_SIZE[coverSize];
  const fluidLength = (value: number) =>
    `${((value / dimensions.w) * 100).toFixed(3)}cqw`;
  const cssLength = (value: number) =>
    fluid ? fluidLength(value) : `${value}px`;
  const previewFontSize = cssLength((8 * dimensions.w) / FEATURE_SIZE.md.w);
  const coverStyle: React.CSSProperties = {
    width: fluid ? "100%" : dimensions.w,
    maxWidth: fluid ? FEATURE_SIZE.lg.w : undefined,
    height: fluid ? "auto" : dimensions.h,
    aspectRatio: fluid ? `${dimensions.w} / ${dimensions.h}` : undefined,
    containerType: fluid ? "inline-size" : undefined,
  };
  const contextMenuClassName = fluid ? "mx-auto w-full max-w-[328px]" : undefined;
  const innerBorderWidth = ["sm", "xs", "xxs"].includes(coverSize) ? 0.5 : 1;

  if (type === "bible") {
    const textSize = COVER_TEXT[coverSize];
    const favoriteSize = FAVORITE_SIZE[coverSize];
    const Tag = onClick ? "button" : "div";
    const displayTitle =
      abbreviation && title.length > TITLE_MAX_LEN[coverSize] ? abbreviation : title;
    const coverLabel = label ?? subtitle ?? (title ? "Bible" : undefined);
    const cardClassName = [
      "group relative block overflow-visible text-left",
      !fluid && "shrink-0",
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
          previewFontSize={previewFontSize}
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
              style={{
                fontSize: cssLength(textSize.label),
                lineHeight: cssLength(textSize.label + 4),
              }}
            >
              {coverLabel}
            </span>
          )}
          <span
            className="line-clamp-3 text-text-primary"
            style={{
              fontFamily: "var(--font-alter-bridge)",
              fontSize: cssLength(textSize.title),
              fontWeight: 400,
              lineHeight: cssLength(textSize.title + 5),
            }}
          >
            {displayTitle}
          </span>
        </div>
      </Tag>
    );

    return contextMenu ? (
      <ContextMenu menu={contextMenu} className={contextMenuClassName}>
        {cover}
      </ContextMenu>
    ) : cover;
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
        borderRadius: cssLength(n.r1),
        cursor: onClick ? "pointer" : "default",
        flexShrink: fluid ? 1 : 0,
      }}
      className={noteClassName || undefined}
    >
      {/* Backing card — peeks out at the bottom */}
      <div
        style={{
          width: fluid ? "100%" : n.w,
          height: cssLength(n.cardH),
          flexShrink: fluid ? 1 : 0,
          background: "var(--color-surface-1)",
          border: "1px solid var(--color-border-gray-1)",
          boxShadow: FEATURE_SHADOW,
          borderRadius: cssLength(n.r1),
          position: "relative",
        }}
      />

      {/* Floating page — positioned above the backing card */}
      <div
        style={{
          position: "absolute",
          left: cssLength(n.pad),
          right: cssLength(n.pad),
          top: cssLength(3),
          bottom: cssLength(n.pad + 1),
          background: "var(--color-surface-1)",
          border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
          boxShadow: FEATURE_SHADOW,
          borderRadius: cssLength(n.r2),
        }}
      >
        {/* Page surface */}
        <div
          style={{
            position: "absolute",
            inset: cssLength(n.pad),
            background: surfaceColor ?? "var(--color-surface-1)",
            border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
            boxShadow: FEATURE_SHADOW,
            borderRadius: cssLength(n.r3),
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
          <div style={{ padding: `${cssLength(n.titlePad)} ${cssLength(n.titlePad)} 0` }}>
            <div style={{ borderBottom: "1px solid var(--color-border-gray-1)", paddingBottom: 8 }}>
              <p
                style={{
                  fontFamily: "var(--font-inter)",
                  fontWeight: 500,
                  fontSize: cssLength(n.titleFs),
                  lineHeight: cssLength(n.titleFs + 6),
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
                    fontSize: cssLength(n.subFs),
                    lineHeight: cssLength(n.subFs + 4),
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
            <div style={{ padding: `0 ${cssLength(n.titlePad)}` }}>
              <p
                style={{
                  margin: `${cssLength(n.previewGap)} 0 0`,
                  fontFamily: "var(--font-inter)",
                  fontSize: cssLength(n.previewFs),
                  lineHeight: cssLength(n.previewLine),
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

  return contextMenu ? (
    <ContextMenu menu={contextMenu} className={contextMenuClassName}>
      {cover}
    </ContextMenu>
  ) : cover;
}
