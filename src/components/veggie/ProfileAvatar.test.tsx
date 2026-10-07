import { render, screen, waitFor, fireEvent } from "@testing-library/react";
import { describe, it, expect, vi, afterEach } from "vitest";
import { cleanup } from "@testing-library/react";
import { ProfileAvatar } from "./ProfileAvatar";

const sign = vi.hoisted(() => vi.fn());
vi.mock("@/lib/storage-url", () => ({
  parseStorageUrl: (url: string) => url.includes("/object/") ? { bucket: "cms-media", path: "avatars/user/photo.webp" } : null,
  resolveSignedUrl: sign,
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });
describe("ProfileAvatar storage recovery", () => {
  it("refreshes an expired stored link through authenticated signing", async () => {
    sign.mockResolvedValue("https://photos.test/fresh.webp");
    render(<ProfileAvatar src="https://photos.test/object/sign/cms-media/avatars/user/photo.webp?token=expired" name="Shopper" />);
    await waitFor(() => expect(screen.getByRole("img")).toHaveAttribute("src", "https://photos.test/fresh.webp"));
    expect(sign).toHaveBeenCalledWith("cms-media", "avatars/user/photo.webp");
  });
  it("ignores a late signing response after the photo changes", async () => {
    let finish: ((url: string) => void) | undefined;
    sign.mockImplementation(() => new Promise<string>((resolve) => { finish = resolve; }));
    const { rerender } = render(<ProfileAvatar src="https://photos.test/object/public/cms-media/old.webp" name="Shopper" />);
    rerender(<ProfileAvatar src="https://photos.test/new.webp" name="Shopper" />);
    finish?.("https://photos.test/stale.webp");
    await waitFor(() => expect(screen.getByRole("img")).toHaveAttribute("src", "https://photos.test/new.webp"));
  });
  it("shows initials instead of a broken image when recovery fails", () => {
    render(<ProfileAvatar src="https://photos.test/missing.webp" name="Shopper" />);
    fireEvent.error(screen.getByRole("img"));
    expect(screen.queryByRole("img")).toBeNull();
    expect(screen.getByLabelText("Profile initials")).toHaveTextContent("S");
  });
});