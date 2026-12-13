// FR-18: unit tests for the event configuration checks. No database needed.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { shiftTime, validateEventConfig } from "../src/lib/eventConfig.ts";

const valid = {
  id: "builderwars-2027",
  name: "BuilderWars 2027",
  location: "Newlab Detroit",
  startsAt: "2027-11-13T10:00:00-05:00",
  endsAt: "2027-11-14T15:00:00-05:00",
};

const errorsFor = (overrides) => {
  const result = validateEventConfig({ ...valid, ...overrides });
  assert.equal(result.ok, false);
  return result.errors;
};

describe("validateEventConfig", () => {
  test("accepts a complete event and fills in defaults", () => {
    const result = validateEventConfig(valid);
    assert.equal(result.ok, true);
    assert.deepEqual(result.value, {
      id: "builderwars-2027",
      name: "BuilderWars 2027",
      location: "Newlab Detroit",
      startsAt: new Date("2027-11-13T15:00:00Z"),
      endsAt: new Date("2027-11-14T20:00:00Z"),
      registrationOpen: false,
      initialStatus: "pending",
      discordRoleId: null,
      discordChannelId: null,
    });
  });

  test("trims the name and location", () => {
    const result = validateEventConfig({ ...valid, name: "  BW  ", location: " Detroit " });
    assert.equal(result.value.name, "BW");
    assert.equal(result.value.location, "Detroit");
  });

  test("keeps the optional settings when they are valid", () => {
    const result = validateEventConfig({
      ...valid,
      registrationOpen: true,
      initialStatus: "waitlisted",
      discordRoleId: "123456789012345678",
      discordChannelId: "98765432109876543",
    });
    assert.equal(result.ok, true);
    assert.equal(result.value.registrationOpen, true);
    assert.equal(result.value.initialStatus, "waitlisted");
    assert.equal(result.value.discordRoleId, "123456789012345678");
    assert.equal(result.value.discordChannelId, "98765432109876543");
  });

  test("rejects event IDs that are not lowercase words joined by hyphens", () => {
    for (const id of ["", "bw", "BuilderWars-2027", "builder wars", "-bw-2027", "bw--2027", "bw_2027", "a".repeat(65)]) {
      assert.ok(errorsFor({ id }).some((e) => e.startsWith("Event ID")), JSON.stringify(id));
    }
    assert.equal(validateEventConfig({ ...valid, id: "a".repeat(64) }).ok, true);
  });

  test("requires a name and location within their limits", () => {
    assert.ok(errorsFor({ name: "   " }).some((e) => e.includes("event name")));
    assert.ok(errorsFor({ name: "x".repeat(121) }).some((e) => e.includes("event name")));
    assert.ok(errorsFor({ location: undefined }).some((e) => e.includes("location")));
  });

  test("rejects dates without a time zone or that are not real", () => {
    for (const startsAt of ["2027-11-13", "2027-11-13T10:00:00", "2027-02-30T10:00:00Z", "soon", 1700000000000]) {
      assert.ok(errorsFor({ startsAt }).includes("Enter a valid start date and time."), String(startsAt));
    }
  });

  test("rejects an event that ends before or when it starts", () => {
    assert.ok(errorsFor({ endsAt: valid.startsAt }).includes("The event must end after it starts."));
    assert.ok(errorsFor({ endsAt: "2027-11-12T10:00:00-05:00" }).includes("The event must end after it starts."));
  });

  test("rejects a declined initial status and non-boolean registration", () => {
    assert.ok(errorsFor({ initialStatus: "declined" }).some((e) => e.startsWith("Initial status")));
    assert.ok(errorsFor({ registrationOpen: "yes" }).some((e) => e.startsWith("Registration open")));
  });

  test("rejects Discord IDs that are not 17–20 digits", () => {
    assert.ok(errorsFor({ discordRoleId: "1234" }).includes("Enter a valid Discord role ID."));
    assert.ok(errorsFor({ discordChannelId: "<#123456789012345678>" }).includes("Enter a valid Discord channel ID."));
  });

  test("reports every problem at once, and handles non-objects", () => {
    assert.equal(validateEventConfig(null).errors.length, 5);
    assert.equal(validateEventConfig([]).ok, false);
    assert.equal(validateEventConfig("event").ok, false);
  });
});

describe("shiftTime", () => {
  test("moves a session by the same amount the event moved", () => {
    const from = new Date("2026-11-14T15:00:00Z");
    const to = new Date("2027-11-13T15:00:00Z");
    assert.deepEqual(
      shiftTime(new Date("2026-11-15T19:30:00Z"), from, to),
      new Date("2027-11-14T19:30:00Z"),
    );
  });

  test("leaves the time unchanged when the event does not move", () => {
    const at = new Date("2026-11-14T18:00:00Z");
    assert.deepEqual(shiftTime(at, at, at), at);
  });
});
