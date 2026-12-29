import { z } from "zod";
import { isAParent, SAME_PERSON } from "./signupTerms";

export const contactSchema = z.object({
  name: z.string().trim().max(200, "That's too long.").min(1, "Please enter your name."),
  email: z.string().trim().max(200, "That's too long.").email("Please enter a valid email."),
  phone: z.string().trim().max(200, "That's too long.").optional(),
  message: z.string().trim().max(5000, "That message is too long.").min(1, "Please enter a message."),
});

export const birthdaySchema = z.object({
  name: z.string().trim().max(200, "That's too long.").min(1, "Please enter your name."),
  email: z.string().trim().max(200, "That's too long.").email("Please enter a valid email."),
  phone: z.string().trim().max(200, "That's too long.").optional(),
  eventDate: z.string().trim().max(200, "That's too long.").optional(),
  message: z.string().trim().max(5000, "That message is too long.").min(1, "Tell us a bit about the event."),
});

const short = () => z.string().trim().max(200, "That's too long.");
// How browsers send a ticked box and a chosen yes/no.
const ticked = (message: string) => z.literal("on", message);
const yesNo = z
  .enum(["yes", "no"])
  .optional()
  .transform((v) => (v ? v === "yes" : null));

/** Asked at sign-up, and of families who joined before these questions existed. */
export const safetyAnswersSchema = z.object({
  allergies: z.string().trim().max(2000, "That's too long.").min(1, 'Please list any allergies or medical needs, or type "None".'),
  emergencyCareOk: ticked("Please tick the box about emergency medical care."),
  activityOk: ticked("Please tick the box about physical activity."),
  photosFamilies: yesNo,
  photosPublic: yesNo,
});

export const signupSchema = safetyAnswersSchema
  .extend({
    locationId: z.string().uuid("Please choose a location."),
    session: z.string().max(100).optional(),
    classGroupId: z.string().uuid("Please choose a class time.").optional(),
    childFirstName: short().min(1, "Please enter your child's first name."),
    childLastName: short().min(1, "Please enter your child's last name."),
    childDob: z.iso.date("Please enter your child's date of birth."),
    childAddress: short().min(1, "Please enter your address."),
    childCity: short().min(1, "Please enter your city."),
    childState: short().min(1, "Please enter your state."),
    childZip: short().min(1, "Please enter your zip code."),
    notes: z.string().trim().max(5000, "That message is too long.").optional(),
    parentName: short().min(1, "Please enter your name."),
    parentEmail: short().email("Please enter a valid email.").toLowerCase(),
    parentPhone: short().min(1, "Please enter a phone number."),
    parent2Name: short().optional(),
    parent2Phone: short().optional(),
    emergency1Name: short().min(1, "Please enter an emergency contact name."),
    emergency1Phone: short().min(1, "Please enter an emergency contact phone."),
    emergency2Name: short().optional(),
    emergency2Phone: short().optional(),
    referredBy: short().optional(),
    // Cut, not refused: an odd flyer link must never block a sign-up.
    source: z.string().trim().transform((s) => s.slice(0, 50)).optional(),
    agreed: ticked("Please agree to the Terms before paying."),
    summary: z.string().max(1000),
    agreement: z.string().max(1000),
    termsVersion: z.string().max(100),
  })
  .refine(
    (d) =>
      !isAParent({ name: d.emergency1Name, phone: d.emergency1Phone }, [
        { name: d.parentName, phone: d.parentPhone },
        { name: d.parent2Name, phone: d.parent2Phone },
      ]),
    SAME_PERSON
  );
