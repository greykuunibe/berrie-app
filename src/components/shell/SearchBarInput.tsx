import { forwardRef, type ChangeEventHandler, type KeyboardEventHandler } from "react";
import { Input } from "@components/primitives";
import { Search } from "@Icons";

interface SearchBarInputProps {
  className?: string;
  placeholder: string;
  centerPlaceholder: boolean;
  open: boolean;
  value: string;
  menuId: string;
  activeDescendantId?: string;
  onActivate: () => void;
  onChange: ChangeEventHandler<HTMLInputElement>;
  onKeyDown: KeyboardEventHandler<HTMLInputElement>;
}

export const SearchBarInput = forwardRef<HTMLDivElement, SearchBarInputProps>(
  function SearchBarInput(
    {
      className,
      placeholder,
      centerPlaceholder,
      open,
      value,
      menuId,
      activeDescendantId,
      onActivate,
      onChange,
      onKeyDown,
    },
    ref,
  ) {
    return (
      <div
        ref={ref}
        className={`${className ?? ""} ${!open ? "cursor-pointer" : ""}`.trim()}
        onClick={onActivate}
      >
        <Input
          icon={Search}
          placeholder={placeholder}
          value={value}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-activedescendant={activeDescendantId}
          onChange={onChange}
          onKeyDown={onKeyDown}
          className={[
            !open && "cursor-pointer",
            centerPlaceholder && "pr-8! placeholder:text-center",
          ]
            .filter(Boolean)
            .join(" ")}
          readOnly={!open}
        />
      </div>
    );
  },
);
