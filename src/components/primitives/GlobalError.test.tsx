import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { GlobalError } from "./GlobalError";

describe("GlobalError", () => {
  it("shows the connection error presentation and runs its retry action", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    render(
      <GlobalError
        code="connection"
        actions={[{ label: "Retry", onClick: onRetry }]}
      />,
    );

    expect(
      screen.getByRole("heading", { name: "Connection failed" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Check your internet connection and try again."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });

  it("shows the presentation selected by its error code", () => {
    render(<GlobalError code="not-found" />);

    expect(
      screen.getByRole("heading", { name: "Page not found" }),
    ).toBeInTheDocument();
  });

  it("allows error details to be expanded", async () => {
    const user = userEvent.setup();

    render(
      <GlobalError code="unexpected" details="Request timed out" />,
    );

    await user.click(screen.getByText("Error details"));
    expect(screen.getByText("Request timed out")).toBeVisible();
  });
});
