import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
} from "react";
import { createPortal } from "react-dom";
import { Menu } from "./Menu";

export interface ContextMenuPosition {
  x: number;
  y: number;
}

export interface ContextMenuPortalProps {
  open: boolean;
  position: ContextMenuPosition;
  onClose: () => void;
  size?: "default" | "sm";
  className?: string;
  children: ReactNode;
}

/**
 * Controlled portal-based context menu using our shared `Menu` component.
 * Automatically clamps to viewport bounds and closes on Escape, outside click, or scroll.
 */
export function ContextMenuPortal({
  open,
  position,
  onClose,
  size = "default",
  className,
  children,
}: ContextMenuPortalProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<{ left: number; top: number }>({
    left: position.x,
    top: position.y,
  });

  // Clamp measured menu inside viewport so it never clips off right/bottom edges
  useLayoutEffect(() => {
    if (!open) return;
    const el = menuRef.current;
    const margin = 8;
    const w = el?.offsetWidth ?? (size === "sm" ? 150 : 200);
    const h = el?.offsetHeight ?? 220;
    const maxLeft = Math.max(margin, window.innerWidth - w - margin);
    const maxTop = Math.max(margin, window.innerHeight - h - margin);
    setCoords({
      left: Math.min(Math.max(margin, position.x), maxLeft),
      top: Math.min(Math.max(margin, position.y), maxTop),
    });
  }, [open, position.x, position.y, size]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    function onScroll(e: Event) {
      // Allow scrolling inside the menu itself without closing it
      if (menuRef.current?.contains(e.target as Node)) return;
      onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <>
      <div
        className="fixed inset-0 z-998"
        onClick={onClose}
        onContextMenu={(e) => {
          e.preventDefault();
          onClose();
        }}
      />
      <div
        ref={menuRef}
        role="menu"
        className="fixed z-999"
        style={{ left: coords.left, top: coords.top }}
        onContextMenu={(e) => e.preventDefault()}
      >
        <Menu size={size} className={className}>
          {children}
        </Menu>
      </div>
    </>,
    document.body,
  );
}

export interface ContextMenuProps {
  /** Element(s) that trigger the context menu on right-click (`onContextMenu`) */
  children: ReactNode;
  /** Render function or node for the `MenuItem` list inside the context menu */
  menu: ReactNode | ((close: () => void) => ReactNode);
  size?: "default" | "sm";
  menuClassName?: string;
  className?: string;
  disabled?: boolean;
}

/**
 * Self-contained right-click `ContextMenu` wrapper.
 * Wraps any card or surface (e.g. `FeatureCover`) and opens a viewport-clamped `Menu` on right-click.
 */
export function ContextMenu({
  children,
  menu,
  size = "default",
  menuClassName,
  className,
  disabled = false,
}: ContextMenuProps) {
  const [state, setState] = useState<{ open: boolean; x: number; y: number }>({
    open: false,
    x: 0,
    y: 0,
  });

  const close = useCallback(() => {
    setState((prev) => (prev.open ? { ...prev, open: false } : prev));
  }, []);

  const handleContextMenu = useCallback(
    (e: ReactMouseEvent<HTMLDivElement>) => {
      if (disabled) return;
      e.preventDefault();
      e.stopPropagation();
      setState({ open: true, x: e.clientX, y: e.clientY });
    },
    [disabled],
  );

  return (
    <div onContextMenu={handleContextMenu} className={className}>
      {children}
      <ContextMenuPortal
        open={state.open}
        position={{ x: state.x, y: state.y }}
        onClose={close}
        size={size}
        className={menuClassName}
      >
        {typeof menu === "function" ? menu(close) : menu}
      </ContextMenuPortal>
    </div>
  );
}
