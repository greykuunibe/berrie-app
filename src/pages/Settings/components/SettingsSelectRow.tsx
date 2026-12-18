import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ButtonTrigger, Menu, MenuItem } from "@components/primitives";
import { SettingsRow } from "./SettingsRow";

export interface SettingsSelectOption {
  value: string;
  label: string;
}

export interface SettingsSelectRowProps {
  title: string;
  description?: string;
  value: string;
  options: SettingsSelectOption[];
  onChange: (value: string) => void;
}

export function SettingsSelectRow({
  title,
  description,
  value,
  options,
  onChange,
}: SettingsSelectRowProps) {
  const [open, setOpen] = useState(false);
  const [menuPosition, setMenuPosition] = useState({ top: 0, left: 0 });
  const triggerRef = useRef<HTMLDivElement>(null);
  const selectedLabel =
    options.find((option) => option.value === value)?.label ?? value;

  function toggleMenu() {
    if (open) {
      setOpen(false);
      return;
    }

    const bounds = triggerRef.current?.getBoundingClientRect();
    if (bounds) {
      const menuWidth = 200;
      const menuHeight = Math.min(300, options.length * 42 + 16);
      const top =
        bounds.bottom + menuHeight + 8 > window.innerHeight &&
        bounds.top > menuHeight
          ? bounds.top - menuHeight - 4
          : bounds.bottom + 4;
      const left = Math.max(
        8,
        Math.min(bounds.right - menuWidth, window.innerWidth - menuWidth - 8),
      );
      setMenuPosition({ top, left });
    }
    setOpen(true);
  }

  return (
    <>
      <SettingsRow
        title={title}
        description={description}
        action={
          <div ref={triggerRef}>
            <ButtonTrigger
              open={open}
              onClick={toggleMenu}
              className="min-w-36 max-w-64"
            >
              {selectedLabel}
            </ButtonTrigger>
          </div>
        }
      />
      {open &&
        createPortal(
          <>
            <div
              className="fixed inset-0 z-1000"
              aria-hidden="true"
              onClick={() => setOpen(false)}
            />
            <div className="fixed z-1001" style={menuPosition}>
              <Menu>
                {options.map((option) => (
                  <MenuItem
                    key={option.value}
                    label={option.label}
                    selected={option.value === value}
                    onClick={() => {
                      onChange(option.value);
                      setOpen(false);
                    }}
                  />
                ))}
              </Menu>
            </div>
          </>,
          document.body,
        )}
    </>
  );
}
