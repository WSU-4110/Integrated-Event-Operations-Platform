// FR-18: unit tests for the event configuration checks. No database needed.
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  itemsOutsideEvent,
  shiftTime,
  validateEventConfig,
  validateEventUpdate,
} from "../src/lib/eventConfig.ts";

const valid = {
  id: "builderwars-2027",
  name: "BuilderWars 2027",
  location: "Newlab Detroit",
  startsAt: "2027-11-13T10:00:00-05:00",
  endsAt: "2027-11-14T15:00:00-05:00",
  registrationOpen: true,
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
      registrationOpen: true,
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
      registrationOpen: false,
      initialStatus: "waitlisted",
      discordRoleId: "123456789012345678",
      discordChannelId: "98765432109876543",
    });
    assert.equal(result.ok, true);
    assert.equal(result.value.registrationOpen, false);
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
    assert.ok(errorsFor({ registrationOpen: "yes" }).some((e) => e.startsWith("Choose whether registration")));
  });

  test("requires registrationOpen instead of quietly closing registration", () => {
    const errors = errorsFor({ registrationOpen: undefined });
    assert.ok(errors.includes("Choose whether registration is open (true or false)."));
    assert.equal(validateEventConfig({ ...valid, registrationOpen: null }).ok, false);
  });

  test("rejects Discord IDs that are not 17–20 digits", () => {
    assert.ok(errorsFor({ discordRoleId: "1234" }).includes("Enter a valid Discord role ID."));
    assert.ok(errorsFor({ discordChannelId: "<#123456789012345678>" }).includes("Enter a valid Discord channel ID."));
  });

  test("reports every problem at once, and handles non-objects", () => {
    assert.equal(validateEventConfig(null).errors.length, 6);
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

describe("validateEventUpdate", () => {
  const saved = {
    id: "builderwars-2027",
    name: "BuilderWars 2027",
    location: "Newlab Detroit",
    startsAt: new Date("2027-11-13T15:00:00Z"),
    endsAt: new Date("2027-11-14T20:00:00Z"),
    registrationOpen: false,
    initialStatus: "pending",
    discordRoleId: null,
    discordChannelId: null,
    createdAt: new Date("2026-12-13T00:00:00Z"),
    updatedAt: new Date("2026-12-13T00:00:00Z"),
  };

  test("changes only the fields sent and keeps the rest", () => {
    const result = validateEventUpdate(saved, {
      name: "BuilderWars 2027: Spring",
      discordRoleId: "123456789012345678",
    });
    assert.equal(result.ok, true);
    assert.equal(result.value.name, "BuilderWars 2027: Spring");
    assert.equal(result.value.discordRoleId, "123456789012345678");
    assert.equal(result.value.location, "Newlab Detroit");
    assert.deepEqual(result.value.startsAt, saved.startsAt);
    assert.equal(result.value.registrationOpen, false);
  });

  test("can still just open or close registration", () => {
    const result = validateEventUpdate(saved, { registrationOpen: true });
    assert.equal(result.ok, true);
    assert.equal(result.value.registrationOpen, true);
  });

  test("checks the merged event, so a new end date can't come before the start", () => {
    const result = validateEventUpdate(saved, { endsAt: "2027-11-12T10:00:00-05:00" });
    assert.equal(result.ok, false);
    assert.ok(result.errors.includes("The event must end after it starts."));
  });

  test("refuses to change the event ID", () => {
    assert.deepEqual(validateEventUpdate(saved, { id: "builderwars-2028" }), {
      ok: false,
      errors: ["The event ID can't be changed."],
    });
    assert.equal(validateEventUpdate(saved, { id: saved.id, name: "BW" }).ok, true);
  });

  test("needs at least one field it knows", () => {
    for (const body of [{}, null, { createdAt: "2027-01-01T00:00:00Z" }]) {
      assert.deepEqual(validateEventUpdate(saved, body).errors, [
        "Send at least one field to change.",
      ]);
    }
  });

  test("can clear a Discord ID", () => {
    const linked = { ...saved, discordChannelId: "98765432109876543" };
    assert.equal(validateEventUpdate(linked, { discordChannelId: null }).value.discordChannelId, null);
  });
});

describe("itemsOutsideEvent", () => {
  const from = new Date("2026-11-14T15:00:00Z");
  const item = (title, start, end) => ({ title, startTime: new Date(start), endTime: new Date(end) });
  const schedule = [
    item("Opening", "2026-11-14T15:00:00Z", "2026-11-14T16:00:00Z"),
    item("Judging", "2026-11-15T18:00:00Z", "2026-11-15T20:00:00Z"),
  ];

  test("finds nothing when the new event is as long as the old one", () => {
    const event = { startsAt: new Date("2027-11-13T15:00:00Z"), endsAt: new Date("2027-11-14T20:00:00Z") };
    assert.deepEqual(itemsOutsideEvent(schedule, from, event), []);
  });

  test("names the items that would end after a shorter event ends", () => {
    const event = { startsAt: new Date("2027-11-13T15:00:00Z"), endsAt: new Date("2027-11-14T12:00:00Z") };
    assert.deepEqual(itemsOutsideEvent(schedule, from, event), ["Judging"]);
  });

  test("names items that started before the old event did", () => {
    const early = [item("Doors open", "2026-11-14T14:00:00Z", "2026-11-14T15:30:00Z")];
    const event = { startsAt: new Date("2027-11-13T15:00:00Z"), endsAt: new Date("2027-11-14T20:00:00Z") };
    assert.deepEqual(itemsOutsideEvent(early, from, event), ["Doors open"]);
  });
});
