import assert from "node:assert/strict";
import test from "node:test";
import { validateFeedback } from "../src/lib/feedback.ts";

const ratings = { overall: 5, organization: 4, venue: 1 };

test("keeps the ratings and trims the optional comments", () => {
  assert.deepEqual(validateFeedback({ ratings, wentWell: "  Mentors  ", improve: "   " }), {
    ok: true,
    value: { ratings, wentWell: "Mentors", improve: null },
  });
});

test("names every rating that is missing or out of range", () => {
  assert.deepEqual(validateFeedback(undefined).missing, ["overall", "organization", "venue"]);
  for (const bad of [0, 6, 2.5, "5", null]) {
    assert.deepEqual(validateFeedback({ ratings: { ...ratings, venue: bad } }).missing, ["venue"]);
  }
});

test("rejects comments that are too long or not text", () => {
  assert.equal(validateFeedback({ ratings, improve: "a".repeat(2000) }).ok, true);
  for (const improve of ["a".repeat(2001), 7, "a\0b"]) {
    const result = validateFeedback({ ratings, improve });
    assert.equal(result.ok, false);
    assert.equal("missing" in result, false);
  }
});
