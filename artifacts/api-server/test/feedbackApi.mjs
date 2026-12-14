import { before, beforeEach, after, describe, test } from "node:test";
import assert from "node:assert/strict";
import pg from "pg";

export function feedbackTests({ getBase, call, databaseUrl, admin }) {
  describe("FR-15 post-event feedback", () => {
    let client;
    const run = `fr15-${Date.now().toString(36)}`;
    const email = `${run}@wayne.edu`;
    const attendee = { Cookie: `sid=${run}` };
    const answers = { ratings: { overall: 5, organization: 4, venue: 3 } };
    const send = (body, headers = attendee) => call(getBase(), "POST", "/feedback", body, headers);
    const organizer = (method, path, body) =>
      call(getBase(), method, `/admin/feedback/${path}`, body, admin);
    const setOpen = (open) => organizer("PUT", "period", { open });
    const reopen = () => organizer("POST", "reopen", { email });
    const update = (column, value) =>
      client.query(`update registrations set ${column} = $1 where email = $2`, [value, email]);
    const get = () => call(getBase(), "GET", "/feedback", undefined, attendee);
    const state = async () => JSON.parse((await get()).text).state;

    before(async () => {
      client = new pg.Client({ connectionString: databaseUrl });
      await client.connect();
      await client.query("insert into users (id, email) values ($1, $2)", [run, email]);
      const session = { user: { id: run, name: null, profileImage: null, roles: [] } };
      await client.query("insert into sessions (sid, sess, expire) values ($1, $2, $3)", [
        run,
        JSON.stringify(session),
        new Date(Date.now() + 3_600_000).toISOString(),
      ]);
      await client.query(
        `insert into registrations (name, email, school, class_standing, experience_level)
         values ('Feedback Tester', $1, 'Wayne State', 'junior', 'beginner')`,
        [email],
      );
    });

    after(async () => {
      if (!client) return;
      await client.query("delete from registrations where email = $1", [email]);
      await client.query("delete from sessions where sid = $1", [run]);
      await client.query("delete from users where id = $1", [run]);
      await client.end();
    });

    // Every test starts checked in, active, unanswered and with feedback closed.
    beforeEach(async () => {
      await update("checked_in_at", new Date());
      await update("status", "pending");
      await client.query(
        `delete from feedback_responses where registration_id in
         (select id from registrations where email = $1)`,
        [email],
      );
      await setOpen(false);
    });

    test("only signed-in, checked-in attendees get in", async () => {
      assert.equal((await send(answers, {})).status, 401);
      await update("checked_in_at", null);
      assert.equal((await get()).status, 403);
      assert.equal((await send(answers)).status, 403);
    });

    test("removed and waitlisted people are refused even if checked in", async () => {
      await setOpen(true);
      for (const status of ["declined", "waitlisted"]) {
        await update("status", status);
        assert.equal((await get()).status, 403);
        assert.equal((await send(answers)).status, 403);
      }
    });

    test("GET reports closed, open, submitted and open again after a reopen", async () => {
      assert.equal(await state(), "closed");
      await setOpen(true);
      assert.equal(await state(), "open");
      await send(answers);
      assert.equal(await state(), "submitted");
      await reopen();
      assert.equal(await state(), "open");
    });

    test("takes one response each, unless an organizer reopens it", async () => {
      await setOpen(true);
      const missing = await send({ ratings: { overall: 5 } });
      assert.equal(missing.status, 400);
      assert.deepEqual(JSON.parse(missing.text).missing, ["organization", "venue"]);
      assert.equal((await send(answers)).status, 201);
      assert.equal((await send(answers)).status, 409);
      assert.equal((await reopen()).status, 200);
      assert.equal((await send({ ...answers, improve: "Food" })).status, 201);
      assert.equal((await send(answers)).status, 409);
      const { rows } = await client.query(
        `select improve from feedback_responses f
         join registrations r on r.id = f.registration_id where r.email = $1`,
        [email],
      );
      assert.deepEqual(rows, [{ improve: "Food" }]);
    });

    test("while closed, refuses both responses and reopening", async () => {
      assert.equal((await send(answers)).status, 409);
      await setOpen(true);
      await send(answers);
      await setOpen(false);
      assert.equal((await reopen()).status, 409);
      await setOpen(true);
      assert.equal(await state(), "submitted");
    });
  });
}
