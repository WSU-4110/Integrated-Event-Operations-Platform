// FR-18: someone who starts on the waitlist gets a waitlist notice, not the
// /verify instructions (the bot only verifies active registrations).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { buildRegistrationEmail } from "../src/lib/registrationConfirmationEmail.ts";

const person = { name: "Ada Lovelace", email: "ada@wayne.edu", discordUsername: "ada" };

describe("buildRegistrationEmail", () => {
  test("an active registration gets the /verify steps", () => {
    const email = buildRegistrationEmail(person);
    assert.equal(email.subject, "Thanks for registering for BuilderWars");
    assert.match(email.text, /\/verify/);
  });

  test("a waitlisted registration gets the waitlist notice without /verify", () => {
    const email = buildRegistrationEmail({ ...person, waitlisted: true });
    assert.equal(email.subject, "You're on the BuilderWars waitlist");
    assert.match(email.text, /^Hi Ada,/);
    assert.match(email.text, /on the waitlist with ada@wayne\.edu/);
    assert.doesNotMatch(email.text, /\/verify/);
    assert.doesNotMatch(email.html, /\/verify/);
  });

  test("escapes the name in the waitlist HTML", () => {
    const email = buildRegistrationEmail({ ...person, name: "<b>Ada</b>", waitlisted: true });
    assert.match(email.html, /Hi &lt;b&gt;Ada&lt;\/b&gt;,/);
  });
});
