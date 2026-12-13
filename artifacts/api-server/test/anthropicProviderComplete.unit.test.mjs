import assert from "node:assert/strict";
import test from "node:test";
import { AnthropicProvider } from "../src/lib/chat/anthropicProvider.ts";

const request = { system: "Be helpful.", messages: [{ role: "user", content: "hi" }] };
const jsonResponse = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("trims whitespace around the reply", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    jsonResponse({ content: [{ type: "text", text: "  hello \n" }] }));
  const provider = new AnthropicProvider({ apiKey: "k" });
  assert.equal(await provider.complete(request), "hello");
});

test("sends the configured model and max_tokens", async (t) => {
  let body;
  t.mock.method(globalThis, "fetch", async (_url, init) => {
    body = JSON.parse(init.body);
    return jsonResponse({ content: [{ type: "text", text: "ok" }] });
  });
  await new AnthropicProvider({ apiKey: "k", model: "m", maxTokens: 10 }).complete(request);
  assert.equal(body.model, "m");
  assert.equal(body.max_tokens, 10);
});

test("throws 'no text' when the response has no content", async (t) => {
  t.mock.method(globalThis, "fetch", async () => jsonResponse({}));
  await assert.rejects(new AnthropicProvider({ apiKey: "k" }).complete(request), /no text/);
});

test("includes the HTTP status in the error", async (t) => {
  t.mock.method(globalThis, "fetch", async () => jsonResponse({}, 500));
  await assert.rejects(new AnthropicProvider({ apiKey: "k" }).complete(request), /\(500\)/);
});