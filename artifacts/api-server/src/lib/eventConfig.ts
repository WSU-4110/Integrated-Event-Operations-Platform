// FR-18: checks an organizer's event configuration before it is saved.
// Pure, so it can be unit tested without a database.

export const INITIAL_STATUSES = ["pending", "approved", "waitlisted"] as const;
export type InitialStatus = (typeof INITIAL_STATUSES)[number];

export type EventConfig = {
  id: string;
  name: string;
  location: string;
  startsAt: Date;
  endsAt: Date;
  registrationOpen: boolean;
  initialStatus: InitialStatus;
  discordRoleId: string | null;
  discordChannelId: string | null;
};

export type EventConfigResult =
  | { ok: true; value: EventConfig }
  | { ok: false; errors: string[] };

// Lowercase words joined by single hyphens, e.g. "builderwars-2027".
const EVENT_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
// Discord IDs are snowflakes: 17 to 20 digits.
const SNOWFLAKE = /^\d{17,20}$/;
// A full ISO 8601 date and time with an offset, so the time zone is explicit.
const ISO_DATE_TIME =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed && trimmed.length <= max ? trimmed : null;
}

function dateTime(value: unknown): Date | null {
  if (typeof value !== "string" || !ISO_DATE_TIME.test(value)) return null;
  // JavaScript rolls impossible dates over (Feb 30 becomes Mar 2), so check
  // the calendar date and clock time are real before parsing.
  const [y, m, d, h, min] = value.match(/\d+/g)!.map(Number);
  const day = new Date(Date.UTC(y!, m! - 1, d!));
  if (
    day.getUTCFullYear() !== y || day.getUTCMonth() !== m! - 1 ||
    day.getUTCDate() !== d || h! > 23 || min! > 59
  ) {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function discordId(value: unknown): string | null | undefined {
  if (value === undefined || value === null || value === "") return null;
  return typeof value === "string" && SNOWFLAKE.test(value) ? value : undefined;
}

export function validateEventConfig(input: unknown): EventConfigResult {
  const body = (
    input && typeof input === "object" && !Array.isArray(input) ? input : {}
  ) as Record<string, unknown>;
  const errors: string[] = [];

  const id = typeof body.id === "string" ? body.id.trim() : "";
  if (id.length < 3 || id.length > 64 || !EVENT_ID.test(id)) {
    errors.push(
      "Event ID must be 3–64 lowercase letters, numbers and single hyphens.",
    );
  }

  const name = text(body.name, 120);
  if (!name) errors.push("Enter an event name of up to 120 characters.");

  const location = text(body.location, 200);
  if (!location) errors.push("Enter a location of up to 200 characters.");

  const startsAt = dateTime(body.startsAt);
  const endsAt = dateTime(body.endsAt);
  if (!startsAt) errors.push("Enter a valid start date and time.");
  if (!endsAt) errors.push("Enter a valid end date and time.");
  if (startsAt && endsAt && endsAt <= startsAt) {
    errors.push("The event must end after it starts.");
  }

  // Required, with no default: a missing value used to mean "closed", which
  // would shut registration the moment an organizer saved a configuration.
  const registrationOpen = body.registrationOpen;
  if (typeof registrationOpen !== "boolean") {
    errors.push("Choose whether registration is open (true or false).");
  }

  const initialStatus = body.initialStatus ?? "pending";
  if (!INITIAL_STATUSES.includes(initialStatus as InitialStatus)) {
    errors.push("Initial status must be pending, approved or waitlisted.");
  }

  const discordRoleId = discordId(body.discordRoleId);
  if (discordRoleId === undefined) errors.push("Enter a valid Discord role ID.");
  const discordChannelId = discordId(body.discordChannelId);
  if (discordChannelId === undefined) {
    errors.push("Enter a valid Discord channel ID.");
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    value: {
      id,
      name: name!,
      location: location!,
      startsAt: startsAt!,
      endsAt: endsAt!,
      registrationOpen: registrationOpen as boolean,
      initialStatus: initialStatus as InitialStatus,
      discordRoleId: discordRoleId!,
      discordChannelId: discordChannelId!,
    },
  };
}

// Moves a copied schedule item by the same amount the event moved, so a
// session at 10:00 on day one of the old event lands at 10:00 on day one of
// the new one.
export function shiftTime(time: Date, from: Date, to: Date): Date {
  return new Date(time.getTime() + (to.getTime() - from.getTime()));
}

// The fields an organizer can change on an event that already exists. The ID
// is the key other tables use, so it can't be changed.
const EDITABLE_FIELDS = [
  "name",
  "location",
  "startsAt",
  "endsAt",
  "registrationOpen",
  "initialStatus",
  "discordRoleId",
  "discordChannelId",
] as const;

type StoredEvent = Omit<EventConfig, "initialStatus"> & {
  initialStatus: string;
};

// Applies a partial update to a saved event and checks the result with the
// same rules as a new event, so a fix to one field can't leave the event
// invalid (an end date moved before the start, for example).
export function validateEventUpdate(
  current: StoredEvent,
  input: unknown,
): EventConfigResult {
  const body = (
    input && typeof input === "object" && !Array.isArray(input) ? input : {}
  ) as Record<string, unknown>;
  if ("id" in body && body.id !== current.id) {
    return { ok: false, errors: ["The event ID can't be changed."] };
  }
  const changes = EDITABLE_FIELDS.filter((field) => field in body);
  if (changes.length === 0) {
    return { ok: false, errors: ["Send at least one field to change."] };
  }
  const merged: Record<string, unknown> = {
    ...current,
    startsAt: current.startsAt.toISOString(),
    endsAt: current.endsAt.toISOString(),
  };
  for (const field of changes) merged[field] = body[field];
  return validateEventConfig(merged);
}

export type TimedItem = { title: string; startTime: Date; endTime: Date };

// Schedule items that would fall outside the new event once shifted. Copying
// into a shorter event would otherwise leave sessions after it ends.
export function itemsOutsideEvent(
  items: readonly TimedItem[],
  from: Date,
  event: { startsAt: Date; endsAt: Date },
): string[] {
  return items
    .filter((item) => {
      const start = shiftTime(item.startTime, from, event.startsAt);
      const end = shiftTime(item.endTime, from, event.startsAt);
      return start < event.startsAt || end > event.endsAt;
    })
    .map((item) => item.title);
}
