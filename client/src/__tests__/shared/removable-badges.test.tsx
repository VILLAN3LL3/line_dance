import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { LevelBatch, Tag } from "../../shared/ui";

describe("removable badges", () => {
  it("names and activates the icon-only remove buttons", () => {
    const removeTag = vi.fn();
    const removeLevel = vi.fn();
    render(
      <>
        <Tag value="Favorite" isRemovable onRemove={removeTag} />
        <LevelBatch level="Beginner" isRemovable onRemove={removeLevel} />
      </>,
    );

    for (const name of ["Remove Favorite", "Remove Beginner"]) {
      const button = screen.getByRole("button", { name });
      expect(button.querySelector("svg")).toHaveAttribute("aria-hidden", "true");
      fireEvent.click(button);
    }
    expect(removeTag).toHaveBeenCalledOnce();
    expect(removeLevel).toHaveBeenCalledOnce();
  });
});
