import assert from "node:assert/strict";
import test from "node:test";
import { validateMessages } from "../src/lib/chat/validation.ts";

const user = (content) => ({ role: "user", content });

test("returns only role and content, dropping extra fields", () => {
  const result = validateMessages([{ role: "user", content: "hi", extra: "x" }]);
  assert.deepEqual(result, { ok: true, messages: [{ role: "user", content: "hi" }] });
});

test("does not trim the content it keeps", () => {
  assert.equal(validateMessages([user("  hi  ")]).messages[0].content, "  hi  ");
});

test("says the conversation must end with a user message", () => {
  const result = validateMessages([user("a"), { role: "assistant", content: "b" }]);
  assert.equal(result.error, "conversation must end with a user message.");
});

test("rejects a blank assistant message", () => {
  const result = validateMessages([user("a"), { role: "assistant", content: "  " }, user("b")]);
  assert.equal(result.ok, false);
});