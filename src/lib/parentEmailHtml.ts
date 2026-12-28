import { escapeHtml } from "./email";

// Swapped for each parent's own link when the email is sent.
export const UNSUBSCRIBE_PLACEHOLDER = "https://www.joinsoccercubs.com/unsubscribe/preview";

const LOGO = "https://www.joinsoccercubs.com/images/brand/email-logo.png";
const FONT = "font-family:Helvetica,Arial,sans-serif;";
const TEXT = `${FONT}font-size:17px;line-height:1.6;color:#33200f;`;

export type EmailContent = {
  greeting: string;
  body: string;
  signOff: string;
  photoUrls: string[];
  skillBlock: string;
  postalAddress: string;
};

const lines = (text: string) => escapeHtml(text.trim()).replace(/\n/g, "<br />");

function paragraphs(text: string): string[] {
  return text.split(/\n\s*\n/).filter((p) => p.trim());
}

/** Tables and inline styles only: Outlook and Gmail ignore most other CSS. */
export function parentEmailHtml(c: EmailContent): string {
  const p = (text: string) => `<p style="margin:0 0 18px;${TEXT}">${lines(text)}</p>`;
  const photos = c.photoUrls
    .map(
      (url) =>
        `<img src="${escapeHtml(url)}" width="536" alt="The Cubs at soccer class" style="display:block;width:100%;max-width:536px;height:auto;margin:0 0 14px;border:0;border-radius:12px;" />`
    )
    .join("");
  const skill = c.skillBlock.trim()
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:0 0 20px;"><tr><td style="padding:16px 18px;background:#ffe9a8;border-radius:12px;${FONT}font-size:16px;line-height:1.5;color:#33200f;"><strong>What we&#39;re working on</strong><br />${lines(c.skillBlock)}</td></tr></table>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<meta name="color-scheme" content="light" />
<title>Soccer Cubs</title>
</head>
<body style="margin:0;padding:0;background:#fff8e9;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff8e9;">
<tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;">
<tr><td align="center" style="padding:0 0 22px;"><img src="${LOGO}" width="150" alt="Soccer Cubs" style="display:block;width:150px;height:auto;border:0;" /></td></tr>
<tr><td style="padding:32px 32px 14px;background:#ffffff;border-radius:18px;">
${[c.greeting, ...paragraphs(c.body)].map(p).join("\n")}
${photos}${photos ? '<div style="height:6px;line-height:6px;">&nbsp;</div>' : ""}
${skill}
${p(c.signOff)}
</td></tr>
<tr><td align="center" style="padding:20px 24px 0;${FONT}font-size:13px;line-height:1.6;color:#6b4a2f;">
You&#39;re getting this because your child is or was enrolled in Soccer Cubs.<br />
${c.postalAddress.trim() ? `Soccer Cubs, ${escapeHtml(c.postalAddress.trim().replace(/\s*\n\s*/g, ", "))}<br />` : ""}
<a href="${UNSUBSCRIBE_PLACEHOLDER}" style="color:#6b4a2f;">Unsubscribe from class updates</a>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

export function parentEmailText(c: EmailContent): string {
  return [
    c.greeting,
    c.body.trim(),
    c.photoUrls.length > 0 ? "(Open this email with images on to see the photos.)" : "",
    c.skillBlock.trim() ? `What we're working on: ${c.skillBlock.trim()}` : "",
    c.signOff,
    `Unsubscribe from class updates: ${UNSUBSCRIBE_PLACEHOLDER}`,
    c.postalAddress.trim(),
  ]
    .filter(Boolean)
    .join("\n\n");
}
