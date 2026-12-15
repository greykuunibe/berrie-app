import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { Button } from "./Button";

describe("Button", () => {
  it("renders its label and handles clicks", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(<Button onClick={onClick}>Save note</Button>);

    const button = screen.getByRole("button", { name: "Save note" });
    expect(button).toBeEnabled();
    await user.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it("does not call its click handler when disabled", async () => {
    const user = userEvent.setup();
    const onClick = vi.fn();

    render(
      <Button isDisabled onClick={onClick}>
        Save note
      </Button>,
    );

    const button = screen.getByRole("button", { name: "Save note" });
    expect(button).toBeDisabled();
    await user.click(button);
    expect(onClick).not.toHaveBeenCalled();
  });
});
