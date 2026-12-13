import { Router, type IRouter } from "express";
import {
  and,
  count,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  isNull,
  not,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import {
  ACTIVE_STATUSES,
  attendanceCorrectionsTable,
  db,
  discordParticipantLinksTable,
  discordTeamMembersTable,
  discordTeamsTable,
  EVENT_ID,
  REMOVED_STATUSES,
  registrationStatusChangesTable,
  registrationsTable,
  STATUS_TRANSITIONS,
  usersTable,
  verificationCodesTable,
  type Registration,
  type RegistrationStatus,
} from "@workspace/db";
import {
  ListRegistrationsQueryParams,
  UpdateRegistrationBody,
  UpdateRegistrationStatusBody,
  UndoCheckInBody,
} from "@workspace/api-zod";
import { sendRegistrationConfirmation } from "../lib/registrationConfirmationEmail";
import {
  invalidateVerificationCodes,
  issueAndSendVerificationCode,
} from "../lib/verificationCode";
import { organizerEventContent } from "./eventContent";

const router: IRouter = Router();
// Comma-separated list of organizer emails allowed into /api/admin.
const ADMIN_EMAILS = new Set(
  (process.env.ADMIN_EMAILS ?? "")
    .split(",")
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
);

// Auth guard middleware for all admin routes
router.use("/admin", async (req, res, next) => {
  if (!req.isAuthenticated()) {
    req.log.warn({ path: req.path }, "Admin request without a session");
    res.status(401).json({ error: "Unauthorized" });
    return;
  }

  const [user] = await db
    .select({ email: usersTable.email })
    .from(usersTable)
    .where(eq(usersTable.id, req.user.id));

  const email = user?.email?.trim().toLowerCase();
  if (!email || !ADMIN_EMAILS.has(email)) {
    // Log the user ID, not the email address (NFR-02).
    req.log.warn(
      { path: req.path, userId: req.user.id },
      "Admin access denied: not on ADMIN_EMAILS",
    );
    res
      .status(403)
      .json({ error: "Admin access is restricted to event organizers." });
    return;
  }

  // The organizer's identity for the status history (FR-04).
  res.locals.adminEmail = email;
  next();
});

router.use(organizerEventContent);

type DiscordLinkInfo = { active: boolean; linkedAt: Date };
type DiscordLinks = Map<number, DiscordLinkInfo> | null;

// Errors meaning the website can't see the Discord bot's table: no permission
// yet (42501), or the bot hasn't created it (42P01, 3F000).
function isDiscordUnavailable(err: unknown): boolean {
  const code =
    (err as { code?: string })?.code ??
    (err as { cause?: { code?: string } })?.cause?.code;
  return code === "42501" || code === "42P01" || code === "3F000";
}

// The bot's verification records for these registrations, keyed by
// registration ID; null if the website can't read them.
async function loadDiscordLinks(ids: number[]): Promise<DiscordLinks> {
  if (ids.length === 0) return new Map();
  try {
    const rows = await db
      .select({
        registrationId: discordParticipantLinksTable.registrationId,
        active: discordParticipantLinksTable.active,
        linkedAt: discordParticipantLinksTable.linkedAt,
      })
      .from(discordParticipantLinksTable)
      // One bound array keeps bulk exports from building 1,000 SQL placeholders.
      .where(sql`${discordParticipantLinksTable.registrationId} = ANY(${`{${ids.join(",")}}`}::integer[])`);
    return new Map(
      rows.map((row) => [
        row.registrationId,
        { active: row.active, linkedAt: row.linkedAt },
      ]),
    );
  } catch (err) {
    if (isDiscordUnavailable(err)) return null;
    throw err;
  }
}

type DiscordTeamInfo = { name: string; memberCount: number };
type DiscordTeams = Map<number, DiscordTeamInfo> | null;

// The Discord bot's /team team for each of these registrations, keyed by
// registration ID; null if the website can't read the bot's team tables.
async function loadDiscordTeams(ids: number[]): Promise<DiscordTeams> {
  if (ids.length === 0) return new Map();
  try {
    const rows = await db
      .select({
        registrationId: discordParticipantLinksTable.registrationId,
        teamId: discordTeamsTable.id,
        name: discordTeamsTable.name,
      })
      .from(discordTeamMembersTable)
      .innerJoin(
        discordParticipantLinksTable,
        eq(
          discordParticipantLinksTable.id,
          discordTeamMembersTable.participantLinkId,
        ),
      )
      .innerJoin(
        discordTeamsTable,
        eq(discordTeamsTable.id, discordTeamMembersTable.teamId),
      )
      // One bound array keeps bulk exports from building 1,000 SQL placeholders.
      .where(sql`${discordParticipantLinksTable.registrationId} = ANY(${`{${ids.join(",")}}`}::integer[])`);
    const teamIds = [...new Set(rows.map((row) => row.teamId))];
    const sizes =
      teamIds.length === 0
        ? []
        : await db
            .select({
              teamId: discordTeamMembersTable.teamId,
              size: count(),
            })
            .from(discordTeamMembersTable)
            .where(inArray(discordTeamMembersTable.teamId, teamIds))
            .groupBy(discordTeamMembersTable.teamId);
    const sizeOf = new Map(sizes.map((row) => [row.teamId, Number(row.size)]));
    return new Map(
      rows.map((row) => [
        row.registrationId,
        { name: row.name, memberCount: sizeOf.get(row.teamId) ?? 1 },
      ]),
    );
  } catch (err) {
    if (isDiscordUnavailable(err)) return null;
    throw err;
  }
}

// True when the registration is on a Discord /team team (SQL, for filters).
const onDiscordTeam = () =>
  exists(
    db
      .select({ one: discordTeamMembersTable.id })
      .from(discordTeamMembersTable)
      .innerJoin(
        discordParticipantLinksTable,
        eq(
          discordParticipantLinksTable.id,
          discordTeamMembersTable.participantLinkId,
        ),
      )
      .where(
        eq(discordParticipantLinksTable.registrationId, registrationsTable.id),
      ),
  );

// The team filter. With the bot's records, joining a /team team counts as
// having a team, whatever the person picked when they registered.
function teamStatusCondition(teamStatus: string, useDiscordTeams: boolean): SQL {
  const picked = eq(registrationsTable.teamStatus, teamStatus);
  if (!useDiscordTeams) return picked;
  return teamStatus === "has_team"
    ? or(picked, onDiscordTeam())!
    : and(picked, not(onDiscordTeam()))!;
}

function discordStatus(id: number, links: DiscordLinks) {
  if (links === null) return { status: "unknown" as const, verifiedAt: null };
  const link = links.get(id);
  if (!link) return { status: "not_verified" as const, verifiedAt: null };
  return {
    status: link.active ? ("verified" as const) : ("removed" as const),
    verifiedAt: link.linkedAt,
  };
}

type CodeStatus = "none" | "sent" | "email_failed" | "used" | "expired";
type CodeStatuses = Map<number, CodeStatus>;

// The latest verification code's state for each registration (FR-05). Never
// includes the code or its hash.
async function loadCodeStatuses(ids: number[]): Promise<CodeStatuses> {
  const statuses: CodeStatuses = new Map();
  if (ids.length === 0) return statuses;
  const rows = await db
    .select()
    .from(verificationCodesTable)
    .where(inArray(verificationCodesTable.registrationId, ids))
    .orderBy(desc(verificationCodesTable.id));
  const now = Date.now();
  for (const row of rows) {
    if (statuses.has(row.registrationId)) continue; // newest row wins
    let status: CodeStatus;
    if (row.usedAt) status = "used";
    else if (row.invalidatedAt) status = "none";
    else if (row.expiresAt.getTime() <= now) status = "expired";
    else if (row.emailSentAt) status = "sent";
    else status = "email_failed";
    statuses.set(row.registrationId, status);
  }
  return statuses;
}

function toApi(
  r: Registration,
  links: DiscordLinks,
  teams: DiscordTeams = null,
  codes: CodeStatuses = new Map(),
) {
  const discord = discordStatus(r.id, links);
  const team = teams?.get(r.id);
  return {
    id: r.id,
    name: r.name,
    email: r.email,
    school: r.school,
    class_standing: r.classStanding,
    experience_level: r.experienceLevel,
    discord_username: r.discordUsername,
    team_status: r.teamStatus,
    team_name: r.teamName,
    status: r.status,
    status_updated_at: r.statusUpdatedAt,
    allowed_statuses: STATUS_TRANSITIONS[r.status as RegistrationStatus] ?? [],
    discord_status: discord.status,
    discord_verified_at: discord.verifiedAt,
    source: r.source,
    confirmation_email_sent_at: r.confirmationEmailSentAt,
    verification_code_status: codes.get(r.id) ?? ("none" as const),
    checked_in_at: r.checkedInAt,
    attendance_version: r.attendanceVersion,
    discord_team: team
      ? { name: team.name, member_count: team.memberCount }
      : null,
    created_at: r.createdAt,
  };
}

const forThisEvent = eq(registrationsTable.eventId, EVENT_ID);

// FR-10: authoritative attendance lives on the website's event registration.
// The conditional write locks/rechecks the row and saves both fields together.
// Do not call optional integrations after saving and turn a saved check-in
// into a misleading error if Discord happens to be unavailable.
router.post(
  "/admin/registrations/:id/check-in",
  async (req, res): Promise<void> => {
    const registrationId = parseId(req.params.id);
    if (!registrationId || registrationId > 2_147_483_647) {
      res.status(400).json({ error: "A valid registration ID is required." });
      return;
    }
    try {
      const [checkedIn] = await db
        .update(registrationsTable)
        .set({ checkedInAt: sql`clock_timestamp()`, checkedInBy: req.user!.id,
          attendanceVersion: sql`${registrationsTable.attendanceVersion} + 1` })
        .where(
          and(
            forThisEvent,
            eq(registrationsTable.id, registrationId),
            // Active access (pending or approved). Approval was replaced by
            // Remove/Restore, so registrations stay "pending" (FR-04).
            inArray(registrationsTable.status, ACTIVE_STATUSES),
            isNull(registrationsTable.checkedInAt),
          ),
        )
        .returning();
      if (checkedIn) {
        req.log.info(
          {
            registrationId,
            eventId: checkedIn.eventId,
            organizerId: req.user!.id,
          },
          "Participant checked in",
        );
        res.json({
          registration_id: checkedIn.id,
          event_id: checkedIn.eventId,
          checked_in_at: checkedIn.checkedInAt,
          checked_in_by: checkedIn.checkedInBy,
          attendance_version: checkedIn.attendanceVersion,
        });
        return;
      }
      const [current] = await db
        .select({
          status: registrationsTable.status,
          checkedInAt: registrationsTable.checkedInAt,
        })
        .from(registrationsTable)
        .where(and(forThisEvent, eq(registrationsTable.id, registrationId)));
      if (!current) {
        res
          .status(404)
          .json({ error: "Registration not found for this event." });
      } else if (current.checkedInAt) {
        res
          .status(409)
          .json({
            error:
              `This participant is already checked in at ${current.checkedInAt.toISOString()}. Attendance was not changed.`,
          });
      } else {
        res
          .status(409)
          .json({
            error:
              "This participant was removed from the event, so they can't be checked in. Reload to review their access.",
          });
      }
    } catch (err: unknown) {
      req.log.error({ err, registrationId }, "Check-in could not be confirmed");
      res
        .status(500)
        .json({
          error:
            "Check-in could not be confirmed. Reload attendance before trying again.",
        });
    }
  },
);

router.post("/admin/registrations/:id/undo-check-in", async (req, res): Promise<void> => {
  const id = parseId(req.params.id), parsed = UndoCheckInBody.safeParse(req.body);
  if (!id || id > 2_147_483_647 || !parsed.success ||
      !Number.isSafeInteger(parsed.data.expected_attendance_version) || parsed.data.expected_attendance_version < 0 || parsed.data.expected_attendance_version > 2_147_483_647 ||
      !parsed.data.reason.trim() || parsed.data.reason.trim().length > 1000) {
    res.status(400).json({ error: "Enter a reason (1–1000 characters) and reload the current attendance before correcting it." }); return;
  }
  try {
    const result = await db.transaction(async tx => {
      const [current] = await tx.select().from(registrationsTable)
        .where(and(forThisEvent, eq(registrationsTable.id, id))).for("update");
      if (!current) return { status: 404, error: "Registration not found for this event." } as const;
      if (!current.checkedInAt || current.attendanceVersion !== parsed.data.expected_attendance_version)
        return { status: 409, error: "Attendance changed or is no longer checked in. Reload before correcting it." } as const;
      const version = current.attendanceVersion + 1;
      await tx.update(registrationsTable).set({ checkedInAt: null, checkedInBy: null, attendanceVersion: version })
        .where(eq(registrationsTable.id, id));
      await tx.insert(attendanceCorrectionsTable).values({ registrationId: id, eventId: current.eventId,
        reason: parsed.data.reason.trim(), originalCheckedInAt: current.checkedInAt,
        originalCheckedInBy: current.checkedInBy, correctedBy: req.user!.id,
        correctedByEmail: res.locals.adminEmail as string, attendanceVersion: version });
      return { status: 200, data: { registration_id: id, event_id: current.eventId,
        checked_in_at: null, checked_in_by: null, attendance_version: version } } as const;
    });
    if (result.status !== 200) { res.status(result.status).json({ error: result.error }); return; }
    res.json(result.data);
  } catch (err) {
    req.log.error({ err, registrationId: id }, "Attendance correction could not be confirmed");
    res.status(500).json({ error: "Correction could not be confirmed. Reload attendance before retrying; no partial correction was saved." });
  }
});

router.get("/admin/registrations/:id/attendance-corrections", async (req, res): Promise<void> => {
  const id = parseId(req.params.id);
  if (!id || id > 2_147_483_647) { res.status(400).json({ error: "A valid registration ID is required." }); return; }
  try {
    const [registration] = await db.select({ id: registrationsTable.id }).from(registrationsTable)
      .where(and(forThisEvent, eq(registrationsTable.id, id)));
    if (!registration) { res.status(404).json({ error: "Registration not found for this event." }); return; }
    const rows = await db.select().from(attendanceCorrectionsTable)
      .where(and(eq(attendanceCorrectionsTable.registrationId, id), eq(attendanceCorrectionsTable.eventId, EVENT_ID)))
      .orderBy(desc(attendanceCorrectionsTable.id));
    res.json({ corrections: rows.map(r => ({ id: r.id, reason: r.reason,
      original_checked_in_at: r.originalCheckedInAt, original_checked_in_by: r.originalCheckedInBy,
      corrected_by: r.correctedBy, corrected_by_email: r.correctedByEmail, corrected_at: r.correctedAt,
      attendance_version: r.attendanceVersion })) });
  } catch (err) {
    req.log.error({ err, registrationId: id }, "Attendance correction history unavailable");
    res.status(500).json({ error: "Correction history could not be loaded. Please try again." });
  }
});

router.get("/admin/registrations", async (req, res): Promise<void> => {
  const parsed = ListRegistrationsQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const {
    search,
    experience_level,
    team_status,
    access,
    class_standing,
    discord,
    check_in,
    limit,
    offset,
  } = parsed.data;

  const conditions: SQL[] = [forThisEvent];
  if (search) {
    conditions.push(
      or(
        ilike(registrationsTable.name, `%${search}%`),
        ilike(registrationsTable.email, `%${search}%`),
        ilike(registrationsTable.school, `%${search}%`),
        ilike(registrationsTable.discordUsername, `%${search}%`),
        ilike(registrationsTable.teamName, `%${search}%`),
      )!,
    );
  }
  if (experience_level) {
    conditions.push(eq(registrationsTable.experienceLevel, experience_level));
  }
  if (class_standing) {
    conditions.push(eq(registrationsTable.classStanding, class_standing));
  }
  if (check_in) {
    conditions.push(
      check_in === "checked_in"
        ? isNotNull(registrationsTable.checkedInAt)
        : isNull(registrationsTable.checkedInAt),
    );
  }
  if (discord) {
    // Verified = an active link in the Discord bot's records.
    const verified = exists(
      db
        .select({ one: discordParticipantLinksTable.id })
        .from(discordParticipantLinksTable)
        .where(
          and(
            eq(
              discordParticipantLinksTable.registrationId,
              registrationsTable.id,
            ),
            eq(discordParticipantLinksTable.active, true),
          ),
        ),
    );
    conditions.push(discord === "verified" ? verified : not(verified));
  }
  if (access) {
    conditions.push(
      inArray(
        registrationsTable.status,
        access === "active" ? ACTIVE_STATUSES : REMOVED_STATUSES,
      ),
    );
  }
  const runQuery = (useDiscordTeams: boolean) => {
    const whereClause = and(
      ...conditions,
      ...(team_status
        ? [teamStatusCondition(team_status, useDiscordTeams)]
        : []),
    );
    return Promise.all([
      db
        .select()
        .from(registrationsTable)
        .where(whereClause)
        .orderBy(registrationsTable.createdAt)
        .limit(limit)
        .offset(offset),
      db.select({ count: count() }).from(registrationsTable).where(whereClause),
    ]);
  };

  let registrations: Registration[];
  let totalResult: { count: number }[];
  try {
    try {
      [registrations, totalResult] = await runQuery(true);
    } catch (err) {
      // Without the bot's team tables, filter on the registration answer.
      if (!team_status || discord || !isDiscordUnavailable(err)) throw err;
      [registrations, totalResult] = await runQuery(false);
    }
  } catch (err) {
    if (discord && isDiscordUnavailable(err)) {
      res.status(503).json({
        error:
          "Discord verification status isn't available, so this filter can't be used yet.",
      });
      return;
    }
    throw err;
  }

  const ids = registrations.map((r) => r.id);
  const [links, teams, codes] = await Promise.all([
    loadDiscordLinks(ids),
    loadDiscordTeams(ids),
    loadCodeStatuses(ids),
  ]);
  res.json({
    registrations: registrations.map((r) => toApi(r, links, teams, codes)),
    total: Number(totalResult[0]?.count ?? 0),
  });
});

router.delete("/admin/registrations/:id", async (req, res): Promise<void> => {
  const rawId = req.params.id;
  const registrationId = Number(rawId);

  if (
    !/^\d+$/.test(rawId) ||
    !Number.isSafeInteger(registrationId) ||
    registrationId < 1
  ) {
    res.status(400).json({ error: "A valid registration ID is required." });
    return;
  }

  const deleted = await db
    .delete(registrationsTable)
    .where(and(eq(registrationsTable.id, registrationId), forThisEvent))
    .returning({ id: registrationsTable.id });

  if (deleted.length === 0) {
    res.status(404).json({ error: "Registration not found." });
    return;
  }

  res.status(204).send();
});

function parseId(raw: string): number | null {
  const id = Number(raw);
  return /^\d+$/.test(raw) && Number.isSafeInteger(id) && id >= 1 ? id : null;
}

class StatusChangeError extends Error {
  constructor(
    readonly httpStatus: number,
    message: string,
  ) {
    super(message);
  }
}

// Discord usernames are 2–32 characters of a-z, 0-9, "_" and "." with no two
// periods in a row. Normalized the same way the bot does before /verify
// compares them, so a fixed username is one the bot will match.
const DISCORD_USERNAME = /^(?!.*\.\.)[a-z0-9_.]{2,32}$/;
function normalizeDiscordUsername(input: string): string | null {
  const normalized = input
    .trim()
    .toLowerCase()
    .replace(/^@/, "")
    .replace(/#\d{1,4}$/, "");
  return DISCORD_USERNAME.test(normalized) ? normalized : null;
}

function isUniqueViolation(err: unknown): boolean {
  const code =
    (err as { code?: string })?.code ??
    (err as { cause?: { code?: string } })?.cause?.code;
  return code === "23505";
}

// Lets organizers fix a registration's details, most often a Discord username
// entered wrong (or a display name), so the person can run /verify again.
// Access is changed through the status endpoint instead, which records history.
router.patch("/admin/registrations/:id", async (req, res): Promise<void> => {
  const registrationId = parseId(req.params.id);
  const parsed = UpdateRegistrationBody.safeParse(req.body);
  if (!registrationId || !parsed.success) {
    res
      .status(400)
      .json({ error: "Some fields are missing or invalid. Please check them." });
    return;
  }
  const input = parsed.data;

  const name = input.name.trim();
  const school = input.school.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || !school) {
    res.status(400).json({ error: "Name and school can't be empty." });
    return;
  }
  if (!/^[^\s@]+@[^\s@]+\.edu$/.test(email)) {
    res.status(400).json({ error: "A .edu email address is required." });
    return;
  }
  let discordUsername: string | null = null;
  if (input.discord_username?.trim()) {
    discordUsername = normalizeDiscordUsername(input.discord_username);
    if (!discordUsername) {
      res.status(400).json({
        error:
          "That isn't a valid Discord username. Usernames are 2–32 lowercase letters, numbers, underscores or periods (not a display name).",
      });
      return;
    }
  }
  const teamStatus = input.team_status ?? null;
  const teamName =
    teamStatus === "has_team" ? input.team_name?.trim() || null : null;

  try {
    const [before] = await db
      .select()
      .from(registrationsTable)
      .where(and(eq(registrationsTable.id, registrationId), forThisEvent));
    if (!before) {
      res.status(404).json({ error: "Registration not found." });
      return;
    }
    const changes = {
      name,
      email,
      school,
      classStanding: input.class_standing,
      experienceLevel: input.experience_level,
      discordUsername,
      teamStatus,
      teamName,
    };
    const [updated] = await db
      .update(registrationsTable)
      .set(changes)
      .where(and(eq(registrationsTable.id, registrationId), forThisEvent))
      .returning();
    if (!updated) {
      res.status(404).json({ error: "Registration not found." });
      return;
    }
    // Which fields changed and by whom, without the values (NFR-02).
    const changedFields = (Object.keys(changes) as (keyof typeof changes)[])
      .filter((key) => before[key] !== updated[key]);
    req.log.info(
      { registrationId, changedFields, changedBy: req.user!.id },
      "Organizer edited a registration",
    );
    res.json(
      toApi(
        updated,
        await loadDiscordLinks([updated.id]),
        await loadDiscordTeams([updated.id]),
        await loadCodeStatuses([updated.id]),
      ),
    );
  } catch (err: unknown) {
    if (isUniqueViolation(err)) {
      res
        .status(409)
        .json({ error: "Another registration already uses this email." });
      return;
    }
    req.log.error({ err, registrationId }, "Failed to edit registration");
    res
      .status(500)
      .json({ error: "The changes couldn't be saved. Please try again." });
  }
});

// FR-04: change a registration's status. The request carries the status the
// organizer saw; if someone else changed it since, the change is refused so
// they can reload instead of overwriting. The new status and its history row
// are saved together.
router.patch(
  "/admin/registrations/:id/status",
  async (req, res): Promise<void> => {
    const registrationId = parseId(req.params.id);
    const parsed = UpdateRegistrationStatusBody.safeParse(req.body);
    if (!registrationId || !parsed.success) {
      res
        .status(400)
        .json({ error: "A valid registration and status are required." });
      return;
    }
    const { status: nextStatus, expected_status } = parsed.data;

    try {
      const updated = await db.transaction(async (tx) => {
        const [current] = await tx
          .select()
          .from(registrationsTable)
          .where(and(eq(registrationsTable.id, registrationId), forThisEvent))
          .for("update");
        if (!current) {
          throw new StatusChangeError(404, "Registration not found.");
        }
        if (current.status !== expected_status) {
          throw new StatusChangeError(
            409,
            `Someone else already changed this registration to "${current.status}". Reload to see the latest.`,
          );
        }
        const allowed =
          STATUS_TRANSITIONS[current.status as RegistrationStatus] ?? [];
        if (!allowed.includes(nextStatus)) {
          throw new StatusChangeError(
            400,
            `A registration can't go from "${current.status}" to "${nextStatus}".`,
          );
        }

        const now = new Date();
        const [row] = await tx
          .update(registrationsTable)
          .set({ status: nextStatus, statusUpdatedAt: now })
          .where(eq(registrationsTable.id, registrationId))
          .returning();
        await tx.insert(registrationStatusChangesTable).values({
          registrationId,
          fromStatus: current.status,
          toStatus: nextStatus,
          changedByUserId: req.user!.id,
          changedByEmail: res.locals.adminEmail as string,
          changedAt: now,
        });
        // FR-05: someone who is removed can't use an outstanding code.
        if (REMOVED_STATUSES.includes(nextStatus)) {
          await invalidateVerificationCodes(registrationId, tx);
        }
        return row;
      });

      res.json(
        toApi(
          updated,
          await loadDiscordLinks([updated.id]),
          await loadDiscordTeams([updated.id]),
          await loadCodeStatuses([updated.id]),
        ),
      );
    } catch (err: unknown) {
      if (err instanceof StatusChangeError) {
        res.status(err.httpStatus).json({ error: err.message });
        return;
      }
      req.log.error(
        { err, registrationId },
        "Failed to change registration status",
      );
      res
        .status(500)
        .json({ error: "The status couldn't be changed. Please try again." });
    }
  },
);

router.get(
  "/admin/registrations/:id/history",
  async (req, res): Promise<void> => {
    const registrationId = parseId(req.params.id);
    if (!registrationId) {
      res.status(400).json({ error: "A valid registration ID is required." });
      return;
    }
    const [registration] = await db
      .select({ id: registrationsTable.id })
      .from(registrationsTable)
      .where(and(eq(registrationsTable.id, registrationId), forThisEvent));
    if (!registration) {
      res.status(404).json({ error: "Registration not found." });
      return;
    }
    const changes = await db
      .select()
      .from(registrationStatusChangesTable)
      .where(eq(registrationStatusChangesTable.registrationId, registrationId))
      .orderBy(
        registrationStatusChangesTable.changedAt,
        registrationStatusChangesTable.id,
      );
    res.json({
      changes: changes.map((c) => ({
        from_status: c.fromStatus,
        to_status: c.toStatus,
        changed_by_email: c.changedByEmail,
        changed_at: c.changedAt,
      })),
    });
  },
);

router.post(
  "/admin/registrations/:id/resend-confirmation",
  async (req, res): Promise<void> => {
    const registrationId = Number(req.params.id);
    if (!Number.isSafeInteger(registrationId) || registrationId < 1) {
      res.status(400).json({ error: "A valid registration ID is required." });
      return;
    }

    const [registration] = await db
      .select()
      .from(registrationsTable)
      .where(and(eq(registrationsTable.id, registrationId), forThisEvent));
    if (!registration) {
      res.status(404).json({ error: "Registration not found." });
      return;
    }

    try {
      await sendRegistrationConfirmation({
        name: registration.name,
        email: registration.email,
        discordUsername: registration.discordUsername,
      });
    } catch (err: unknown) {
      req.log.error(
        { err, registrationId },
        "Resending the confirmation email failed",
      );
      res.status(502).json({
        error: "The email provider rejected the email. Check the server logs.",
      });
      return;
    }

    const sentAt = new Date();
    await db
      .update(registrationsTable)
      .set({ confirmationEmailSentAt: sentAt })
      .where(eq(registrationsTable.id, registrationId));
    res.json({ confirmation_email_sent_at: sentAt });
  },
);

// FR-05: issue a new single-use Discord verification code and email it. Also
// the retry for a failed email: the plaintext code isn't stored, so a retry
// issues a replacement and the earlier unused code stops working.
router.post(
  "/admin/registrations/:id/verification-code",
  async (req, res): Promise<void> => {
    const registrationId = parseId(req.params.id);
    if (!registrationId) {
      res.status(400).json({ error: "A valid registration ID is required." });
      return;
    }

    const outcome = await issueAndSendVerificationCode(
      registrationId,
      req.log,
    );
    if (!outcome.ok) {
      if (outcome.reason === "not_found") {
        res.status(404).json({ error: "Registration not found." });
      } else {
        res.status(409).json({
          error:
            "This registration has been removed, so it can't receive a verification code.",
        });
      }
      return;
    }
    req.log.info(
      { registrationId, emailSent: outcome.emailSent, requestedBy: req.user!.id },
      "Organizer issued a verification code",
    );
    res.json({ email_sent: outcome.emailSent });
  },
);

router.get("/admin/stats", async (_req, res): Promise<void> => {
  const [totalResult, byLevel, byTeam, byStatus, checkedIn] = await Promise.all([
    db.select({ count: count() }).from(registrationsTable).where(forThisEvent),
    db
      .select({ key: registrationsTable.experienceLevel, count: count() })
      .from(registrationsTable)
      .where(forThisEvent)
      .groupBy(registrationsTable.experienceLevel),
    db
      .select({ key: registrationsTable.teamStatus, count: count() })
      .from(registrationsTable)
      .where(forThisEvent)
      .groupBy(registrationsTable.teamStatus),
    db
      .select({ key: registrationsTable.status, count: count() })
      .from(registrationsTable)
      .where(forThisEvent)
      .groupBy(registrationsTable.status),
    db
      .select({ count: count() })
      .from(registrationsTable)
      .where(and(forThisEvent, isNotNull(registrationsTable.checkedInAt))),
  ]);

  // Active registrations with an active Discord verification.
  let discordVerified: number | null;
  try {
    const [row] = await db
      .select({ count: count() })
      .from(discordParticipantLinksTable)
      .innerJoin(
        registrationsTable,
        eq(registrationsTable.id, discordParticipantLinksTable.registrationId),
      )
      .where(
        and(
          forThisEvent,
          eq(discordParticipantLinksTable.active, true),
          inArray(registrationsTable.status, ACTIVE_STATUSES),
        ),
      );
    discordVerified = Number(row?.count ?? 0);
  } catch (err) {
    if (!isDiscordUnavailable(err)) throw err;
    discordVerified = null;
  }

  // Active registrations still looking: they said "looking" and aren't on a
  // Discord /team team (just their registration answer if the bot's team
  // records can't be read).
  const lookingFor = (useDiscordTeams: boolean) =>
    db
      .select({ count: count() })
      .from(registrationsTable)
      .where(
        and(
          forThisEvent,
          inArray(registrationsTable.status, ACTIVE_STATUSES),
          teamStatusCondition("looking", useDiscordTeams),
        ),
      );
  let lookingRows: { count: number }[];
  try {
    lookingRows = await lookingFor(true);
  } catch (err) {
    if (!isDiscordUnavailable(err)) throw err;
    lookingRows = await lookingFor(false);
  }

  const tally = (rows: { key: string | null; count: number }[]) =>
    Object.fromEntries(
      rows.map((row) => [row.key ?? "unknown", Number(row.count)]),
    );

  res.json({
    total: Number(totalResult[0]?.count ?? 0),
    by_experience_level: tally(byLevel),
    by_team_status: tally(byTeam),
    by_status: tally(byStatus),
    discord_verified: discordVerified,
    checked_in: Number(checkedIn[0]?.count ?? 0),
    looking_for_team: Number(lookingRows[0]?.count ?? 0),
  });
});

// Quote values for CSV, and neutralize spreadsheet formulas: a value starting
// with = + - @ (or tab/return) would run as a formula in Excel or Sheets.
function csvCell(value: string | number | Date | null | undefined): string {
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


router.get("/admin/export", async (_req, res): Promise<void> => {
  // FR-16: Filter exported participants by attendance.
  const checkInFilter = _req.query.check_in;

  if (
    checkInFilter !== undefined &&
    checkInFilter !== "checked_in" &&
    checkInFilter !== "not_checked_in"
  ) {
    res.status(400).json({ error: "Invalid attendance filter" });
    return;
  }

  const conditions: SQL[] = [forThisEvent];
  
  // FR-16: Filter exported participants by experience level.
  const experienceLevel = _req.query.experience_level;

  if (experienceLevel !== undefined) {
    if (typeof experienceLevel !== "string" || !experienceLevel.trim()) {
      res.status(400).json({ error: "Invalid experience level filter" });
      return;
    }

    conditions.push(
      eq(registrationsTable.experienceLevel, experienceLevel)
    );
  }

  // FR-16: Filter exported participants by class standing.
  const classStanding = _req.query.class_standing;

  if (classStanding !== undefined) {
    if (typeof classStanding !== "string" || !classStanding.trim()) {
      res.status(400).json({ error: "Invalid class standing filter" });
      return;
    }

    conditions.push(
      eq(registrationsTable.classStanding, classStanding)
    );
  }

  // FR-16: Filter exported participants by registration access.
  const accessFilter = _req.query.access;

  if (accessFilter !== undefined) {
    if (accessFilter !== "active" && accessFilter !== "removed") {
      res.status(400).json({ error: "Invalid access filter" });
      return;
    }

    conditions.push(
      inArray(
        registrationsTable.status,
        accessFilter === "active" ? ACTIVE_STATUSES : REMOVED_STATUSES
      )
    );
  }

  // FR-16: Filter exported participants by search.
  const searchFilter = _req.query.search;

  if (searchFilter !== undefined) {
    if (typeof searchFilter !== "string") {
      res.status(400).json({ error: "Invalid search filter" });
      return;
    }

    if (searchFilter.trim()) {
      conditions.push(
        or(
          ilike(registrationsTable.name, `%${searchFilter}%`),
          ilike(registrationsTable.email, `%${searchFilter}%`),
          ilike(registrationsTable.school, `%${searchFilter}%`),
          ilike(registrationsTable.discordUsername, `%${searchFilter}%`),
          ilike(registrationsTable.teamName, `%${searchFilter}%`)
        )!
      );
    }
  }

  // FR-16: Filter exported participants by Discord verification.
  const discordFilter = _req.query.discord;

  if (discordFilter !== undefined) {
    if (discordFilter !== "verified" && discordFilter !== "not_verified") {
      res.status(400).json({ error: "Invalid Discord filter" });
      return;
    }

    const verified = exists(
      db
        .select({ one: discordParticipantLinksTable.id })
        .from(discordParticipantLinksTable)
        .where(
          and(
            eq(
              discordParticipantLinksTable.registrationId,
              registrationsTable.id
            ),
            eq(discordParticipantLinksTable.active, true)
          )
        )
    );

    conditions.push(
      discordFilter === "verified" ? verified : not(verified)
    );
  }

  // FR-16: Filter exported participants by team status.
  const teamStatusFilter = _req.query.team_status;

  if (teamStatusFilter !== undefined) {
    if (
      teamStatusFilter !== "has_team" &&
      teamStatusFilter !== "looking" &&
      teamStatusFilter !== "solo"
    ) {
      res.status(400).json({ error: "Invalid team status filter" });
      return;
    }

    
  // Team status will be applied when running the export query.
    
  }



  if (checkInFilter === "checked_in") {
    conditions.push(isNotNull(registrationsTable.checkedInAt));
  } else if (checkInFilter === "not_checked_in") {
    conditions.push(isNull(registrationsTable.checkedInAt));
  }

  
  // FR-16: Fall back to registration answers if Discord team tables are unavailable.
  const runExportQuery = (useDiscordTeams: boolean) =>
    db
      .select()
      .from(registrationsTable)
      .where(
        and(
          ...conditions,
          ...(teamStatusFilter
            ? [teamStatusCondition(teamStatusFilter, useDiscordTeams)]
            : [])
        )
      )
      .orderBy(registrationsTable.createdAt);

  let registrations: Registration[];

  try {
    registrations = await runExportQuery(true);
  } catch (err) {
    if (
      !teamStatusFilter ||
      discordFilter ||
      !isDiscordUnavailable(err)
    ) {
      if (discordFilter && isDiscordUnavailable(err)) {
        res.status(503).json({
          error: "Discord verification data is currently unavailable.",
        });
        return;
      }
      throw err;
    }

    registrations = await runExportQuery(false);
  }


  const columns = [
    "event_id",
    "exported_at",
    "id",
    "name",
    "email",
    "school",
    "class_standing",
    "experience_level",
    "discord_username",
    "team_status",
    "team_name",
    "discord_team",
    "status",
    "discord_status",
    "discord_verified_at",
    "source",
    "confirmation_email_sent_at",
    "checked_in_at",
    "created_at",
  ] as const;
  
  // FR-16: Allow organizers to select which fields to export.
  // Only fields in the approved list can be exported.
  
  // FR-16: Validate the requested CSV fields.
  const fieldsParam = _req.query.fields;

  if (
    fieldsParam !== undefined &&
    typeof fieldsParam !== "string"
  ) {
    res.status(400).json({
      error: "Invalid CSV export fields",
    });
    return;
  }

  const requestedFields =
    typeof fieldsParam === "string"
      ? fieldsParam.split(",").map((field) => field.trim())
      : null;


  if (requestedFields && (
    requestedFields.length === 0 ||
    requestedFields.some((field) => field === "") ||
    requestedFields.some((field) => !columns.includes(field as typeof columns[number]))
  )) {
    res.status(400).json({ error: "Invalid CSV export fields" });
    return;
  }

  
  // FR-16: Always include event metadata in CSV exports.
  const selectedColumns = requestedFields
    ? [
        "event_id",
        "exported_at",
        ...requestedFields.filter(
          (field) => field !== "event_id" && field !== "exported_at"
        ),
      ]
    : [...columns];


  const ids = registrations.map((r) => r.id);
  const [links, teams] = await Promise.all([
    loadDiscordLinks(ids),
    loadDiscordTeams(ids),
  ]);
  const exportedAt = new Date().toISOString();

  const rows = registrations.map((r) => {
    const api = {
      ...toApi(r, links, teams),
      event_id: EVENT_ID,
      exported_at: exportedAt,
      discord_team: teams?.get(r.id)?.name,
    };

  return selectedColumns
    
    .map((column) =>
      csvCell(api[column as keyof typeof api] as string | number | Date | null | undefined)
    )

    .join(",");
});

  res.setHeader("Content-Type", "text/csv");
  res.setHeader(
    "Content-Disposition",
    `attachment; filename="registrations-${new Date().toISOString().split("T")[0]}.csv"`,
  );
  res.send([selectedColumns.join(","), ...rows].join("\n") + "\n");
});

export default router;
