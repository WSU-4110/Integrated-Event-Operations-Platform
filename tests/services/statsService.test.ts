import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { buildStatsEmbed, workshopFillText } from '../../src/components/embeds/statsEmbeds.js';
import type { ParticipantLink } from '../../src/database/schema/index.js';
import { createStatsService, percent, type StatsService } from '../../src/services/statsService.js';
import { createWorkshopService } from '../../src/services/workshopService.js';
import { createTestDatabase, type TestDatabase } from '../helpers/testDatabase.js';

const NOW = new Date('2026-11-14T15:00:00Z');
const HOUR = 3_600_000;

let t: TestDatabase;
let stats: StatsService;

beforeEach(async () => {
  t = await createTestDatabase();
  stats = createStatsService(t.repos);
});
afterEach(async () => {
  await t.close();
});

let seq = 0;
/** A website registration, linked to Discord when `verified` is set. */
async function person(status = 'approved', verified = true): Promise<ParticipantLink | null> {
  const registrationId = await t.addRegistration({ email: `s${++seq}@wayne.edu`, status });
  if (!verified) return null;
  const created = await t.repos.links.create({
    discordUserId: String(500000000000000000n + BigInt(registrationId)),
    registrationId,
    linkedBy: null,
  });
  if (!created.ok) throw new Error('link failed');
  return created.link;
}

async function checkIn(link: ParticipantLink): Promise<void> {
  await t.pg.query(
    'UPDATE discord_bot.participant_links SET checked_in = true, checked_in_at = now() WHERE id = $1',
    [link.id],
  );
}

describe('stats snapshot', () => {
  it('is all zeros before anyone registers, with no check-in rate', async () => {
    expect(await stats.snapshot()).toEqual({
      registered: 0,
      waitlisted: 0,
      verified: 0,
      checkedIn: 0,
      checkInPercent: null,
      teams: 0,
      onTeams: 0,
      workshops: [],
    });
  });

  it('counts registered, verified and checked in, skipping inactive links', async () => {
    const a = (await person('approved'))!;
    await person('pending');
    await person('approved', false);
    await person('waitlisted', false);
    await person('declined', false);
    await t.addRegistration({ email: 'other@wayne.edu', eventId: 'another-event' });
    const gone = (await person('approved'))!;
    await checkIn(a);
    await checkIn(gone);
    await t.repos.links.setActive([gone.id], false);

    const snapshot = await stats.snapshot();
    expect(snapshot).toMatchObject({ registered: 4, waitlisted: 1, verified: 2, checkedIn: 1 });
    expect(snapshot.checkInPercent).toBe(25);
  });

  it('reports teams with their members, and workshop fill', async () => {
    const owner = (await person())!;
    const member = (await person())!;
    const created = await t.repos.teams.createWithOwner(
      { name: 'Neural Ninjas', description: '', skillsNeeded: [] },
      owner.id,
    );
    if (!created.ok) throw new Error('team failed');
    await t.repos.teams.withLock(created.team.id, (team) => team.addMember(member.id));

    const workshops = createWorkshopService(t.repos, { now: () => NOW });
    const saved = await workshops.create({
      name: 'AI Fundamentals',
      description: '',
      speaker: null,
      startTime: new Date(NOW.getTime() + HOUR),
      endTime: new Date(NOW.getTime() + 2 * HOUR),
      location: 'Room 204',
      capacity: 1,
    });
    if (saved.kind !== 'saved') throw new Error(saved.kind);
    await workshops.register(saved.workshop.id, owner);
    await workshops.register(saved.workshop.id, member, { joinWaitlist: true });

    expect(await stats.snapshot()).toMatchObject({
      teams: 1,
      onTeams: 2,
      workshops: [{ name: 'AI Fundamentals', registered: 1, capacity: 1, waitlisted: 1 }],
    });
  });
});

describe('percent', () => {
  it('rounds to a whole number and returns null for nothing to divide by', () => {
    expect(percent(1, 3)).toBe(33);
    expect(percent(2, 3)).toBe(67);
    expect(percent(5, 5)).toBe(100);
    expect(percent(0, 0)).toBeNull();
  });
});

describe('stats embed', () => {
  const empty = {
    registered: 0,
    waitlisted: 0,
    verified: 0,
    checkedIn: 0,
    checkInPercent: null,
    teams: 0,
    onTeams: 0,
    workshops: [],
  };

  it('shows a dash for the check-in rate when nobody has registered', () => {
    const fields = buildStatsEmbed(empty, NOW).toJSON().fields!;
    expect(fields.find((f) => f.name === 'Checked in')?.value).toBe('0 (—)');
    expect(fields.find((f) => f.name === 'Workshops')?.value).toBe('No workshops yet.');
  });

  it('cuts a long workshop list short so it fits in one field', () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      name: `Workshop number ${i} with a long name`,
      registered: 10,
      capacity: 30,
      waitlisted: 2,
    }));
    const text = workshopFillText(many);
    expect(text.length).toBeLessThanOrEqual(1024);
    expect(text).toMatch(/…and \d+ more$/);
    expect(workshopFillText(many.slice(0, 1))).toBe(
      '**Workshop number 0 with a long name**: 10/30 (+2 waitlisted)',
    );
  });
});
