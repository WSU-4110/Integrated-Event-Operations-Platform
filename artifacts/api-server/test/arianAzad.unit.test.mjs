import test from "node:test";
import assert from "node:assert/strict";

import {
  AnnouncementStrategy,
  ResourceLinkStrategy,
  prepareEventContent,
} from "../src/lib/eventContent.ts";

import {
  isEmailConfigured,
  buildRegistrationEmail,
} from "../src/lib/registrationConfirmationEmail.ts";

function preserveEmailKey(t) {
  const original = process.env.RESEND_API_KEY;

  t.after(() => {
    if (original === undefined) {
      delete process.env.RESEND_API_KEY;
    } else {
      process.env.RESEND_API_KEY = original;
    }
  });
}

test("Arian 1 - AnnouncementStrategy.prepare", () => {
  const strategy = new AnnouncementStrategy();

  assert.deepEqual(strategy.prepare({ body: "  Welcome everyone!  " }), {
    kind: "announcement",
    body: "Welcome everyone!",
    url: null,
    position: 0,
  });

  assert.equal(strategy.prepare({ body: "a".repeat(4000) }).body.length, 4000);

  for (const body of [undefined, null, 42, {}, "", "   ", "a".repeat(4001)]) {
    assert.equal(strategy.prepare({ body }), null);
  }

  assert.equal(
    strategy.prepare({ body: `  ${"a".repeat(4000)}  ` }).body.length,
    4000,
  );
});

test("Arian 2 - ResourceLinkStrategy.prepare", () => {
  const strategy = new ResourceLinkStrategy();

  assert.deepEqual(strategy.prepare({ url: "https://example.com" }), {
    kind: "resource",
    body: null,
    url: "https://example.com/",
    position: 0,
  });

  assert.equal(
    strategy.prepare({ url: "http://example.com", position: 5 }).position,
    5,
  );

  for (const position of [0, 2147483647]) {
    assert.equal(
      strategy.prepare({ url: "https://example.com", position }).position,
      position,
    );
  }

  for (const position of [-1, 1.5, 2147483648, NaN, Infinity, "1", null]) {
    assert.equal(
      strategy.prepare({ url: "https://example.com", position }),
      null,
    );
  }

  for (const url of [
    undefined,
    null,
    123,
    "",
    "not a URL",
    "javascript:alert(1)",
    "ftp://example.com",
    "https://user:password@example.com",
    "https://user@example.com",
    "https://example.com/" + "a".repeat(2049 - "https://example.com/".length),
  ]) {
    assert.equal(strategy.prepare({ url }), null);
  }

  const longestUrl =
    "https://example.com/" + "a".repeat(2048 - "https://example.com/".length);

  assert.equal(strategy.prepare({ url: longestUrl }).url, longestUrl);

  const encodedPrefix = "https://example.com/" + "é".repeat(300);
  const normalizedBoundary =
    encodedPrefix + "a".repeat(2048 - new URL(encodedPrefix).href.length);
  const normalizedOverflow = normalizedBoundary + "a";

  assert.equal(new URL(normalizedBoundary).href.length, 2048);
  assert.equal(
    strategy.prepare({ url: normalizedBoundary }).url,
    new URL(normalizedBoundary).href,
  );
  assert.equal(new URL(normalizedOverflow).href.length, 2049);
  assert.ok(normalizedOverflow.length < 2048);
  assert.equal(strategy.prepare({ url: normalizedOverflow }), null);

  const expandedUrl = "https://example.com/" + "é".repeat(2000);
  assert.ok(expandedUrl.length < 2048);
  assert.ok(new URL(expandedUrl).href.length > 2048);
  assert.equal(strategy.prepare({ url: expandedUrl }), null);
});

test("Arian 3 - prepareEventContent", () => {
  const announcement = {
    kind: "announcement",
    title: "  Event update  ",
    body: "  Doors open at noon.  ",
  };

  assert.deepEqual(prepareEventContent(announcement), {
    kind: "announcement",
    title: "Event update",
    body: "Doors open at noon.",
    url: null,
    position: 0,
    published: false,
  });

  assert.deepEqual(
    prepareEventContent({
      kind: "resource",
      title: "Schedule",
      url: "https://example.com/schedule",
      position: 2,
      published: true,
    }),
    {
      kind: "resource",
      title: "Schedule",
      body: null,
      url: "https://example.com/schedule",
      position: 2,
      published: true,
    },
  );

  assert.equal(announcement.title, "  Event update  ");
  assert.equal(announcement.body, "  Doors open at noon.  ");

  for (const value of [undefined, null, [], "hello", 42, true, {}]) {
    assert.equal(prepareEventContent(value), null);
  }

  for (const title of [undefined, null, 123, "", "   ", "a".repeat(161)]) {
    assert.equal(prepareEventContent({ ...announcement, title }), null);
  }

  assert.equal(
    prepareEventContent({ ...announcement, title: "a".repeat(160) }).title
      .length,
    160,
  );

  for (const published of ["true", 1, null]) {
    assert.equal(prepareEventContent({ ...announcement, published }), null);
  }

  assert.equal(
    prepareEventContent({ ...announcement, published: false }).published,
    false,
  );

  assert.equal(
    prepareEventContent({ ...announcement, kind: "unsupported" }),
    null,
  );

  assert.equal(prepareEventContent({ ...announcement, body: "" }), null);

  assert.equal(
    prepareEventContent({
      kind: "resource",
      title: "Unsafe",
      url: "javascript:alert(1)",
    }),
    null,
  );
});

test("Arian 4 - isEmailConfigured", (t) => {
  preserveEmailKey(t);

  delete process.env.RESEND_API_KEY;
  assert.equal(isEmailConfigured(), false);

  process.env.RESEND_API_KEY = "";
  assert.equal(isEmailConfigured(), false);

  process.env.RESEND_API_KEY = "fake-unit-test-key";
  assert.equal(isEmailConfigured(), true);
});

test("Arian 5 - buildRegistrationEmail", () => {
  const details = {
    name: "  Arian   Azad  ",
    email: "arian@example.edu",
    discordUsername: "arian123",
  };

  const message = buildRegistrationEmail(details);

  assert.equal(message.subject, "Thanks for registering for BuilderWars");
  assert.ok(message.text.startsWith("Hi Arian,"));
  assert.ok(message.html.includes("Hi Arian,"));
  assert.ok(message.text.includes(details.email));
  assert.ok(message.html.includes(details.email));
  assert.ok(message.text.includes("arian123"));
  assert.ok(message.html.includes("arian123"));

  for (const body of [message.text, message.html]) {
    assert.ok(body.includes("https://discord.com/invite/mrYkakzvUj"));
    assert.ok(body.includes("/verify"));
    assert.ok(body.includes("awssbg@wayne.edu"));
    assert.ok(body.includes("username has to match"));
  }

  const withoutUsername = buildRegistrationEmail({
    ...details,
    discordUsername: null,
  });

  assert.ok(!withoutUsername.text.includes("username has to match"));
  assert.ok(!withoutUsername.html.includes("username has to match"));

  const special = buildRegistrationEmail({
    name: `<A&"'`,
    email: `<mail&"'>@example.edu`,
    discordUsername: `<discord&"'>`,
  });

  assert.ok(special.html.includes("&lt;A&amp;&quot;&#039;"));
  assert.ok(special.html.includes("&lt;mail&amp;&quot;&#039;&gt;@example.edu"));
  assert.ok(special.html.includes("&lt;discord&amp;&quot;&#039;&gt;"));
  assert.ok(!special.html.includes(`<discord&"'>`));
  assert.ok(!special.html.includes("<A"));
  assert.ok(!special.html.includes("<mail"));
  assert.ok(special.text.includes(`<discord&"'>`));

  const blankName = buildRegistrationEmail({
    ...details,
    name: "   ",
  });

  assert.ok(blankName.text.startsWith("Hi there,"));
  assert.ok(blankName.html.includes("Hi there,"));
});

test("Arian 6 - getConfirmationEmailStatus", async (t) => {
  preserveEmailKey(t);

  const moduleUrl = new URL(
    "../src/lib/registrationConfirmationEmail.ts",
    import.meta.url,
  );
  moduleUrl.searchParams.set("unitTest", "arian-status");

  const emailModule = await import(moduleUrl.href);

  t.mock.timers.enable({
    apis: ["Date"],
    now: new Date("2026-10-01T12:00:00Z"),
  });

  const provider = t.mock.method(
    globalThis,
    "fetch",
    async () => new Response(null, { status: 200 }),
  );

  delete process.env.RESEND_API_KEY;
  assert.deepEqual(emailModule.getConfirmationEmailStatus(), {
    status: "disabled",
  });

  process.env.RESEND_API_KEY = "fake-unit-test-key";

  assert.deepEqual(emailModule.getConfirmationEmailStatus(), {
    status: "unknown",
  });

  const details = {
    name: "Arian",
    email: "arian@example.edu",
    discordUsername: null,
  };

  await emailModule.sendRegistrationConfirmation(details);

  const [url, request] = provider.mock.calls[0].arguments;
  assert.equal(url, "https://api.resend.com/emails");
  assert.equal(request.method, "POST");
  assert.equal(request.headers.Authorization, "Bearer fake-unit-test-key");
  assert.equal(request.headers["Content-Type"], "application/json");
  const payload = JSON.parse(request.body);
  assert.deepEqual(payload.to, [details.email]);
  assert.equal(payload.subject, "Thanks for registering for BuilderWars");
  assert.ok(payload.text.includes(details.email));
  assert.ok(payload.html.includes(details.email));

  t.mock.timers.tick(15 * 60 * 1000);
  assert.equal(emailModule.getConfirmationEmailStatus().status, "accepted");
  t.mock.timers.tick(1);
  assert.deepEqual(emailModule.getConfirmationEmailStatus(), {
    status: "unknown",
  });

  const networkError = new Error("Simulated network failure");
  provider.mock.mockImplementation(async () => {
    throw networkError;
  });
  await assert.rejects(
    emailModule.sendRegistrationConfirmation(details),
    networkError,
  );
  const failed = emailModule.getConfirmationEmailStatus();
  assert.equal(failed.status, "failed");
  assert.equal(failed.observedAt.getTime(), Date.now());

  delete process.env.RESEND_API_KEY;
  assert.deepEqual(emailModule.getConfirmationEmailStatus(), {
    status: "disabled",
  });
  const callsBeforeMissingKey = provider.mock.callCount();
  await assert.rejects(
    emailModule.sendRegistrationConfirmation(details),
    /RESEND_API_KEY is not set/,
  );
  assert.equal(provider.mock.callCount(), callsBeforeMissingKey);
  assert.deepEqual(emailModule.getConfirmationEmailStatus(), {
    status: "disabled",
  });

  process.env.RESEND_API_KEY = "fake-unit-test-key";
  assert.deepEqual(emailModule.getConfirmationEmailStatus(), failed);
});
