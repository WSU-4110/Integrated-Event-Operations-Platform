import assert from "node:assert/strict";
import test from "node:test";
import { AnthropicProvider, DEFAULT_MODEL } from "../src/lib/chat/anthropicProvider.ts";

test("uses the default model, max tokens and timeout", () => {
  const provider = new AnthropicProvider({ apiKey: "k" });
  assert.equal(provider.model, DEFAULT_MODEL);
  assert.equal(provider.maxTokens, 400);
  assert.equal(provider.timeoutMs, 20_000);
});

test("custom values override the defaults", () => {
  const provider = new AnthropicProvider({ apiKey: "k", model: "m", maxTokens: 10, timeoutMs: 5 });
  assert.deepEqual([provider.model, provider.maxTokens, provider.timeoutMs], ["m", 10, 5]);
});

test("throws when the API key is missing", () => {
  assert.throws(() => new AnthropicProvider({}), /API key is required/);
});
