import test from "node:test";
import { Script } from "node:vm";
import assert from "node:assert/strict";
import {
  summaryScript,
  parseFeedbackImport,
  displayMetric,
  escapeHtml,
  summaryCsv,
  summaryHtml,
} from "../src/lib/eventSummary.ts";
const sample = () => ({
  eventId: "builderwars-2026",
  generatedAt: "2026-12-14T00:00:00Z",
  feedbackVersion: null,
  metrics: [
    { label: "Registrations", value: 80 },
    { label: "Attendance", value: 0 },
    { label: "Feedback responses", value: null },
  ],
});

test("FR-17 distinguishes unavailable from genuine zero", () => {
  assert.equal(displayMetric(null), "Unavailable");
  assert.equal(displayMetric(0), "0");
  assert.equal(displayMetric(4.67), "4.67");
});
test("FR-17 validates ratings, explicit empty sources and approval defaults", () => {
  assert.deepEqual(
    parseFeedbackImport({ expectedVersion: null, responses: [] }),
    { expectedVersion: null, responses: [] },
  );
  const result = parseFeedbackImport({
    expectedVersion: 1,
    responses: [
      { rating: 1 },
      { rating: 5, approvedForReporting: true },
      { rating: null },
    ],
  });
  assert.equal(result.responses[0].approvedForReporting, false);
  assert.equal(result.responses[1].approvedForReporting, true);
  assert.equal(result.responses[2].rating, null);
});
test("FR-17 rejects identifiers, comments, invalid ratings and invalid versions", () => {
  const valid = { expectedVersion: null, responses: [{ rating: 4 }] };
  for (const value of [
    null,
    [],
    {},
    { ...valid, email: "private@example.edu" },
    { ...valid, expectedVersion: 0 },
    { ...valid, expectedVersion: "1" },
    { ...valid, expectedVersion: 2147483647 },
    { ...valid, responses: [{ rating: 4, comment: "private" }] },
    ...[0, 6, 1.5, "5", undefined].map((rating) => ({
      ...valid,
      responses: [{ rating }],
    })),
    { ...valid, responses: [{ rating: 4, approvedForReporting: "true" }] },
    { ...valid, responses: Array(1001).fill({ rating: 4 }) },
  ])
    assert.equal(parseFeedbackImport(value), null);
});
test("FR-17 CSV quotes cells, preserves zero and guards formula injection", () => {
  const data = sample();
  data.eventId = '=HYPERLINK("example")';
  const csv = summaryCsv(data);
  assert.ok(csv.includes(`"'=HYPERLINK(""example"")"`));
  assert.ok(csv.includes('"Attendance","0"'));
  assert.ok(csv.includes('"Feedback responses","Unavailable"'));
  assert.ok(csv.endsWith("\r\n"));
});
test("FR-17 escapes HTML and provides print and CSV controls", () => {
  const data = sample();
  data.eventId = "<script>private</script>";
  data.metrics[0].label = "<img src=x>";
  const html = summaryHtml(data);
  assert.ok(!html.includes("<script>private"));
  assert.ok(html.includes("&lt;img src=x&gt;"));
  assert.ok(html.includes("@media print"));
  assert.ok(html.includes('id="print-summary"'));
  assert.ok(html.includes("/api/admin/summary?format=csv"));
  assert.equal(escapeHtml(`&<>"'`), "&amp;&lt;&gt;&quot;&#039;");
});
test("FR-17 exports ignore participant data and raw written feedback", () => {
  const data = sample();
  data.responses = [
    {
      email: "PRIVATE_EMAIL",
      name: "PRIVATE_NAME",
      comment: "PRIVATE_COMMENT",
      discord: "PRIVATE_DISCORD",
    },
  ];
  for (const output of [summaryHtml(data), summaryCsv(data)])
    for (const value of Object.values(data.responses[0]))
      assert.ok(!output.includes(value));
});

test("FR-17 browser script is syntactically valid JavaScript", () => {
  assert.doesNotThrow(() => new Script(summaryScript));
});
