import type { MenuProps } from "./Menu.type";

export function Menu({ children, size = "default", className }: MenuProps) {
  return (
    <div
      className={[
        "flex flex-col text-base items-start p-2 gap-1",
        size === "sm" ? "w-37.5 min-w-37.5" : "w-50 min-w-50",
        "max-h-75 overflow-y-auto",
        "bg-surface-1 border border-border-gray-1 element-box-shadow rounded-xl",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
    >
      {children}
    </div>
  );
}

export function MenuDivider() {
  return <div className="w-full h-px bg-border-gray-1 my-1 shrink-0" role="separator" />;
}
