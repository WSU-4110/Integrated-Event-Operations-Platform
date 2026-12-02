import assert from "node:assert/strict";
import test from "node:test";
import { ChatService } from "../src/lib/chat/chatService.ts";

const messages = [{ role: "user", content: "hi" }];
const makeService = (complete, onError) =>
  new ChatService({ provider: { complete }, systemPrompt: "S", fallbackReply: "FALLBACK", onError });

test("returns the fallback when the provider throws right away", async () => {
  const service = makeService(() => {
    throw new Error("fail");
  });
  assert.deepEqual(await service.answer(messages), { reply: "FALLBACK", fallback: true });
});

test("works again on the next call after a failure", async () => {
  let calls = 0;
  const service = makeService(async () => {
    if (++calls === 1) throw new Error("fail");
    return "ok";
  });
  await service.answer(messages);
  assert.deepEqual(await service.answer(messages), { reply: "ok", fallback: false });
});

test("calls onError once for each failed request", async () => {
  const errors = [];
  const service = makeService(async () => { throw new Error("fail"); }, (e) => errors.push(e));
  await service.answer(messages);
  await service.answer(messages);
  assert.equal(errors.length, 2);
});