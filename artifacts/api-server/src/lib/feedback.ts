// FR-15: the feedback questions and the check on a submitted response.
// Pure, so it can be unit tested without a database.

export const RATING_QUESTIONS = [
  { key: "overall", label: "How would you rate BuilderWars overall?" },
  { key: "organization", label: "How well was the event organized?" },
  { key: "venue", label: "How were the venue and food?" },
];

export const DATA_USE_NOTICE =
  "Your answers are saved with your registration so each attendee responds once. " +
  "Organizers can access them. Other participants can't see them.";

const COMMENT_MAX = 2000;

export function validateFeedback(input: unknown) {
  const body = (input ?? {}) as Record<string, unknown>;
  const given = (body.ratings ?? {}) as Record<string, unknown>;
  const missing = RATING_QUESTIONS.map(({ key }) => key).filter(
    (key) => ![1, 2, 3, 4, 5].includes(given[key] as number),
  );
  if (missing.length > 0) {
    return {
      ok: false as const,
      missing,
      error: "Answer every rating question.",
    };
  }

  // Comments are optional. PostgreSQL text can't hold a NUL character.
  const comments = [body.wentWell ?? "", body.improve ?? ""];
  const unusable = (c: unknown) =>
    typeof c !== "string" || c.length > COMMENT_MAX || c.includes("\0");
  if (comments.some(unusable)) {
    const error = `Comments must be text of ${COMMENT_MAX} characters or fewer.`;
    return { ok: false as const, missing, error };
  }

  const [wentWell, improve] = (comments as string[]).map(
    (c) => c.trim() || null,
  );
  const ratings = Object.fromEntries(
    RATING_QUESTIONS.map(({ key }) => [key, given[key] as number]),
  );
  return { ok: true as const, value: { ratings, wentWell, improve } };
}
