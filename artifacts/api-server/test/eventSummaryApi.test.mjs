import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";
import pg from "pg";

if (!process.env.TEST_DATABASE_URL)
  throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL instance.");
const databaseName = `fr17_${process.pid}_${Date.now()}`;
const databaseUrl = new URL(process.env.TEST_DATABASE_URL);
databaseUrl.pathname = `/${databaseName}`;
const control = new pg.Client({
  connectionString: process.env.TEST_DATABASE_URL,
});
let client,
  child,
  base,
  created = false;
const eventId = "builderwars-2026";
const admin = { Cookie: "sid=fr17-admin" };
const user = { Cookie: "sid=fr17-user" };
const personIds = [];
async function request(path = "?format=json", options = {}) {
  return fetch(`${base}/admin/summary${path}`, {
    ...options,
    headers: { ...admin, ...options.headers },
  });
}
async function summary() {
  const res = await request();
  assert.equal(res.status, 200);
  return res.json();
}
const metrics = (data) =>
  Object.fromEntries(data.metrics.map((row) => [row.label, row.value]));
async function replace(responses, expectedVersion, headers = {}) {
  return request("/feedback", {
    method: "PUT",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify({ expectedVersion, responses }),
  });
}

before(async () => {
  await control.connect();
  await control.query(`CREATE DATABASE "${databaseName}"`);
  created = true;
  client = new pg.Client({ connectionString: databaseUrl.href });
  await client.connect();
  const port = 23000 + Math.floor(Math.random() * 10000);
  base = `http://127.0.0.1:${port}/api`;
  child = spawn(
    process.execPath,
    [fileURLToPath(new URL("../dist/index.mjs", import.meta.url))],
    {
      env: {
        ...process.env,
        DATABASE_URL: databaseUrl.href,
        PORT: String(port),
        RUN_MIGRATIONS: "true",
        ADMIN_EMAILS: "fr17-admin@example.com",
        RESEND_API_KEY: "",
        CANONICAL_HOST: "",
        NODE_ENV: "production",
        LOG_LEVEL: "error",
      },
      stdio: ["ignore", "ignore", "inherit"],
    },
  );
  let ready = false;
  for (let i = 0; i < 100; i++) {
    try {
      if ((await fetch(`${base}/healthz`)).ok) {
        ready = true;
        break;
      }
    } catch {}
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  assert.ok(ready, "test server starts and applies migrations");
  for (const [id, email, sid] of [
    ["fr17-organizer", "fr17-admin@example.com", "fr17-admin"],
    ["fr17-participant", "PRIVATE_EMAIL@example.edu", "fr17-user"],
  ]) {
    await client.query("insert into users (id,email) values ($1,$2)", [
      id,
      email,
    ]);
    await client.query(
      "insert into sessions (sid,sess,expire) values ($1,$2,$3)",
      [
        sid,
        JSON.stringify({
          user: { id, name: null, profileImage: null, roles: [] },
        }),
        new Date(Date.now() + 3600000).toISOString(),
      ],
    );
  }
});

after(async () => {
  if (child && child.exitCode === null) {
    await new Promise((resolve) => {
      child.once("exit", resolve);
      child.kill();
    });
  }
  if (client) await client.end();
  if (created)
    await control.query(`DROP DATABASE "${databaseName}" WITH (FORCE)`);
  await control.end();
});

test("FR-17 summary, downloads, assets and imports require organizer access", async () => {
  for (const headers of [{ Cookie: "" }, user]) {
    const expected = headers.Cookie ? 403 : 401;
    for (const path of ["?format=json", "?format=csv", "", "/assets.js"])
      assert.equal((await request(path, { headers })).status, expected);
    assert.equal((await replace([], null, headers)).status, expected);
  }
});
test("FR-17 empty registration source returns zero while missing feedback and Discord return null", async () => {
  const m = metrics(await summary());
  assert.equal(m.Registrations, 0);
  assert.equal(m.Attendance, 0);
  assert.equal(m["Discord verified"], null);
  assert.equal(m["Feedback responses"], null);
  assert.equal(m["Average approved rating (1–5)"], null);
});
test("FR-17 calculates event-scoped totals and current attendance", async () => {
  for (const [event, status, checked] of [
    [eventId, "pending", true],
    [eventId, "approved", true],
    [eventId, "approved", false],
    [eventId, "declined", false],
    [eventId, "waitlisted", false],
    ["other-event", "approved", true],
  ]) {
    const row = await client.query(
      "insert into registrations(event_id,name,email,school,class_standing,experience_level,status,checked_in_at) values($1,'PRIVATE_NAME',$2,'Test','junior','beginner',$3,$4) returning id",
      [
        event,
        `PRIVATE-${personIds.length}@example.edu`,
        status,
        checked ? new Date() : null,
      ],
    );
    personIds.push(row.rows[0].id);
  }
  let m = metrics(await summary());
  assert.equal(m.Registrations, 5);
  assert.equal(m["Approved registrations"], 2);
  assert.equal(m["Active access"], 3);
  assert.equal(m.Attendance, 2);
  await client.query(
    "update registrations set checked_in_at=null where id=$1",
    [personIds[0]],
  );
  m = metrics(await summary());
  assert.equal(m.Attendance, 1);
});
test("FR-17 Discord joins cannot double-count registrations or include other events", async () => {
  await client.query(
    "create schema discord_bot; create table discord_bot.participant_links(id serial primary key,registration_id integer,active boolean)",
  );
  for (const [index, active] of [
    [0, true],
    [0, true],
    [1, false],
    [5, true],
  ])
    await client.query(
      "insert into discord_bot.participant_links(registration_id,active) values($1,$2)",
      [personIds[index], active],
    );
  assert.equal(metrics(await summary())["Discord verified"], 1);
});
test("FR-17 computes feedback totals and averages only approved numeric ratings", async () => {
  assert.equal(
    (
      await replace(
        [
          { rating: 5, approvedForReporting: true },
          { rating: 3, approvedForReporting: true },
          { rating: 1 },
          { rating: null, approvedForReporting: true },
        ],
        null,
      )
    ).status,
    200,
  );
  const data = await summary(),
    m = metrics(data);
  assert.equal(data.feedbackVersion, 1);
  assert.equal(m["Feedback responses"], 4);
  assert.equal(m["Approved rated responses"], 2);
  assert.equal(m["Average approved rating (1–5)"], 4);
  await client.query(
    "insert into event_feedback_datasets(event_id,updated_by) values('other-event','test'); insert into event_feedback(event_id,rating,approved_for_reporting) values('other-event',1,true)",
  );
  assert.equal(metrics(await summary())["Feedback responses"], 4);
});
test("FR-17 CSV, HTML and JSON never disclose participant identifiers or written feedback", async () => {
  for (const format of ["json", "csv", "html"]) {
    const response = await request(`?format=${format}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get("cache-control"), "no-store");
    const body = await response.text();
    for (const identifier of [
      "PRIVATE_NAME",
      "PRIVATE_EMAIL",
      "PRIVATE-",
      "fr17-organizer",
    ])
      assert.ok(!body.includes(identifier));
    if (format === "csv") {
      assert.ok(
        response.headers.get("content-disposition").includes("attachment"),
      );
      assert.ok(body.includes('"Feedback responses","4"'));
    }
    if (format === "html") {
      assert.ok(body.includes("@media print"));
      assert.ok(body.includes("Print summary"));
      assert.ok(
        response.headers
          .get("content-security-policy")
          .includes("script-src 'self'"),
      );
    }
  }
});
test("FR-17 rejects malformed inputs, identifiers, stale versions, foreign origins and invalid formats", async () => {
  assert.equal((await request("?format=invalid")).status, 400);
  assert.equal((await request("?format=json&format=csv")).status, 400);
  assert.equal((await replace([{ rating: 6 }], 1)).status, 400);
  assert.equal(
    (await replace([{ rating: 4, email: "PRIVATE_EMAIL" }], 1)).status,
    400,
  );
  assert.equal(
    (await replace([{ rating: 4, comment: "PRIVATE_COMMENT" }], 1)).status,
    400,
  );
  assert.equal((await replace([], null)).status, 409);
  assert.equal(
    (await replace([], 1, { Origin: "https://foreign.example" })).status,
    403,
  );
  assert.equal(
    (await replace([], 1, { "Sec-Fetch-Site": "cross-site" })).status,
    403,
  );
  assert.equal(
    (
      await request("/feedback", {
        method: "PUT",
        headers: { "Content-Type": "text/plain" },
        body: "{}",
      })
    ).status,
    415,
  );
  assert.equal(metrics(await summary())["Feedback responses"], 4);
});
test("FR-17 simultaneous imports allow one writer and reject the stale writer", async () => {
  const responses = await Promise.all([
    replace([{ rating: 4 }], 1),
    replace([{ rating: 2 }], 1),
  ]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const data = await summary();
  assert.equal(data.feedbackVersion, 2);
  assert.equal(metrics(data)["Feedback responses"], 1);
  assert.equal(metrics(data)["Average approved rating (1–5)"], null);
});
test("FR-17 failed replacements roll back dataset version and existing responses", async () => {
  await client.query(
    "create function reject_fr17_feedback() returns trigger language plpgsql as $$ begin raise exception 'simulated write failure'; end $$; create trigger reject_fr17 before insert on event_feedback for each row execute function reject_fr17_feedback()",
  );
  try {
    assert.equal((await replace([{ rating: 5 }], 2)).status, 503);
  } finally {
    await client.query(
      "drop trigger reject_fr17 on event_feedback; drop function reject_fr17_feedback()",
    );
  }
  const data = await summary();
  assert.equal(data.feedbackVersion, 2);
  assert.equal(metrics(data)["Feedback responses"], 1);
});
test("FR-17 an explicitly empty imported dataset reports zero and no average", async () => {
  assert.equal((await replace([], 2)).status, 200);
  const m = metrics(await summary());
  assert.equal(m["Feedback responses"], 0);
  assert.equal(m["Approved rated responses"], 0);
  assert.equal(m["Average approved rating (1–5)"], null);
});
test("FR-17 optional source failures preserve other metrics using savepoints", async () => {
  await client.query(
    "alter table discord_bot.participant_links rename to participant_links_unavailable; alter table event_feedback rename to event_feedback_unavailable",
  );
  try {
    const m = metrics(await summary());
    assert.equal(m.Registrations, 5);
    assert.equal(m["Discord verified"], null);
    assert.equal(m["Feedback responses"], null);
  } finally {
    await client.query(
      "alter table discord_bot.participant_links_unavailable rename to participant_links; alter table event_feedback_unavailable rename to event_feedback",
    );
  }
});
test("FR-17 a core source failure returns an error instead of invented zero totals", async () => {
  await client.query(
    "alter table registrations rename to registrations_unavailable",
  );
  try {
    const response = await request();
    assert.equal(response.status, 503);
    assert.deepEqual(Object.keys(await response.json()), ["error"]);
  } finally {
    await client.query(
      "alter table registrations_unavailable rename to registrations",
    );
  }
});
test("FR-17 rating bounds are enforced by PostgreSQL too", async () => {
  await assert.rejects(
    client.query("insert into event_feedback(event_id,rating) values($1,6)", [
      eventId,
    ]),
    { code: "23514" },
  );
});
