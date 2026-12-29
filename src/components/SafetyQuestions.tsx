import { ChoiceField, TextField } from "./FormField";

function YesNo({ name, question }: { name: string; question: string }) {
  return (
    <fieldset>
      <legend className="mb-1.5 text-sm font-bold text-brown">
        {question} <span className="font-normal text-brown-soft">(optional)</span>
      </legend>
      <div className="grid grid-cols-2 gap-3">
        <ChoiceField type="radio" name={name} value="yes">Yes</ChoiceField>
        <ChoiceField type="radio" name={name} value="no">No</ChoiceField>
      </div>
    </fieldset>
  );
}

// Matches safetyAnswersSchema. Used at sign-up and by families who joined
// before we asked these.
export default function SafetyQuestions({ idPrefix = "" }: { idPrefix?: string }) {
  return (
    <div className="space-y-4">
      <TextField
        id={`${idPrefix}allergies`}
        name="allergies"
        label={'Allergies or medical needs (type "None" if there aren\'t any)'}
        required
        maxLength={2000}
        autoComplete="off"
      />
      <ChoiceField type="checkbox" name="emergencyCareOk" required>
        I give permission for emergency medical care if I can&apos;t be reached.
      </ChoiceField>
      <ChoiceField type="checkbox" name="activityOk" required>
        I understand soccer is physical activity and my child is able to take part.
      </ChoiceField>
      <YesNo
        name="photosFamilies"
        question="May we include your child in photos sent only to class families?"
      />
      <YesNo
        name="photosPublic"
        question="May we use your child's photo on our website, flyers or social media?"
      />
    </div>
  );
}
