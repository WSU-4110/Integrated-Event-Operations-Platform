// Unit tests for the AnthropicProvider constructor in
// src/lib/chat/anthropicProvider.ts
//
// A constructor test checks what the object looks like right after it is
// created: which values it stores, which defaults it fills in, and when it
// refuses to be created. No network is involved.
import assert from "node:assert/strict";
import test from "node:test";
import {
  AnthropicProvider,
  DEFAULT_MAX_TOKENS,
  DEFAULT_MODEL,
  DEFAULT_TIMEOUT_MS,
} from "../src/lib/chat/anthropicProvider.ts";

test("stores the API key it is given", () => {
  const provider = new AnthropicProvider({ apiKey: "my-key" });

  assert.equal(provider.apiKey, "my-key");
});

test("uses the default model, max tokens and timeout when none are given", () => {
  const provider = new AnthropicProvider({ apiKey: "k" });

  assert.equal(provider.model, DEFAULT_MODEL);
  assert.equal(provider.maxTokens, DEFAULT_MAX_TOKENS);
  assert.equal(provider.timeoutMs, DEFAULT_TIMEOUT_MS);
});

test("the default max tokens and timeout have the expected values", () => {
  // Guards against someone changing a default by accident.
  assert.equal(DEFAULT_MAX_TOKENS, 400);
  assert.equal(DEFAULT_TIMEOUT_MS, 20_000);
});

test("custom model, max tokens and timeout override the defaults", () => {
  const provider = new AnthropicProvider({
    apiKey: "k",
    model: "my-model",
    maxTokens: 10,
    timeoutMs: 5,
  });

  assert.equal(provider.model, "my-model");
  assert.equal(provider.maxTokens, 10);
  assert.equal(provider.timeoutMs, 5);
});

test("throws a clear error when the API key is an empty string", () => {
  assert.throws(
    () => new AnthropicProvider({ apiKey: "" }),
    /An Anthropic API key is required\./,
  );
});

test("throws when the API key is missing entirely", () => {
  assert.throws(
    () => new AnthropicProvider({}),
    /An Anthropic API key is required\./,
  );
});