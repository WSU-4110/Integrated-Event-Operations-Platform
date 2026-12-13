// Unit tests for the organizer route helpers in src/lib/adminHelpers.ts.
// Each describe block covers one method; none touch the database or network.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  csvCell,
  discordStatus,
  isDiscordUnavailable,
  isUniqueViolation,
  normalizeDiscordUsername,
  parseId,
} from "../src/lib/adminHelpers.ts";

// Unit Test 1: parseId
describe("parseId", () => {
  test("accepts positive whole numbers", () => {
    assert.equal(parseId("1"), 1);
    assert.equal(parseId("42"), 42);
    assert.equal(parseId(String(Number.MAX_SAFE_INTEGER)), Number.MAX_SAFE_INTEGER);
  });

  test("accepts leading zeros as the same ID", () => {
    assert.equal(parseId("007"), 7);
  });

  test("rejects zero and negative numbers", () => {
    assert.equal(parseId("0"), null);
    assert.equal(parseId("-1"), null);
  });

  test("rejects decimals, exponents, and signs", () => {
    for (const raw of ["1.5", "1e3", "+5", "0x10"]) {
      assert.equal(parseId(raw), null, raw);
    }
  });

  test("rejects empty, whitespace, and non-numeric input", () => {
    for (const raw of ["", " ", " 5", "5 ", "abc", "12abc"]) {
      assert.equal(parseId(raw), null, JSON.stringify(raw));
    }
  });

  test("rejects numbers too large to be exact", () => {
    assert.equal(parseId("9007199254740992"), null);
    assert.equal(parseId("99999999999999999999"), null);
  });
});

// Unit Test 2: normalizeDiscordUsername
describe("normalizeDiscordUsername", () => {
  test("returns a valid username unchanged", () => {
    assert.equal(normalizeDiscordUsername("builder_01"), "builder_01");
    assert.equal(normalizeDiscordUsername("ada.lovelace"), "ada.lovelace");
  });

  test("trims spaces and lowercases", () => {
    assert.equal(normalizeDiscordUsername("  Ada_Lovelace  "), "ada_lovelace");
  });

  test("strips a leading @ and an old #1234 tag", () => {
    assert.equal(normalizeDiscordUsername("@builder"), "builder");
    assert.equal(normalizeDiscordUsername("builder#1234"), "builder");
    assert.equal(normalizeDiscordUsername("@Builder#7"), "builder");
  });

  test("enforces the 2 to 32 character length", () => {
    assert.equal(normalizeDiscordUsername("ab"), "ab");
    assert.equal(normalizeDiscordUsername("a"), null);
    assert.equal(normalizeDiscordUsername("a".repeat(32)), "a".repeat(32));
    assert.equal(normalizeDiscordUsername("a".repeat(33)), null);
  });

  test("rejects two periods in a row", () => {
    assert.equal(normalizeDiscordUsername("ada..lovelace"), null);
    assert.equal(normalizeDiscordUsername("a.d.a"), "a.d.a");
  });

  test("rejects characters Discord does not allow", () => {
    for (const input of ["ada lovelace", "ada-lovelace", "ada!", "émile", ""]) {
      assert.equal(normalizeDiscordUsername(input), null, JSON.stringify(input));
    }
  });
});

// Unit Test 3: csvCell
describe("csvCell", () => {
  test("turns null and undefined into an empty cell", () => {
    assert.equal(csvCell(null), "");
    assert.equal(csvCell(undefined), "");
  });

  test("leaves plain text and numbers as they are", () => {
    assert.equal(csvCell("Ada Lovelace"), "Ada Lovelace");
    assert.equal(csvCell(42), "42");
    assert.equal(csvCell(0), "0");
  });

  test("writes dates as ISO 8601", () => {
    assert.equal(
      csvCell(new Date("2026-11-14T15:00:00Z")),
      "2026-11-14T15:00:00.000Z",
    );
  });

  test("quotes commas and newlines, and doubles quotes", () => {
    assert.equal(csvCell("Detroit, MI"), '"Detroit, MI"');
    assert.equal(csvCell("line 1\nline 2"), '"line 1\nline 2"');
    assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  });

  test("neutralizes values that a spreadsheet would run as formulas", () => {
    assert.equal(csvCell("=SUM(A1:A2)"), "'=SUM(A1:A2)");
    assert.equal(csvCell("+1"), "'+1");
    assert.equal(csvCell("-1"), "'-1");
    assert.equal(csvCell("@cmd"), "'@cmd");
    assert.equal(csvCell("\tx"), "'\tx");
  });

  test("neutralizes a formula and quotes it when it has a comma", () => {
    assert.equal(csvCell('=HYPERLINK("x",1)'), `"'=HYPERLINK(""x"",1)"`);
  });

  test("treats negative numbers as text that could be a formula", () => {
    assert.equal(csvCell(-5), "'-5");
  });
});

// Unit Test 4: isUniqueViolation
describe("isUniqueViolation", () => {
  test("is true for Postgres code 23505 on the error", () => {
    assert.equal(isUniqueViolation({ code: "23505" }), true);
  });

  test("is true when 23505 is on the wrapped cause", () => {
    assert.equal(isUniqueViolation({ cause: { code: "23505" } }), true);
  });

  test("prefers the error's own code over its cause", () => {
    assert.equal(isUniqueViolation({ code: "23503", cause: { code: "23505" } }), false);
  });

  test("is false for other codes", () => {
    for (const code of ["23503", "42501", "2350", ""]) {
      assert.equal(isUniqueViolation({ code }), false, code);
    }
  });

  test("is false for values that are not errors", () => {
    for (const err of [null, undefined, "23505", 23505, {}, new Error("boom")]) {
      assert.equal(isUniqueViolation(err), false);
    }
  });
});

// Unit Test 5: isDiscordUnavailable
describe("isDiscordUnavailable", () => {
  test("is true for permission denied and missing table or schema", () => {
    for (const code of ["42501", "42P01", "3F000"]) {
      assert.equal(isDiscordUnavailable({ code }), true, code);
    }
  });

  test("is true when the code is on the wrapped cause", () => {
    assert.equal(isDiscordUnavailable({ cause: { code: "42P01" } }), true);
  });

  test("is false for other database errors", () => {
    for (const code of ["23505", "57P01", "08006"]) {
      assert.equal(isDiscordUnavailable({ code }), false, code);
    }
  });

  test("is false for values that are not errors", () => {
    for (const err of [null, undefined, {}, "42501", new Error("timeout")]) {
      assert.equal(isDiscordUnavailable(err), false);
    }
  });
});

// Unit Test 6: discordStatus
describe("discordStatus", () => {
  const linkedAt = new Date("2026-11-14T16:30:00Z");
  const links = new Map([
    [1, { active: true, linkedAt }],
    [2, { active: false, linkedAt }],
  ]);

  test("is unknown when the bot's records can't be read", () => {
    assert.deepEqual(discordStatus(1, null), { status: "unknown", verifiedAt: null });
  });

  test("is verified for an active link, with its time", () => {
    assert.deepEqual(discordStatus(1, links), { status: "verified", verifiedAt: linkedAt });
  });

  test("is removed for an inactive link, keeping its time", () => {
    assert.deepEqual(discordStatus(2, links), { status: "removed", verifiedAt: linkedAt });
  });

  test("is not_verified when the registration has no link", () => {
    assert.deepEqual(discordStatus(3, links), { status: "not_verified", verifiedAt: null });
    assert.deepEqual(discordStatus(1, new Map()), { status: "not_verified", verifiedAt: null });
  });
});
