import assert from "node:assert/strict";
import test, { after } from "node:test";
import { createHash } from "node:crypto";
import { build } from "esbuild";
import { mkdtemp, rm } from "node:fs/promises";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import { getTableName } from "drizzle-orm";
import { PgDialect } from "drizzle-orm/pg-core";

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
test("invalidateVerificationCodes updates only outstanding codes for the supplied registration", async () => {
  const dialect = new PgDialect();

  for (const registrationId of [42, 87]) {
    let updateCalled = 0;
    let whereCalled = 0;
    let updatedTable;
    let updatedValues;
    let capturedCondition;

    const mockExecutor = {
      update(table) {
        updateCalled++;
        updatedTable = table;

        return {
          set(values) {
            updatedValues = values;

            return {
              async where(condition) {
                whereCalled++;
                capturedCondition = condition;
              },
            };
          },
        };
      },
    };

    await invalidateVerificationCodes(
      registrationId,
      mockExecutor
    );

    assert.equal(updateCalled, 1);
    assert.equal(whereCalled, 1);

    // Verify that the correct database table is updated.
    assert.equal(
      getTableName(updatedTable),
      "verification_codes"
    );

    // Verify that the invalidation timestamp is assigned.
    assert.ok(updatedValues.invalidatedAt instanceof Date);

    // Convert the Drizzle filter into SQL and parameters.
    assert.ok(capturedCondition);
    const query = dialect.sqlToQuery(capturedCondition);

    // Verify all three filter conditions are joined by AND.
    assert.equal(
      query.sql.replace(/\s+/g, " ").trim().toLowerCase(),
      '("verification_codes"."registration_id" = $1 and "verification_codes"."used_at" is null and "verification_codes"."invalidated_at" is null)'
    );

    // Verify that the supplied registration ID is used.
    assert.deepEqual(query.params, [registrationId]);
  }
});
