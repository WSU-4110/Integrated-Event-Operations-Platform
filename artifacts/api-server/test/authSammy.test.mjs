import assert from "node:assert/strict";
import test, { after } from "node:test";
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

process.env.DATABASE_URL ||= "postgresql://localhost:5432/test";

const testDir = fileURLToPath(new URL(".", import.meta.url));
const tempDir = await mkdtemp(path.join(testDir, ".auth-test-"));
const bundlePath = path.join(tempDir, "auth.mjs");

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

await build({
  entryPoints: [
    fileURLToPath(new URL("../src/lib/auth.ts", import.meta.url)),
  ],
  outfile: bundlePath,
  bundle: true,
  platform: "node",
  format: "esm",
  packages: "external",
  plugins: [
    {
      name: "bundle-workspace-db",
      setup(build) {
        build.onResolve(
          { filter: /^@workspace\/db$/ },
          (args) => ({
            path: fileURLToPath(import.meta.resolve(args.path)),
          })
        );
      },
    },
  ],
});

const { getSessionId, clearSession } = await import(
  pathToFileURL(bundlePath).href
);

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
