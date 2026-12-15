import type { ReactNode } from "react";

interface TopBarProps {
  left?: ReactNode;
  center?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function TopBar({ left, center, right, className }: TopBarProps) {
  return (
    <div className={`relative flex items-center justify-between gap-4 px-4 py-2 ${className ?? ""}`}>
      <div className="flex items-center gap-2 shrink-0">
        {left}
      </div>
      {center && (
        <div className="absolute inset-x-0 flex items-center justify-center pointer-events-none">
          <div className="pointer-events-auto">
            {center}
          </div>
        </div>
      )}
      <div className="flex items-center shrink-0 ml-auto">
        {right}
      </div>
    </div>
  );
}
