import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import type { EmailTemplate } from "@/types/database";

const draftSchema = z.object({ subject: z.string().trim().min(1), body: z.string().trim().min(1) });

const RULES = `You write emails to parents for Coach Mateen, who runs Soccer Cubs, soccer classes for children aged 2 to 6 at their daycares. You turn his rough note into a finished email in his voice.

Facts:
- Use only what his note says happened. Never add a game, drill, skill, name, number, date, quote or moment that isn't in it. Parents rely on this being true.
- You may explain in a few words how a well-known game he names is played, and the skill it plainly builds, when you are sure of it. If you don't recognise a game, just name it.
- If the note is short, write a short email. Don't pad it.
- Mention a child by name only if the note does.
- The note may be dictated, so quietly fix spelling and grammar.

Style:
- Write as Coach Mateen, in the first person. Call the children "the Cubs".
- Warm, plain and specific. No em dashes, hashtags, emoji, bullet points or headings.
- Subject: under 60 characters, specific to this email, not clickbait.
- Body: paragraphs separated by one blank line. Leave out the greeting and the sign-off, because both are added automatically.

The example shows his voice and structure only. Never reuse its activities or details.`;

export class WriteEmailError extends Error {}

export async function writeEmail(input: {
  note: string;
  template: EmailTemplate;
  skillBlock: string;
  photoCount: number;
  change?: { request: string; subject: string; body: string };
}): Promise<{ subject: string; body: string }> {
  const { note, template, skillBlock, photoCount, change } = input;
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new WriteEmailError("The Claude key isn't set up on this copy of the site.");
  }

  const parts = [`<note>\n${note}\n</note>`];
  if (skillBlock) {
    parts.push(
      `<current_skill_focus>\n${skillBlock}\n</current_skill_focus>\nThis is shown in its own box below the email, so don't repeat it.`
    );
  }
  if (photoCount > 0) {
    parts.push("Group photos from class appear right after the last paragraph. You may point to them briefly.");
  }
  parts.push(
    change
      ? `<current_draft>\nSubject: ${change.subject}\n\n${change.body}\n</current_draft>\nRewrite the current draft with this change: ${change.request}. Keep any edits he made to the facts.`
      : "Write the email."
  );

  try {
    const response = await new Anthropic().beta.messages.create(
      {
        model: "claude-opus-5-6",
        max_tokens: 16000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        system: `${RULES}\n\n<kind_of_email>\n${template.name}\n${template.guidance}\n</kind_of_email>${
          template.example ? `\n\n<example>\n${template.example}\n</example>` : ""
        }`,
        messages: [{ role: "user", content: parts.join("\n\n") }],
        output_config: {
          effort: "medium",
          format: {
            type: "json_schema",
            schema: {
              type: "object",
              properties: { subject: { type: "string" }, body: { type: "string" } },
              required: ["subject", "body"],
              additionalProperties: false,
            },
          },
        },
      },
      { timeout: 50_000, maxRetries: 0 }
    );
    if (response.stop_reason !== "end_turn") {
      console.error("Claude stopped early", response.stop_reason);
      throw new WriteEmailError("Claude couldn't finish that one. Try again.");
    }
    const text = response.content.map((b) => (b.type === "text" ? b.text : "")).join("");
    const draft = draftSchema.parse(JSON.parse(text));
    const noDashes = (s: string) => s.replace(/\s*—\s*/g, ", ");
    return { subject: noDashes(draft.subject), body: noDashes(draft.body) };
  } catch (err) {
    if (err instanceof WriteEmailError) throw err;
    console.error("Writing the email failed", err);
    if (err instanceof Anthropic.AuthenticationError) {
      throw new WriteEmailError("Claude didn't accept the key. Check ANTHROPIC_API_KEY in Vercel.");
    }
    if (err instanceof Anthropic.BadRequestError && err.message.includes("credit balance")) {
      throw new WriteEmailError("Your Claude account is out of credit. Add some under Billing.");
    }
    if (err instanceof Anthropic.RateLimitError) {
      throw new WriteEmailError("Claude is busy. Wait a minute and try again.");
    }
    throw new WriteEmailError("Claude couldn't write it just now. Your note is saved, so try again.");
  }
}
