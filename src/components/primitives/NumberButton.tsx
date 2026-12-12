import type { ButtonHTMLAttributes } from "react";

export interface NumberButtonProps
  extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "value"> {
  /** Number or short label displayed inside the tile. Omit when `empty` is true. */
  value?: number | string;
  /** `sm` = 40×40 (Figma Small), `lg` = 70×70 / fluid square (Figma Large). */
  size?: "sm" | "lg";
  /** Highlights the tile with the brand gradient. */
  active?: boolean;
  /** Renders the muted empty tile variant (used for table dimension pickers / blank slots). */
  empty?: boolean;
  /** When true, fills grid cell via aspect-square instead of fixed pixel dimensions. */
  fluid?: boolean;
}

export function NumberButton({
  value,
  size = "sm",
  active = false,
  empty = false,
  fluid = false,
  className,
  type = "button",
  ...props
}: NumberButtonProps) {
  if (empty) {
    return (
      <button
        type={type}
        className={[
          "flex items-center justify-center p-0.5 rounded-lg border transition-colors cursor-pointer select-none",
          fluid ? "aspect-square w-full" : size === "lg" ? "w-17.5 h-17.5" : "w-10 h-10",
          active
            ? "brand-gradient border-border-brand element-box-shadow"
            : "bg-surface-2 border-border-gray-1 hover:bg-surface-3",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      />
    );
  }

  const isLarge = size === "lg";

  return (
    <button
      type={type}
      className={[
        "flex items-center bg-surface-0 border border-border-gray-1 element-box-shadow cursor-pointer select-none transition-transform active:scale-[0.97]",
        isLarge ? "p-[3px] rounded-[11px]" : "p-0.5 rounded-lg",
        fluid ? "aspect-square w-full" : isLarge ? "w-17.5 h-17.5" : "w-10 h-10",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      {...props}
    >
      <span
        className={[
          "flex flex-1 self-stretch flex-col items-center justify-center transition-colors",
          isLarge ? "rounded-lg" : "rounded-[6px]",
          active
            ? "brand-gradient border border-border-brand element-box-shadow"
            : "bg-surface-1 border border-border-gray-1 element-box-shadow hover:bg-surface-0",
        ].join(" ")}
      >
        <span
          className={[
            "font-medium leading-none",
            isLarge ? "text-2xl" : "text-[18.6px]",
            active ? "text-text-inverted" : "text-text-muted",
          ].join(" ")}
        >
          {value}
        </span>
      </span>
    </button>
  );
}
