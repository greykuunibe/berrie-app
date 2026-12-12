import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "motion/react";
import { Button, ButtonTrigger, NumberButton } from "@components/primitives";
import { ChevronLeft, ChevronRight } from "@Icons";
import { CircleDot } from "lucide-react";

// ── Variant config ────────────────────────────────────────────────────────────

const V = {
  lg: {
    card: "w-full p-3 gap-3 rounded-[22px]",
    popupW: "w-[400px]",
    btnMin: 56,
    title: "text-lg font-medium leading-none text-text-primary mb-2",
  },
  md: {
    card: "w-full p-2 gap-[10px] rounded-xl",
    popupW: "w-[305px]",
    btnMin: 40,
    title: "text-base font-medium leading-none text-text-primary mb-2",
  },
} as const;

const slideVariants = {
  enter: (dir: number) => ({ x: dir >= 0 ? "100%" : "-100%", opacity: 0 }),
  center: { x: 0, opacity: 1 },
  exit: (dir: number) => ({ x: dir >= 0 ? "-100%" : "100%", opacity: 0 }),
};

// ── CVSelector ────────────────────────────────────────────────────────────────

export interface CVSelectorProps {
  title?: string;
  variant?: "lg" | "md";
  plain?: boolean;
  items: number[];
  selected?: number | null;
  onSelect?: (n: number) => void;
  className?: string;
  /** Max items shown per page. Adds a chevron navigator when items exceed this. */
  pageSize?: number;
  /** When true, renders a toggle button; panel is hidden until button is pressed. */
  collapsible?: boolean;
  /** Initial collapsed state when `collapsible` is true. Defaults to false. */
  defaultCollapsed?: boolean;
  /** Which direction the collapsible panel opens. Defaults to "up". */
  direction?: "up" | "down";
  /** Label shown on the trigger button. Defaults to `title`. */
  triggerLabel?: string;
}

export function CVSelector({
  title,
  variant = "lg",
  plain = false,
  items,
  selected = null,
  onSelect,
  className,
  pageSize,
  collapsible = false,
  defaultCollapsed = false,
  direction = "up",
  triggerLabel,
}: CVSelectorProps) {
  const v = V[variant];

  // ── Pagination ───────────────────────────────────────────────────────────────
  const paginated = pageSize != null && items.length > pageSize;
  const totalPages = paginated ? Math.ceil(items.length / pageSize!) : 1;

  const [navState, setNavState] = useState<{
    page: number;
    dir: number;
    prevSelected: number | null;
  }>(() => {
    if (paginated && selected != null) {
      const idx = items.indexOf(selected);
      if (idx >= 0) return { page: Math.floor(idx / pageSize!), dir: 0, prevSelected: selected };
    }
    return { page: 0, dir: 0, prevSelected: selected };
  });

  // Synchronize page when `selected` prop changes (React-recommended render-time adjustment)
  if (selected !== navState.prevSelected) {
    let nextPage = navState.page;
    let nextDir = navState.dir;
    if (paginated && selected != null) {
      const idx = items.indexOf(selected);
      if (idx >= 0) {
        const targetPage = Math.floor(idx / pageSize!);
        if (targetPage !== navState.page) {
          nextDir = targetPage > navState.page ? 1 : -1;
          nextPage = targetPage;
        }
      }
    }
    setNavState({ page: nextPage, dir: nextDir, prevSelected: selected });
  }

  const page = Math.min(navState.page, Math.max(0, totalPages - 1));
  const dir = navState.dir;
  const pageItems = paginated ? items.slice(page * pageSize!, (page + 1) * pageSize!) : items;

  function goNext() {
    if (page < totalPages - 1) setNavState((s) => ({ ...s, page: page + 1, dir: 1 }));
  }
  function goPrev() {
    if (page > 0) setNavState((s) => ({ ...s, page: page - 1, dir: -1 }));
  }

  // ── Collapsible open/pos ─────────────────────────────────────────────────────
  const [open, setOpen] = useState(!defaultCollapsed);
  const [panelPos, setPanelPos] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);

  const cardClass = [
    "flex flex-col items-start",
    v.card,
    !plain && "bg-surface-1 border border-border-gray-1 element-box-shadow",
    plain && "bg-surface-1",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  // ── Grid ─────────────────────────────────────────────────────────────────────
  function renderGrid(visibleItems: number[]) {
    return (
      <div
        className="grid gap-2 w-full"
        style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${v.btnMin}px, 1fr))` }}
      >
        {visibleItems.map((n) => (
          <NumberButton
            key={n}
            value={n}
            size={variant === "lg" ? "lg" : "sm"}
            fluid
            active={selected === n}
            onClick={() => {
              onSelect?.(n);
              if (collapsible) setOpen(false);
            }}
          />
        ))}
      </div>
    );
  }

  // ── Navigator + animated grid ─────────────────────────────────────────────────
  function renderNav() {
    if (!paginated || totalPages <= 1) return null;
    const atStart = page === 0;
    const atEnd = page === totalPages - 1;
    return (
      <div className="flex items-center gap-1 shrink-0">
        <Button variant="ghost" size="sm" icon={ChevronLeft} iconButton iconSize={20} isDisabled={atStart} iconColor={atStart ? "muted" : "primary"} onClick={goPrev} />
        <Button variant="ghost" size="sm" icon={CircleDot} iconButton iconSize={14} isDisabled={atStart} iconColor={atStart ? "muted" : "brand"} onClick={() => setNavState((s) => ({ ...s, page: 0, dir: -1 }))} />
        <Button variant="ghost" size="sm" icon={ChevronRight} iconButton iconSize={20} isDisabled={atEnd} iconColor={atEnd ? "muted" : "primary"} onClick={goNext} />
      </div>
    );
  }

  function renderContent() {
    return (
      <>
        <div className="overflow-hidden w-full">
          <AnimatePresence custom={dir} mode="wait" initial={false}>
            <motion.div
              key={page}
              custom={dir}
              variants={slideVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ type: "spring", stiffness: 380, damping: 32, mass: 0.8 }}
            >
              {renderGrid(pageItems)}
            </motion.div>
          </AnimatePresence>
        </div>
      </>
    );
  }

  // ── Collapsible mode ──────────────────────────────────────────────────────────
  if (collapsible) {
    function handleToggle() {
      if (!open && triggerRef.current) {
        const r = triggerRef.current.getBoundingClientRect();
        setPanelPos({
          top: direction === "down" ? r.bottom + 8 : r.top - 8,
          left: r.left + r.width / 2,
        });
      }
      setOpen((s) => !s);
    }

    return (
      <div ref={triggerRef}>
        <ButtonTrigger variant="secondary" open={open} onClick={handleToggle}>
          {triggerLabel ?? title ?? "Select"}
        </ButtonTrigger>
        {open && createPortal(
          <>
            <div className="fixed inset-0 z-998" onClick={() => setOpen(false)} />
            <div
              className={`fixed z-999 -translate-x-1/2 ${v.popupW}`}
              style={{
                top: direction === "down" ? panelPos.top : undefined,
                bottom: direction === "down" ? undefined : window.innerHeight - panelPos.top,
                left: panelPos.left,
              }}
            >
              <div className={cardClass}>
                {(title || (paginated && totalPages > 1)) && (
                  <div className="flex items-center justify-between w-full">
                    {title ? <span className={v.title}>{title}</span> : <span />}
                    {renderNav()}
                  </div>
                )}
                {renderContent()}
              </div>
            </div>
          </>,
          document.body
        )}
      </div>
    );
  }

  // ── Standard mode ─────────────────────────────────────────────────────────────
  return (
    <div className={cardClass}>
      {(title || (paginated && totalPages > 1)) && (
        <div className="flex items-center justify-between w-full">
          {title ? <span className={v.title}>{title}</span> : <span />}
          {renderNav()}
        </div>
      )}
      {renderContent()}
    </div>
  );
}
