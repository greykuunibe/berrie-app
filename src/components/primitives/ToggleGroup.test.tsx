import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Grid, UnorderedList } from "@Icons";
import { ToggleGroup } from "./ToggleGroup";

describe("ToggleGroup", () => {
  it("never collapses a 2-option toggle (such as Grid/List) into a More overflow button", () => {
    const onChange = vi.fn();
    const { container } = render(
      <ToggleGroup
        ariaLabel="All Notes view"
        iconOnly
        value="grid"
        onChange={onChange}
        options={[
          { label: "Grid view", value: "grid", icon: Grid },
          { label: "List view", value: "list", icon: UnorderedList },
        ]}
      />,
    );

    const gridBtn = screen.getByRole("button", { name: "Grid view" });
    const listBtn = screen.getByRole("button", { name: "List view" });

    expect(gridBtn).toBeInTheDocument();
    expect(listBtn).toBeInTheDocument();
    expect(listBtn).not.toHaveClass("hidden");
    expect(container.querySelector("[data-more-btn]")).toBeNull();

    fireEvent.click(listBtn);
    expect(onChange).toHaveBeenCalledWith("list");
  });

  it("renders a More overflow button when maxVisibleOptions limits a multi-option group", () => {
    const { container } = render(
      <ToggleGroup
        value="all"
        onChange={() => {}}
        maxVisibleOptions={2}
        options={[
          { label: "All", value: "all" },
          { label: "Law", value: "law" },
          { label: "History", value: "history" },
        ]}
      />,
    );

    expect(container.querySelector("[data-more-btn]")).not.toBeNull();
  });
});
