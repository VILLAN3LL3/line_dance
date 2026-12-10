import { describe, expect, it, vi } from "vitest";

import { fireEvent, render, screen } from "@testing-library/react";

import { PracticeMinLevelSelect } from "../../../features/practice/views/PracticeMinLevelSelect";
import type { PracticeDeckViewModel } from "../../../features/practice/viewmodels/usePracticeDeckViewModel";

const makeViewModel = (
  state: Partial<PracticeDeckViewModel["state"]> = {},
  setMinLevelValue = vi.fn(),
) =>
  ({
    state: {
      minLevelValue: 30,
      minLevelOptions: [
        { value: 0, label: "All levels" },
        { value: 30, label: "Beginner and above" },
        { value: 70, label: "Improver and above" },
      ],
      isSavingSettings: false,
      settingsError: null,
      ...state,
    },
    actions: { setMinLevelValue },
  }) as unknown as PracticeDeckViewModel;

describe("PracticeMinLevelSelect", () => {
  it("shows the saved minimum level", () => {
    render(<PracticeMinLevelSelect viewModel={makeViewModel()} />);

    expect(screen.getByLabelText("Minimum level")).toHaveValue("30");
  });

  it("reports the chosen level value", () => {
    const setMinLevelValue = vi.fn();
    render(<PracticeMinLevelSelect viewModel={makeViewModel({}, setMinLevelValue)} />);

    fireEvent.change(screen.getByLabelText("Minimum level"), { target: { value: "70" } });

    expect(setMinLevelValue).toHaveBeenCalledWith(70);
  });

  it("is disabled while saving and shows a failure", () => {
    render(
      <PracticeMinLevelSelect
        viewModel={makeViewModel({ isSavingSettings: true, settingsError: "Failed to save" })}
      />,
    );

    expect(screen.getByLabelText("Minimum level")).toBeDisabled();
    expect(screen.getByText("Failed to save")).toBeInTheDocument();
  });
});
