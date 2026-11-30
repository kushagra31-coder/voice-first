"use client";

import type { RequestFields } from "@/features/types";
import {
  fieldAriaLabel,
  sentenceWord,
  type EditField,
} from "@/features/attendant/confirmView";

type ConfirmCardProps = {
  fields: Partial<RequestFields>;
  /** A tapped word opens its picker (the shell swaps this card for FieldPicker) */
  onEdit: (field: EditField) => void;
};

/** The tappable red word inside the sentence. Text only: no box, no arrow. */
function EditWord({
  field,
  fields,
  onEdit,
}: {
  field: EditField;
  fields: Partial<RequestFields>;
  onEdit: (field: EditField) => void;
}) {
  const text = sentenceWord(field, fields);
  return (
    <button
      type="button"
      className="cf-word"
      aria-label={fieldAriaLabel(field, fields)}
      onClick={() => onEdit(field)}
    >
      {/* keyed on the value so a changed word blur-ins again */}
      <span key={text} className="cf-word__text">
        {text}
      </span>
    </button>
  );
}

/** "IS THIS CORRECT?" and one large serif sentence. Every red word opens its own picker. */
export function ConfirmCard({ fields, onEdit }: ConfirmCardProps) {
  return (
    <div className="mid-body cf-confirm">
      <p className="kick">Is this correct?</p>
      <p className="cf-sentence">
        Alert donors for{" "}
        <EditWord field="units" fields={fields} onEdit={onEdit} />
        {" of "}
        <EditWord field="bloodGroup" fields={fields} onEdit={onEdit} />
        {" "}
        <EditWord field="component" fields={fields} onEdit={onEdit} />
        {", slip "}
        <EditWord field="slipId" fields={fields} onEdit={onEdit} />
        {"."}
      </p>
      <p className="cf-hint">Tap a red word to change it.</p>
    </div>
  );
}
