import { fileURLToPath } from "node:url";

// Relative to the bundled server file (artifacts/api-server/dist/index.mjs).
export const informationPacketPath = fileURLToPath(
  new URL(
    "../../../attached_assets/BuilderWars_Information_Packet.pdf",
    import.meta.url,
  ),
);

const RESEND_API_URL = "https://api.resend.com/emails";
const EMAIL_FROM =
  process.env.RESEND_FROM_EMAIL ?? "BuilderWars <hello@builderwars.dev>";
const CONTACT_EMAIL = "awssbg@wayne.edu";
const DISCORD_INVITE_URL = "https://discord.com/invite/mrYkakzvUj";
const INSTAGRAM_URL = "https://www.instagram.com/builderwars.hack/";

function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character]!,
  );
}

let lastConfirmation:
  { status: "accepted" | "failed"; observedAt: Date } | undefined;

export function getConfirmationEmailStatus() {
  if (!isEmailConfigured()) return { status: "disabled" };
  if (
    !lastConfirmation ||
    Date.now() - lastConfirmation.observedAt.getTime() > 15 * 60 * 1000
  ) {
    return { status: "unknown" };
  }
  return lastConfirmation;
}

export function isEmailConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY);
}

// The registration confirmation: thanks, plus how to join the Discord and
// verify there with /verify. Someone who starts on the waitlist gets a
// waitlist notice instead: the bot only verifies active registrations, so
// /verify instructions wouldn't work for them yet.
export function buildRegistrationEmail({
  name,
  email,
  discordUsername,
  waitlisted = false,
}: {
  name: string;
  email: string;
  discordUsername: string | null;
  waitlisted?: boolean;
}): { subject: string; text: string; html: string } {
  const firstName = name.trim().split(/\s+/)[0] ?? name.trim();
  if (waitlisted) return buildWaitlistEmail(firstName, email);
  const usernameNote = discordUsername
    ? ` Your Discord username has to match the one you registered with: ${discordUsername}.`
    : "";

  const text = `Hi ${firstName},

Thanks for registering for BuilderWars, a 24-hour hackathon hosted by the AWS Student Builder Group at Wayne State University, on November 14–15, 2026 at Newlab Detroit.

Next, join the BuilderWars Discord. Event updates, resources, and team channels are there:

1. Join the server: ${DISCORD_INVITE_URL}
2. In #how-to-verify, react to the message to unlock the verification channel.
3. In #☑️-builderwars-verification, use the /verify command and enter the email you registered with (${email}).${usernameNote}

Follow BuilderWars on Instagram for updates: ${INSTAGRAM_URL}

If you have questions, reach us at ${CONTACT_EMAIL}.

See you at BuilderWars,
AWS Student Builder Group at Wayne State`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#20242a;line-height:1.6">
      <p>Hi ${escapeHtml(firstName)},</p>
      <p>Thanks for registering for <strong>BuilderWars</strong>, a 24-hour hackathon hosted by the AWS Student Builder Group at Wayne State University, on November 14–15, 2026 at Newlab Detroit.</p>
      <p>Next, join the BuilderWars Discord. Event updates, resources, and team channels are there:</p>
      <ol>
        <li><a href="${DISCORD_INVITE_URL}" style="color:#7c3aed">Join the BuilderWars Discord</a></li>
        <li>In <strong>#how-to-verify</strong>, react to the message to unlock the verification channel.</li>
        <li>In <strong>#☑️-builderwars-verification</strong>, use the <code>/verify</code> command and enter the email you registered with (${escapeHtml(email)}).${escapeHtml(usernameNote)}</li>
      </ol>
      <p><a href="${DISCORD_INVITE_URL}" style="display:inline-block;background:#7c3aed;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:8px;font-weight:bold">Join the Discord</a></p>
      <p>Follow BuilderWars on <a href="${INSTAGRAM_URL}" style="color:#7c3aed">Instagram</a> for updates.</p>
      <p>If you have questions, reach us at <a href="mailto:${CONTACT_EMAIL}" style="color:#7c3aed">${CONTACT_EMAIL}</a>.</p>
      <p>See you at BuilderWars,<br />AWS Student Builder Group at Wayne State</p>
    </div>
  `;

  return {
    subject: "Thanks for registering for BuilderWars",
    text,
    html,
  };
}

function buildWaitlistEmail(
  firstName: string,
  email: string,
): { subject: string; text: string; html: string } {
  const text = `Hi ${firstName},

Thanks for signing up for BuilderWars. The event is full right now, so you're on the waitlist with ${email}.

If a spot opens, we'll email you with the next steps, including how to verify in the BuilderWars Discord. You don't need to do anything until then.

Follow BuilderWars on Instagram for updates: ${INSTAGRAM_URL}

If you have questions, reach us at ${CONTACT_EMAIL}.

AWS Student Builder Group at Wayne State`;

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;color:#20242a;line-height:1.6">
      <p>Hi ${escapeHtml(firstName)},</p>
      <p>Thanks for signing up for <strong>BuilderWars</strong>. The event is full right now, so you're on the waitlist with ${escapeHtml(email)}.</p>
      <p>If a spot opens, we'll email you with the next steps, including how to verify in the BuilderWars Discord. You don't need to do anything until then.</p>
      <p>Follow BuilderWars on <a href="${INSTAGRAM_URL}" style="color:#7c3aed">Instagram</a> for updates.</p>
      <p>If you have questions, reach us at <a href="mailto:${CONTACT_EMAIL}" style="color:#7c3aed">${CONTACT_EMAIL}</a>.</p>
      <p>AWS Student Builder Group at Wayne State</p>
    </div>
  `;

  return { subject: "You're on the BuilderWars waitlist", text, html };
}

// Sends the registration confirmation through Resend. Throws if Resend isn't
// configured or rejects the message; the caller keeps the registration either
// way and records whether the email went out.
export async function sendRegistrationConfirmation(details: {
  name: string;
  email: string;
  discordUsername: string | null;
  waitlisted?: boolean;
}): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set.");
  }
  const { subject, text, html } = buildRegistrationEmail(details);

  try {
    const response = await fetch(RESEND_API_URL, {
      method: "POST",
      signal: AbortSignal.timeout(5000),
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: EMAIL_FROM,
        to: [details.email],
        subject,
        text,
        html,
      }),
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(
        `Resend rejected the confirmation email (${response.status}): ${details}`,
      );
    }
    lastConfirmation = { status: "accepted", observedAt: new Date() };
  } catch (error) {
    lastConfirmation = { status: "failed", observedAt: new Date() };
    throw error;
  }
}
