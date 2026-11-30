import assert from "node:assert/strict";
import test from "node:test";

import {
  getSessionId,
  clearSession,
} from "../src/lib/auth.ts";

// Unit Test 5: Retrieve session ID
test("getSessionId retrieves the correct session ID", () => {
  const bearerRequest = {
    headers: {
      authorization: "Bearer test-session-123",
    },
    cookies: {
      sid: "cookie-session",
    },
  };

  assert.equal(
    getSessionId(bearerRequest),
    "test-session-123"
  );

  const cookieRequest = {
    headers: {},
    cookies: {
      sid: "cookie-session",
    },
  };

  assert.equal(
    getSessionId(cookieRequest),
    "cookie-session"
  );

  assert.equal(
    getSessionId({ headers: {}, cookies: {} }),
    undefined
  );

  assert.equal(
    getSessionId({ headers: {} }),
    undefined
  );
});

// Unit Test 6: Clear session cookie
test("clearSession removes the session cookie", async () => {
  let clearedCookie;
  let cookieOptions;
  let callCount = 0;

  const mockResponse = {
    clearCookie(name, options) {
      clearedCookie = name;
      cookieOptions = options;
      callCount++;
    },
  };

  await clearSession(mockResponse);

  assert.equal(clearedCookie, "sid");
  assert.deepEqual(cookieOptions, { path: "/" });
  assert.equal(callCount, 1);
});
