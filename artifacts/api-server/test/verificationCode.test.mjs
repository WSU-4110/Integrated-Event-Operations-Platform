import assert from "node:assert/strict";
import test from "node:test";
import { createHash } from "node:crypto";

import {
  generateVerificationCode,
  normalizeVerificationCode,
  hashVerificationCode,
  invalidateVerificationCodes,
} from "../src/lib/verificationCode.ts";

// Unit Test 1: Generate verification code
test("generateVerificationCode produces valid codes", () => {
  for (let i = 0; i < 100; i++) {
    const code = generateVerificationCode();

    assert.equal(code.length, 9);
    assert.match(
      code,
      /^[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}-[ABCDEFGHJKMNPQRSTUVWXYZ23456789]{4}$/
    );
  }
});

// Unit Test 2: Normalize verification code
test("normalizeVerificationCode removes spaces and dashes", () => {
  assert.equal(normalizeVerificationCode("abcd-efgh"), "ABCDEFGH");
  assert.equal(normalizeVerificationCode(" AB CD-EF GH "), "ABCDEFGH");
  assert.equal(normalizeVerificationCode("ABCDEFGH"), "ABCDEFGH");
  assert.equal(normalizeVerificationCode(""), "");
});

// Unit Test 3: Hash verification code
test("hashVerificationCode produces consistent SHA-256 hashes", () => {
  const expected = createHash("sha256")
    .update("ABCDEFGH")
    .digest("hex");

  assert.equal(hashVerificationCode("ABCD-EFGH"), expected);
  assert.equal(hashVerificationCode("abcd efgh"), expected);
  assert.equal(expected.length, 64);

  assert.notEqual(
    hashVerificationCode("ABCD-EFGH"),
    hashVerificationCode("ABCD-EFGJ")
  );
});

// Unit Test 4: Invalidate verification codes
test("invalidateVerificationCodes updates outstanding codes", async () => {
  let updateCalled = false;
  let whereCalled = false;
  let updatedValues;

  const mockExecutor = {
    update() {
      updateCalled = true;

      return {
        set(values) {
          updatedValues = values;

          return {
            async where(condition) {
              whereCalled = true;
              assert.ok(condition);
            },
          };
        },
      };
    },
  };

  await invalidateVerificationCodes(1, mockExecutor);

  assert.equal(updateCalled, true);
  assert.equal(whereCalled, true);
  assert.ok(updatedValues.invalidatedAt instanceof Date);
});
