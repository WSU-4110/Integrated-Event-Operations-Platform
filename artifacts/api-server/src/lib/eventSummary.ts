export type SummaryMetric = { label: string; value: number | null };
export type EventSummary = {
  eventId: string;
  generatedAt: string;
  feedbackVersion: number | null;
  metrics: SummaryMetric[];
};
export type FeedbackImport = {
  expectedVersion: number | null;
  responses: { rating: number | null; approvedForReporting: boolean }[];
};

export function parseFeedbackImport(value: unknown): FeedbackImport | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (
    Object.keys(input).some(
      (key) => !["expectedVersion", "responses"].includes(key),
    )
  )
    return null;
  if (
    input.expectedVersion !== null &&
    (!Number.isSafeInteger(input.expectedVersion) ||
      Number(input.expectedVersion) < 1 ||
      Number(input.expectedVersion) >= 2_147_483_647)
  )
    return null;
  if (!Array.isArray(input.responses) || input.responses.length > 1000)
    return null;
  const responses: FeedbackImport["responses"] = [];
  for (const row of input.responses) {
    if (!row || typeof row !== "object" || Array.isArray(row)) return null;
    if (
      Object.keys(row).some(
        (key) => !["rating", "approvedForReporting"].includes(key),
      )
    )
      return null;
    if (
      row.rating !== null &&
      (!Number.isInteger(row.rating) || row.rating < 1 || row.rating > 5)
    )
      return null;
    if (
      row.approvedForReporting !== undefined &&
      typeof row.approvedForReporting !== "boolean"
    )
      return null;
    responses.push({
      rating: row.rating,
      approvedForReporting: row.approvedForReporting ?? false,
    });
  }
  return { expectedVersion: input.expectedVersion as number | null, responses };
}

export function displayMetric(value: number | null): string {
  return value === null ? "Unavailable" : String(value);
}
export function escapeHtml(value: string): string {
  return value.replace(
    /[&<>"']/g,
    (character) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#039;",
      })[character]!,
  );
}
function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r\n]/.test(value) ? `'${value}` : value;
  return `"${safe.replace(/"/g, '""')}"`;
}
export function summaryCsv(summary: EventSummary): string {
  return (
    [
      ["Event", summary.eventId],
      ["Generated at (UTC)", summary.generatedAt],
      ["Metric", "Value"],
      ...summary.metrics.map((metric) => [
        metric.label,
        displayMetric(metric.value),
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n") + "\r\n"
  );
}

export function summaryHtml(summary: EventSummary): string {
  const rows = summary.metrics
    .map(
      (metric) =>
        `<tr><th scope="row">${escapeHtml(metric.label)}</th><td>${displayMetric(metric.value)}</td></tr>`,
    )
    .join("");
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Event and sponsor summary</title>
<style>
body{font-family:Arial,sans-serif;max-width:960px;margin:32px auto;padding:0 20px;color:#20242a;line-height:1.5}table{border-collapse:collapse;width:100%;margin:24px 0}th,td{border:1px solid #ccc;padding:12px;text-align:left}td{width:25%}nav{display:flex;gap:16px;flex-wrap:wrap}button,a{font:inherit}button{cursor:pointer;padding:8px 14px}textarea{display:block;box-sizing:border-box;width:100%;min-height:140px;margin:12px 0}details{border:1px solid #ccc;padding:16px}#message{font-weight:bold} @media print{nav,details,#message{display:none}body{margin:0;max-width:none}tr{break-inside:avoid}a{color:inherit}}
</style><script src="/api/admin/summary/assets.js" defer></script></head><body>
<h1>Event and sponsor summary</h1><p><strong>Event:</strong> ${escapeHtml(summary.eventId)}</p><p><strong>Generated (UTC):</strong> ${escapeHtml(summary.generatedAt)}</p>
<nav><a href="/api/admin/summary?format=csv">Download CSV</a><button type="button" id="print-summary">Print summary</button><a href="/admin">Back to dashboard</a><a href="/api/admin/summary">Refresh summary</a></nav>
<table><thead><tr><th scope="col">Metric</th><th scope="col">Value</th></tr></thead><tbody>${rows}</tbody></table>
<p>Active access includes pending and approved registrations; approvals are counted separately. Attendance reflects current check-ins after corrections. Discord verification counts each linked registration once.</p>
<p>Ratings use a 1–5 scale and include only ratings explicitly approved for reporting. The average is unavailable when no approved numeric ratings exist. Unavailable means the source is not configured or cannot be read; zero means an available source has no matching records.</p>
<p>Sponsor output includes aggregate figures only. Participant names, emails, Discord identifiers, and all written feedback are omitted.</p>
<details><summary>Manage anonymous feedback dataset (organizers only)</summary>
<p>Import one response per line: a whole-number rating from 1 to 5, or a dash (-) for a response without a rating. Do not paste names, emails, or written comments. Importing replaces this event's entire feedback dataset; it does not append duplicates. An empty import records an available dataset with zero responses.</p>
<form id="feedback-form" data-version="${summary.feedbackVersion ?? ""}"><label for="ratings">Anonymous ratings, one per line</label><textarea id="ratings" placeholder="5&#10;4&#10;-"></textarea>
<label><input type="checkbox" id="approve-ratings"> I have reviewed these ratings and approve them for aggregate sponsor reporting.</label><p><label><input type="checkbox" id="confirm-replace" required> Replace the current feedback dataset with this import.</label></p><button type="submit">Save feedback dataset</button></form></details><p id="message" role="status" aria-live="polite"></p></body></html>`;
}

export const summaryScript = String.raw`
document.getElementById("print-summary").addEventListener("click", () => window.print());
document.getElementById("feedback-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const message = document.getElementById("message");
  const text = document.getElementById("ratings").value.trim();
  const lines = text ? text.split(/\r?\n/).map(line => line.trim()).filter(Boolean) : [];
  if (lines.length > 1000 || lines.some(line => line !== "-" && !/^[1-5]$/.test(line))) {
    message.textContent = "Use at most 1,000 lines, each containing 1–5 or a dash. No written feedback or identifiers.";
    return;
  }
  const button = form.querySelector("button");
  button.disabled = true;
  message.textContent = "Saving feedback dataset…";
  try {
    const response = await fetch("/api/admin/summary/feedback", {
      method: "PUT", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        expectedVersion: form.dataset.version ? Number(form.dataset.version) : null,
        responses: lines.map(line => ({ rating: line === "-" ? null : Number(line), approvedForReporting: document.getElementById("approve-ratings").checked })),
      }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Feedback could not be saved.");
    window.location.reload();
  } catch (error) { message.textContent = error.message || "Feedback could not be saved."; }
  finally { button.disabled = false; }
});`;
