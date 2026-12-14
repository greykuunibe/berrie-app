// ── Token maps (from Figma) ───────────────────────────────────────────────────

const FEATURE_SIZE = {
  lg: { w: 328, h: 420, r1: 24, r2: 20, r3: 16, pad: 4 },
  md: { w: 250, h: 316, r1: 20, r2: 16, r3: 12, pad: 4 },
  sm: { w: 110, h: 140, r1: 10, r2: 8, r3: 6, pad: 2 },
  xs: { w: 64, h: 82, r1: 6, r2: 5, r3: 3, pad: 1 },
} as const;

const BIBLE = {
  lg: { fs: 52, titleBottom: 60 },
  md: { fs: 40, titleBottom: 48 },
  sm: { fs: 32, titleBottom: 28 },
  xs: { fs: 18, titleBottom: 16 },
} as const;

const NOTE = {
  lg: { cardH: 220, titleFs: 20, subFs: 12, titlePad: 18 },
  md: { cardH: 170, titleFs: 16, subFs: 8, titlePad: 14 },
  sm: { cardH: 80, titleFs: 8, subFs: 4, titlePad: 6 },
} as const;

import { Icon } from "@components/primitives/Icons";
import { Favorite } from "@Icons";

// ── Component ─────────────────────────────────────────────────────────────────

const TITLE_MAX_LEN: Record<string, number> = { sm: 4, md: 7, lg: 10, fluid: 8 };

export interface FeatureCoverProps {
  type?: "bible" | "note";
  title: string;
  /** Shown instead of title when the title is too long for the cover size */
  abbreviation?: string;
  /** Note subtitle — e.g. "Updated 2 days ago" */
  subtitle?: string;
  /** Text snippet shown on note covers in the notes gallery */
  preview?: string;
  /** Fixed shared size. Omit for a fluid bible cover (fills its parent). */
  size?: "lg" | "md" | "sm" | "xs";
  /** Optional custom surface tint for the cover page (e.g. from context menu Color picker) */
  surfaceColor?: string;
  /** Shows a subtle favorite star badge on the cover */
  isFavorite?: boolean;
  onClick?: () => void;
  onContextMenu?: (e: React.MouseEvent) => void;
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
  onClick,
  onContextMenu,
}: FeatureCoverProps) {

  // ── Bible cover ─────────────────────────────────────────────────────────────

  if (type === "bible") {
    const t = size ? FEATURE_SIZE[size] : FEATURE_SIZE.lg;
    const bibleTitle = BIBLE[size ?? "lg"];
    const sizeKey = size ?? "fluid";
    const displayTitle = abbreviation && title.length > TITLE_MAX_LEN[sizeKey] ? abbreviation : title;

    // Sized covers share the note dimensions. Omit size for fluid-width mode.
    const outerStyle: React.CSSProperties =
      size === "lg" ? { width: "100%", maxWidth: t.w, height: t.h } :
      size ? { width: t.w, height: t.h } :
      { width: "100%", aspectRatio: `${t.w} / ${t.h}` };

    const Tag = onClick ? "button" : "div";

    return (
      <Tag
        type={onClick ? "button" : undefined}
        onClick={onClick}
        onContextMenu={onContextMenu}
        className={`relative flex shrink-0 ${onClick ? "transition-transform duration-150 hover:-translate-y-0.5" : ""}`}
        style={{
          ...outerStyle,
          borderRadius: t.r1,
          border: "1px solid var(--color-border-gray-1)",
          padding: t.pad,
          filter: (size === "sm" || size === "xs")
            ? undefined
            : "drop-shadow(0px 2px 6px rgba(0,0,0,0.05)) drop-shadow(0px 1px 2px rgba(0,0,0,0.04))",
          boxShadow: (size === "sm" || size === "xs")
            ? "0px 1px 2px rgba(0,0,0,0.05)"
            : undefined,
          cursor: onClick ? "pointer" : "default",
          background: "var(--color-surface-1)",
        }}
      >
        {/* Inner frame */}
        <div
          className="flex flex-1"
          style={{
            background: "var(--color-surface-1)",
            border: `${(size === "sm" || size === "xs") ? 0.5 : 1}px solid var(--color-border-gray-1)`,
            borderRadius: t.r2,
            padding: t.pad,
            boxShadow: "0px 1px 3px rgba(0,0,0,0.04)",
          }}
        >
          {/* Cover surface */}
          <div
            className="relative flex-1 overflow-hidden"
            style={{
              background: surfaceColor ?? "var(--color-surface-1)",
              border: `${(size === "sm" || size === "xs") ? 0.5 : 1}px solid var(--color-border-gray-1)`,
              borderRadius: t.r3,
              boxShadow: "0px 1px 3px rgba(0,0,0,0.04)",
            }}
          >
            {/* Favorite star indicator */}
            {isFavorite && size !== "xs" && (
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
                fontSize: size ? bibleTitle.fs : undefined,
                fontFamily: "'Alter Bridge', serif",
                fontWeight: 400,
                maxWidth: "90%",
                // Fluid mode: scale with container via viewport unit approximation
                ...(size ? {} : { fontSize: "clamp(20px, 15%, 64px)" }),
              }}
            >
              {displayTitle}
            </span>
          </div>
        </div>
      </Tag>
    );
  }

  // ── Note page cover ─────────────────────────────────────────────────────────

  const noteSize = size === "md" ? "md" : size === "sm" ? "sm" : "lg";
  const n = { ...FEATURE_SIZE[size ?? "lg"], ...NOTE[noteSize] };

  // ExtraSmall: ultra-minimal representation (lines only, no real content)
  if (size === "xs") {
    return (
      <div
        onClick={onClick}
        onContextMenu={onContextMenu}
        style={{
          width: n.w, height: n.h,
          borderRadius: n.r1, padding: n.pad,
          background: "var(--color-surface-1)",
          border: "0.5px solid var(--color-border-gray-1)",
          boxShadow: "0px 1px 3px rgba(0,0,0,0.05)",
          cursor: onClick ? "pointer" : "default",
          position: "relative",
          overflow: "hidden",
        }}
        className={onClick ? "transition-transform duration-150 hover:-translate-y-0.5" : undefined}
      >
        <div style={{ background: surfaceColor ?? "var(--color-surface-1)", border: "0.5px solid var(--color-border-gray-1)", borderRadius: n.r3, width: "100%", height: "100%", position: "relative" }}>
          {/* Simulated text lines */}
          {[12, 20, 28].map((top, i) => (
            <div key={i} style={{ position: "absolute", left: 5, top, height: 1, borderRadius: 150, background: "var(--color-text-primary)", width: i === 1 ? 30 : i === 2 ? 42 : 50 }} />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      onContextMenu={onContextMenu}
      style={{
        width: n.w, height: n.h,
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
          boxShadow: "0px 2px 6px rgba(0,0,0,0.04)",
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
          border: "1px solid var(--color-border-gray-1)",
          boxShadow: "0px 2px 6px rgba(0,0,0,0.04)",
          borderRadius: n.r2,
        }}
      >
        {/* Page surface */}
        <div
          style={{
            position: "absolute", inset: n.pad,
            background: surfaceColor ?? "var(--color-surface-1)",
            border: "1px solid var(--color-border-gray-1)",
            boxShadow: "0px 1px 4px rgba(0,0,0,0.04)",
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
              <p className="mt-3 text-[13px] leading-[19px] text-text-muted line-clamp-7 break-words">
                {preview}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
