import type { ReactNode } from "react";
import { ContextMenu } from "./ContextMenu";

// ── Token maps (from Figma) ───────────────────────────────────────────────────

const FEATURE_SIZE = {
  lg: { w: 328, h: 420, r1: 24, r2: 20, r3: 16, pad: 4 },
  md: { w: 250, h: 316, r1: 20, r2: 16, r3: 12, pad: 4 },
  sm: { w: 110, h: 140, r1: 10, r2: 8, r3: 6, pad: 2 },
  xs: { w: 64, h: 82, r1: 6, r2: 5, r3: 3, pad: 1 },
  xxs: { w: 48, h: 62, r1: 5, r2: 4, r3: 3, pad: 1 },
} as const;
type FeatureCoverSize = keyof typeof FEATURE_SIZE;

const BIBLE = {
  lg: { fs: 52, titleBottom: 60 },
  md: { fs: 40, titleBottom: 48 },
  sm: { fs: 32, titleBottom: 28 },
  xs: { fs: 18, titleBottom: 16 },
  xxs: { fs: 14, titleBottom: 11 },
} as const;

const NOTE = {
  lg: { cardH: 220, titleFs: 20, subFs: 12, titlePad: 18, previewFs: 13, previewLine: 19, previewLines: 7, previewGap: 12 },
  md: { cardH: 170, titleFs: 16, subFs: 8, titlePad: 14, previewFs: 13, previewLine: 19, previewLines: 7, previewGap: 12 },
  sm: { cardH: 80, titleFs: 8, subFs: 4, titlePad: 6, previewFs: 6, previewLine: 8, previewLines: 5, previewGap: 6 },
  xs: { cardH: 47, titleFs: 6, subFs: 4, titlePad: 4, previewFs: 5, previewLine: 6, previewLines: 5, previewGap: 4 },
  xxs: { cardH: 36, titleFs: 5, subFs: 3, titlePad: 3, previewFs: 4, previewLine: 5, previewLines: 4, previewGap: 3 },
} as const;

const FEATURE_SHADOW = "0px 2px 6px rgba(0,0,0,0.04)";

import { Icon } from "@components/primitives/Icons";
import { Favorite } from "@Icons";

// ── Component ─────────────────────────────────────────────────────────────────

const TITLE_MAX_LEN: Record<FeatureCoverSize, number> = { xxs: 2, xs: 2, sm: 4, md: 7, lg: 10 };

export interface FeatureCoverProps {
  type?: "bible" | "note";
  title: string;
  /** Shown instead of title when the title is too long for the cover size */
  abbreviation?: string;
  /** Note subtitle — e.g. "Updated 2 days ago" */
  subtitle?: string;
  /** Text snippet shown on note covers in the notes gallery */
  preview?: string;
  /** Shared fixed size. Defaults to lg for both variants. */
  size?: FeatureCoverSize;
  /** Optional custom surface tint for the cover page (e.g. from context menu Color picker) */
  surfaceColor?: string;
  /** Shows a subtle favorite star badge on the cover */
  isFavorite?: boolean;
  /** Renders the variant-specific menu opened by right-clicking this card. */
  contextMenu?: (close: () => void) => ReactNode;
  onClick?: () => void;
}

export function FeatureCover({
  type = "bible",
  title,
  abbreviation,
  subtitle,
  preview,
  size,
  surfaceColor,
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

  // ── Bible cover ─────────────────────────────────────────────────────────────

  if (type === "bible") {
    const t = dimensions;
    const bibleTitle = BIBLE[coverSize];
    const displayTitle = abbreviation && title.length > TITLE_MAX_LEN[coverSize] ? abbreviation : title;

    const Tag = onClick ? "button" : "div";

    const cover = (
      <Tag
        type={onClick ? "button" : undefined}
        onClick={onClick}
        className={`relative flex shrink-0 ${onClick ? "transition-transform duration-150 hover:-translate-y-0.5" : ""}`}
        style={{
          ...coverStyle,
          borderRadius: t.r1,
          border: "1px solid var(--color-border-gray-1)",
          padding: t.pad,
          boxShadow: FEATURE_SHADOW,
          cursor: onClick ? "pointer" : "default",
          background: "var(--color-surface-1)",
        }}
      >
        {/* Inner frame */}
        <div
          className="flex flex-1"
          style={{
            background: "var(--color-surface-1)",
            border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
            borderRadius: t.r2,
            padding: t.pad,
            boxShadow: FEATURE_SHADOW,
          }}
        >
          {/* Cover surface */}
          <div
            className="relative flex-1 overflow-hidden"
            style={{
              background: surfaceColor ?? "var(--color-surface-1)",
              border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
              borderRadius: t.r3,
              boxShadow: FEATURE_SHADOW,
            }}
          >
            {/* Favorite star indicator */}
            {isFavorite && coverSize !== "xs" && coverSize !== "xxs" && (
              <span
                aria-label="Favorited"
                className="absolute top-2.5 right-2.5 z-10 flex items-center justify-center w-6 h-6 rounded-full bg-surface-1/90 border border-border-gray-1 element-box-shadow"
              >
                <Icon icon={Favorite} size={13} color="brand" />
              </span>
            )}
            {/* Book title — Alter Bridge, bottom-center */}
            <span
              className="absolute left-1/2 -translate-x-1/2 text-center select-none overflow-hidden text-ellipsis whitespace-nowrap text-text-primary"
              style={{
                bottom: bibleTitle.titleBottom,
                fontSize: bibleTitle.fs,
                fontFamily: "'Alter Bridge', serif",
                fontWeight: 400,
                maxWidth: "90%",
              }}
            >
              {displayTitle}
            </span>
          </div>
        </div>
      </Tag>
    );
    return contextMenu ? (
      <ContextMenu menu={contextMenu}>{cover}</ContextMenu>
    ) : cover;
  }

  // ── Note page cover ─────────────────────────────────────────────────────────

  const n = { ...dimensions, ...NOTE[coverSize] };

  const cover = (
    <div
      onClick={onClick}
      style={{
        ...coverStyle,
        position: "relative",
        display: "flex", alignItems: "flex-end",
        borderRadius: n.r1,
        cursor: onClick ? "pointer" : "default",
        flexShrink: 0,
      }}
      className={onClick ? "transition-transform duration-150 hover:-translate-y-0.5" : undefined}
    >
      {/* Backing card — peeks out at the bottom */}
      <div
        style={{
          width: n.w, height: n.cardH, flexShrink: 0,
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
          left: n.pad, right: n.pad,
          top: 3, bottom: n.pad + 1,
          background: "var(--color-surface-1)",
          border: `${innerBorderWidth}px solid var(--color-border-gray-1)`,
          boxShadow: FEATURE_SHADOW,
          borderRadius: n.r2,
        }}
      >
        {/* Page surface */}
        <div
          style={{
            position: "absolute", inset: n.pad,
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
              <p style={{
                fontFamily: "var(--font-inter)", fontWeight: 500,
                fontSize: n.titleFs, lineHeight: `${n.titleFs + 6}px`,
                color: "var(--color-text-primary)", margin: 0,
                overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
              }}>
                {title}
              </p>
              {subtitle && (
                <p style={{
                  fontFamily: "var(--font-inter)", fontWeight: 400,
                  fontSize: n.subFs, lineHeight: `${n.subFs + 4}px`,
                  color: "var(--color-text-muted)", margin: 0,
                }}>
                  {subtitle}
                </p>
              )}
            </div>
          </div>
          {preview && (
            <div style={{ padding: `0 ${n.titlePad}px` }}>
              <p style={{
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
              }}>
                {preview}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
  return contextMenu ? (
    <ContextMenu menu={contextMenu}>{cover}</ContextMenu>
  ) : cover;
}
