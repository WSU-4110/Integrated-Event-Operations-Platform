// Small helpers used by the organizer routes in routes/admin.ts. Kept in
// their own module so they can be unit tested without a database.

export type DiscordLinkInfo = { active: boolean; linkedAt: Date };
export type DiscordLinks = Map<number, DiscordLinkInfo> | null;

// Errors meaning the website can't see the Discord bot's table: no permission
// yet (42501), or the bot hasn't created it (42P01, 3F000).
export function isDiscordUnavailable(err: unknown): boolean {
  const code =
    (err as { code?: string })?.code ??
    (err as { cause?: { code?: string } })?.cause?.code;
  return code === "42501" || code === "42P01" || code === "3F000";
}

export function discordStatus(id: number, links: DiscordLinks) {
  if (links === null) return { status: "unknown" as const, verifiedAt: null };
  const link = links.get(id);
  if (!link) return { status: "not_verified" as const, verifiedAt: null };
  return {
    status: link.active ? ("verified" as const) : ("removed" as const),
    verifiedAt: link.linkedAt,
  };
}

export function parseId(raw: string): number | null {
  const id = Number(raw);
  return /^\d+$/.test(raw) && Number.isSafeInteger(id) && id >= 1 ? id : null;
}

// Discord usernames are 2–32 characters of a-z, 0-9, "_" and "." with no two
// periods in a row. Normalized the same way the bot does before /verify
// compares them, so a fixed username is one the bot will match.
const DISCORD_USERNAME = /^(?!.*\.\.)[a-z0-9_.]{2,32}$/;
export function normalizeDiscordUsername(input: string): string | null {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/#\d{1,4}$/, "");
  return DISCORD_USERNAME.test(normalized) ? normalized : null;
}

export function isUniqueViolation(err: unknown): boolean {
  const code =
    (err as { code?: string })?.code ??
    (err as { cause?: { code?: string } })?.cause?.code;
  return code === "23505";
}

// Quote values for CSV, and neutralize spreadsheet formulas: a value starting
// with = + - @ (or tab/return) would run as a formula in Excel or Sheets.
export function csvCell(value: string | number | Date | null | undefined): string {
  if (value == null) return "";
  let str = value instanceof Date ? value.toISOString() : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
