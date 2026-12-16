import type { ReactNode } from "react";

interface ComponentShowcaseProps {
  title: string;
  id?: string;
  children: ReactNode;
  className?: string;
  canvasBg?: "surface-0" | "surface-1";
}

export function ComponentShowcase({
  title,
  id,
  children,
  className,
  canvasBg = "surface-0",
}: ComponentShowcaseProps) {
  return (
    <section
      id={id}
      className={`scroll-mt-20 overflow-hidden rounded-xl border border-border-gray-1 bg-surface-1 ${className ?? ""}`}
    >
      <header className="border-b border-border-gray-1 px-4 py-3">
        <h3 className="text-sm font-medium text-text-primary">{title}</h3>
      </header>
      <div
        className={`min-w-0 p-4 ${canvasBg === "surface-0" ? "bg-surface-0" : "bg-surface-1"}`}
      >
        {children}
      </div>
    </section>
  );
}
