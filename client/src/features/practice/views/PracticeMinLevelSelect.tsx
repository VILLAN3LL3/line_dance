import React from "react";

import { ErrorMessage } from "../../../shared/ui";
import type { PracticeDeckViewModel } from "../viewmodels/usePracticeDeckViewModel";

interface PracticeMinLevelSelectProps {
  viewModel: PracticeDeckViewModel;
}

/** Chooses the lowest level whose learned dances come up in the flash card box. */
export const PracticeMinLevelSelect: React.FC<PracticeMinLevelSelectProps> = ({ viewModel }) => {
  const { state, actions } = viewModel;

  return (
    <div className="practice-settings">
      <label htmlFor="practice-min-level">Minimum level</label>
      <select
        id="practice-min-level"
        value={state.minLevelValue}
        disabled={state.isSavingSettings}
        onChange={(event) => void actions.setMinLevelValue(Number(event.target.value))}
      >
        {state.minLevelOptions.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {state.settingsError && <ErrorMessage message={state.settingsError} />}
    </div>
  );
};
