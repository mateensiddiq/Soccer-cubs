import { z } from "zod";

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

export const signupChildInfoSchema = z.object({
  locationId: z.string().uuid("Please choose a location."),
  sessionId: z.string().uuid().optional(),
  fullYear: z.boolean().optional(),
  classGroupId: z.string().uuid().optional(),
  childName: z.string().trim().max(200, "That's too long.").min(1, "Please enter your child's name."),
  childDob: z.iso.date("Please enter your child's date of birth."),
  childAddress: z.string().trim().max(200, "That's too long.").min(1, "Please enter your address."),
  childCity: z.string().trim().max(200, "That's too long.").min(1, "Please enter your city."),
  childState: z.string().trim().max(200, "That's too long.").min(1, "Please enter your state."),
  childZip: z.string().trim().max(200, "That's too long.").min(1, "Please enter your zip code."),
  notes: z.string().trim().max(5000, "That message is too long.").optional(),
  parentName: z.string().trim().max(200, "That's too long.").min(1, "Please enter your name."),
  parentEmail: z.string().trim().max(200, "That's too long.").email("Please enter a valid email.").toLowerCase(),
  parentPhone: z.string().trim().max(200, "That's too long.").min(1, "Please enter a phone number."),
  parent2Name: z.string().trim().max(200, "That's too long.").optional(),
  parent2Phone: z.string().trim().max(200, "That's too long.").optional(),
  emergency1Name: z.string().trim().max(200, "That's too long.").min(1, "Please enter an emergency contact name."),
  emergency1Phone: z.string().trim().max(200, "That's too long.").min(1, "Please enter an emergency contact phone."),
  emergency2Name: z.string().trim().max(200, "That's too long.").optional(),
  emergency2Phone: z.string().trim().max(200, "That's too long.").optional(),
});
