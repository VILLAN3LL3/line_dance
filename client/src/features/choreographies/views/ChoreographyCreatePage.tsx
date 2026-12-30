import React from "react";

import { ErrorMessage, LoadingState } from "../../../shared/ui";
import type { ChoreographyFormData, CopperKnobDance } from "../../../types";
import { useChoreographyCreatePrefill } from "../viewmodels/useChoreographyCreatePrefill";
import { useChoreographyCreateViewModel } from "../viewmodels/useChoreographyCreateViewModel";
import { DuplicateChoreographyWarning } from "./DuplicateChoreographyWarning";
import { ChoreographyFormView } from "./form/ChoreographyFormView";

function CreateForm({
  initialData,
  dance,
}: {
  initialData?: ChoreographyFormData;
  dance?: CopperKnobDance;
}) {
  const { state, actions } = useChoreographyCreateViewModel({ initialData, dance });

  return (
    <>
      {state.error && <ErrorMessage message={state.error} />}
      {state.duplicates.length > 0 && (
        <DuplicateChoreographyWarning
          duplicates={state.duplicates}
          onConfirm={actions.confirmDuplicate}
          onCancel={actions.cancelDuplicate}
        />
      )}
      <ChoreographyFormView
        title="Add New Choreography"
        viewModel={state.form}
        isLoading={state.isSaving}
        onCancel={actions.cancel}
      />
    </>
  );
}

const ChoreographyCreatePage: React.FC = () => {
  const { state } = useChoreographyCreatePrefill();
  if (state.loading) return <LoadingState message="Loading CopperKnob metadata..." />;
  return (
    <>
      {state.error && <ErrorMessage message={state.error} />}
      <CreateForm initialData={state.initialData} dance={state.dance} />
    </>
  );
};

export default ChoreographyCreatePage;
