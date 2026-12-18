import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ProfileAvatarUploader } from "./ProfileAvatarUploader";

describe("ProfileAvatarUploader", () => {
  it("renders an upload placeholder when no avatar is set and calls onUpload on file selection", () => {
    const onUpload = vi.fn();
    const { container } = render(
      <ProfileAvatarUploader avatarUrl={null} onUpload={onUpload} />,
    );

    expect(
      screen.getByRole("button", { name: /upload profile photo/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Upload photo")).toBeInTheDocument();

    const input = container.querySelector('input[type="file"]');
    expect(input).not.toBeNull();
    const file = new File(["avatar-bytes"], "avatar.png", { type: "image/png" });
    fireEvent.change(input!, { target: { files: [file] } });

    expect(onUpload).toHaveBeenCalledTimes(1);
    expect(onUpload).toHaveBeenCalledWith(file);
  });

  it("renders the uploaded image and supports removing it", () => {
    const onUpload = vi.fn();
    const onRemove = vi.fn();
    render(
      <ProfileAvatarUploader
        avatarUrl="https://example.com/avatar.jpg"
        displayName="Berrie Reader"
        onUpload={onUpload}
        onRemove={onRemove}
      />,
    );

    const img = screen.getByAltText("Berrie Reader");
    expect(img).toHaveAttribute("src", "https://example.com/avatar.jpg");
    expect(
      screen.getByRole("button", { name: /change profile photo/i }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /remove photo/i }));
    expect(onRemove).toHaveBeenCalledTimes(1);
  });
});
