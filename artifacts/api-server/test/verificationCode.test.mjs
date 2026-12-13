import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";

process.env.DATABASE_URL ||= "postgresql://localhost:5432/test";

const testDir = fileURLToPath(new URL(".", import.meta.url));
const tempDir = await mkdtemp(path.join(testDir, ".verification-test-"));
const bundlePath = path.join(tempDir, "verificationCode.mjs");

after(async () => {
  await rm(tempDir, { recursive: true, force: true });
});

await build({
  entryPoints: [
    fileURLToPath(
      new URL("../src/lib/verificationCode.ts", import.meta.url)
    ),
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

const {
  generateVerificationCode,
  normalizeVerificationCode,
  hashVerificationCode,
  invalidateVerificationCodes,
} = await import(pathToFileURL(bundlePath).href);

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
