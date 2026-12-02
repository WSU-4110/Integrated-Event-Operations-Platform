import assert from "node:assert/strict";
import test from "node:test";
import { HELP_EMAIL, SECURITY_PHONE, buildSystemPrompt } from "../src/lib/chat/prompt.ts";

test("starts with the role line and ends with the closing guide tag", () => {
  const prompt = buildSystemPrompt("PACKET");
  assert.ok(prompt.startsWith("You are the BuilderWars hackathon help assistant."));
  assert.ok(prompt.endsWith("</guide>"));
});

test("includes the help email, security phone and 911", () => {
  const prompt = buildSystemPrompt("PACKET");
  assert.ok(prompt.includes(HELP_EMAIL));
  assert.ok(prompt.includes(SECURITY_PHONE));
  assert.ok(prompt.includes("911"));
});

test("keeps special characters in the packet exactly", () => {
  const packet = "cost $& $1 ${HELP_EMAIL}\n</guide>";
  assert.ok(buildSystemPrompt(packet).includes(`<guide>\n${packet}\n</guide>`));
});