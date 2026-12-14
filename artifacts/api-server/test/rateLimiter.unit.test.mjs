import assert from "node:assert/strict";
import test from "node:test";
import { createRateLimiter } from "../src/lib/chat/rateLimiter.ts";

test("a blocked request does not extend the window", () => {
  let time = 0;
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time });
  assert.equal(limiter.allow("a"), true);
  time = 500;
  assert.equal(limiter.allow("a"), false);
  time = 1000;
  assert.equal(limiter.allow("a"), true);
});

test("works without a custom clock", () => {
  const limiter = createRateLimiter({ limit: 2, windowMs: 60_000 });
  assert.deepEqual([limiter.allow("a"), limiter.allow("a"), limiter.allow("a")], [true, true, false]);
});

test("cleanup keeps windows that have not expired", () => {
  let time = 0;
  const limiter = createRateLimiter({ limit: 1, windowMs: 1000, now: () => time });
  for (let i = 0; i < 10_001; i++) limiter.allow(`key${i}`);
  time = 500;
  assert.equal(limiter.allow("key0"), false);
});