export type ThemeChoiceValue = "system" | "light" | "dark";

export interface ThemeChoiceProps {
  value: ThemeChoiceValue;
  label: string;
  selected: boolean;
  onClick: () => void;
}

function ThemeMiniPreview({ dark }: { dark: boolean }) {
  return (
    <div
      className={`flex h-full w-full gap-1.5 p-2 ${
        dark ? "bg-[#242423]" : "bg-[#f2f2f0]"
      }`}
    >
      <div
        className={`flex w-1/3 flex-col gap-1 rounded-md p-1.5 ${
          dark ? "bg-[#30302e]" : "bg-white"
        }`}
      >
        <span
          className={`h-1.5 w-3/4 rounded-full ${
            dark ? "bg-[#777772]" : "bg-[#d5d5d1]"
          }`}
        />
        <span
          className={`h-1 w-full rounded-full ${
            dark ? "bg-[#555552]" : "bg-[#e5e5e1]"
          }`}
        />
        <span
          className={`h-1 w-4/5 rounded-full ${
            dark ? "bg-[#555552]" : "bg-[#e5e5e1]"
          }`}
        />
      </div>
      <div
        className={`flex flex-1 flex-col gap-1 rounded-md p-1.5 ${
          dark ? "bg-[#1b1b1a]" : "bg-white"
        }`}
      >
        <span
          className={`h-1.5 w-1/2 rounded-full ${
            dark ? "bg-[#aaa9a4]" : "bg-[#868681]"
          }`}
        />
        <div
          className={`flex-1 rounded-sm ${
            dark ? "bg-[#30302e]" : "bg-[#f4f4f2]"
          }`}
        />
      </div>
    </div>
  );
}

export function ThemeChoice({
  value,
  label,
  selected,
  onClick,
}: ThemeChoiceProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`${label} theme`}
      onClick={onClick}
      className={`rounded-xl border-2 p-1 text-left transition-colors ${
        selected
          ? "bg-surface-1"
          : "border-transparent hover:bg-surface-1"
      }`}
    >
      <div className="flex h-24 overflow-hidden rounded-lg">
        {value === "system" ? (
          <div className="grid w-full grid-cols-2">
            <ThemeMiniPreview dark={false} />
            <ThemeMiniPreview dark />
          </div>
        ) : (
          <ThemeMiniPreview dark={value === "dark"} />
        )}
      </div>
      <span
        className={`block px-2 py-2 text-center text-sm ${
          selected ? "font-medium text-text-brand" : "text-text-muted"
        }`}
      >
        {label}
      </span>
    </button>
  );
}
