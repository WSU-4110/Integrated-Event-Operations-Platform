import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

// FR-18 against the built server and a real database. Closing registration
// changes the shared builderwars-2026 row, so every test that does it puts the
// row back (deletes it) before finishing.
export function eventTests({ getBase, call, databaseUrl, admin }) {
  describe("FR-18 event configuration", () => {
    let client;
    const run = Date.now().toString(36);
    const id = (name) => `fr18-${run}-${name}`;
    const event = (name, overrides = {}) => ({
      id: id(name),
      name: `FR-18 ${name}`,
      location: "Newlab Detroit",
      startsAt: "2027-11-13T10:00:00-05:00",
      endsAt: "2027-11-14T15:00:00-05:00",
      registrationOpen: true,
      ...overrides,
    });
    const signUp = (email) => ({
      name: "FR-18 Person",
      email,
      school: "Wayne State",
      class_standing: "junior",
      experience_level: "beginner",
      discord_username: `fr18${run}`,
      team_status: "solo",
    });

    before(async () => {
      client = new pg.Client({ connectionString: databaseUrl });
      await client.connect();
    });

    after(async () => {
      if (!client) return;
      await client.query("delete from events where id = 'builderwars-2026' or id like $1", [`fr18-${run}-%`]);
      await client.query("delete from event_schedule where event_id like $1", [`fr18-${run}-%`]);
      await client.query("delete from registrations where email like $1", [`fr18-${run}-%`]);
      await client.end();
    });

    test("registrationOpen is required when creating an event", async () => {
      const { registrationOpen: _omit, ...body } = event("no-open");
      const res = await call(getBase(), "POST", "/admin/events", body, admin);
      assert.equal(res.status, 400);
      assert.match(JSON.parse(res.text).error, /Choose whether registration is open/);
    });

    test("PATCH can fix the name, dates and Discord IDs, but not the ID", async () => {
      const created = await call(getBase(), "POST", "/admin/events", event("edit"), admin);
      assert.equal(created.status, 201);

      const res = await call(getBase(), "PATCH", `/admin/events/${id("edit")}`, {
        name: "FR-18 edited",
        endsAt: "2027-11-14T18:00:00-05:00",
        discordRoleId: "123456789012345678",
      }, admin);
      assert.equal(res.status, 200);
      const saved = JSON.parse(res.text);
      assert.equal(saved.name, "FR-18 edited");
      assert.equal(saved.location, "Newlab Detroit");
      assert.equal(new Date(saved.endsAt).toISOString(), "2027-11-14T23:00:00.000Z");
      assert.equal(saved.discordRoleId, "123456789012345678");

      const renamed = await call(getBase(), "PATCH", `/admin/events/${id("edit")}`, { id: id("other") }, admin);
      assert.equal(renamed.status, 400);
      const missing = await call(getBase(), "PATCH", `/admin/events/${id("nope")}`, { name: "x" }, admin);
      assert.equal(missing.status, 404);
    });

    test("copying into a shorter event names the sessions that wouldn't fit", async () => {
      assert.equal((await call(getBase(), "POST", "/admin/events", event("source"), admin)).status, 201);
      await client.query(
        `insert into event_schedule (event_id, title, location, start_time, end_time)
         values ($1, 'Opening', 'Main stage', '2027-11-13T15:00:00Z', '2027-11-13T16:00:00Z'),
                ($1, 'Judging', 'Main stage', '2027-11-14T18:00:00Z', '2027-11-14T20:00:00Z')`,
        [id("source")],
      );

      const short = event("short", {
        startsAt: "2028-11-11T10:00:00-05:00",
        endsAt: "2028-11-11T22:00:00-05:00",
      });
      const refused = await call(getBase(), "POST", `/admin/events/${id("source")}/copy`, short, admin);
      assert.equal(refused.status, 400);
      assert.deepEqual(JSON.parse(refused.text).outsideEvent, ["Judging"]);
      const { rows } = await client.query("select 1 from events where id = $1", [id("short")]);
      assert.equal(rows.length, 0);

      const long = event("long", {
        startsAt: "2028-11-11T10:00:00-05:00",
        endsAt: "2028-11-12T15:00:00-05:00",
      });
      const copied = await call(getBase(), "POST", `/admin/events/${id("source")}/copy`, long, admin);
      assert.equal(copied.status, 201);
      assert.deepEqual(JSON.parse(copied.text).copied, { content: 0, schedule: 2 });
    });

    test("the database refuses an initial status the API wouldn't accept", async () => {
      await assert.rejects(
        client.query(
          `insert into events (id, name, location, starts_at, ends_at, initial_status)
           values ($1, 'Bad', 'Detroit', now(), now() + interval '1 day', 'declined')`,
          [id("bad-status")],
        ),
        /events_initial_status_check/,
      );
    });

    test("closed registration blocks new sign-ups but lets the waitlist finish", async () => {
      const waitlisted = `fr18-${run}-waitlist@wayne.edu`;
      await client.query(
        `insert into registrations (name, email, school, class_standing, experience_level, status, source)
         values ('FR-18 Waitlist', $1, 'Wayne State', 'junior', 'beginner', 'waitlisted', 'waitlist')`,
        [waitlisted],
      );
      await client.query(
        `insert into events (id, name, location, starts_at, ends_at, registration_open)
         values ('builderwars-2026', 'BuilderWars', 'Newlab Detroit',
                 '2026-11-14T10:00:00-05:00', '2026-11-15T15:00:00-05:00', false)`,
      );
      try {
        const fresh = await call(getBase(), "POST", "/registrations", signUp(`fr18-${run}-new@wayne.edu`));
        assert.equal(fresh.status, 403);
        assert.match(JSON.parse(fresh.text).error, /closed/);

        const completed = await call(getBase(), "POST", "/registrations", signUp(waitlisted));
        assert.equal(completed.status, 201);
        assert.equal(JSON.parse(completed.text).status, "waitlisted");
        const { rows } = await client.query(
          "select discord_username from registrations where email = $1",
          [waitlisted],
        );
        assert.equal(rows[0].discord_username, `fr18${run}`);
      } finally {
        await client.query("delete from events where id = 'builderwars-2026'");
      }
    });

    test("a sign-up starts in the configured status when registration is open", async () => {
      await client.query(
        `insert into events (id, name, location, starts_at, ends_at, registration_open, initial_status)
         values ('builderwars-2026', 'BuilderWars', 'Newlab Detroit',
                 '2026-11-14T10:00:00-05:00', '2026-11-15T15:00:00-05:00', true, 'waitlisted')`,
      );
      try {
        const res = await call(getBase(), "POST", "/registrations", signUp(`fr18-${run}-wl@wayne.edu`));
        assert.equal(res.status, 201);
        assert.equal(JSON.parse(res.text).status, "waitlisted");
      } finally {
        await client.query("delete from events where id = 'builderwars-2026'");
      }
    });
  });
}
