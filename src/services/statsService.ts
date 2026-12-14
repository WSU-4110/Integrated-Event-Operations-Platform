import type { Repositories } from '../database/repositories/index.js';
import { ELIGIBLE_STATUSES } from '../database/website/registrations.js';

// /admin stats (Phase 6): a turnout snapshot for organizers. Read fresh on
// every call, so the numbers always match the database.

export interface WorkshopFill {
  name: string;
  registered: number;
  capacity: number;
  waitlisted: number;
}

export interface EventStats {
  /** Website registrations with access (pending or approved). */
  registered: number;
  waitlisted: number;
  /** Discord accounts linked to an active registration. */
  verified: number;
  checkedIn: number;
  /** Checked in as a whole percent of registered; null before anyone registers. */
  checkInPercent: number | null;
  teams: number;
  onTeams: number;
  workshops: WorkshopFill[];
}

export interface StatsService {
  snapshot(): Promise<EventStats>;
}

/** Whole-number percentage, or null when there is nothing to divide by. */
export function percent(part: number, whole: number): number | null {
  return whole > 0 ? Math.round((part / whole) * 100) : null;
}

export function createStatsService(
  repos: Pick<Repositories, 'registrations' | 'links' | 'teams' | 'workshops'>,
): StatsService {
  return {
    async snapshot() {
      const [statuses, links, teams, workshops] = await Promise.all([
        repos.registrations.countByStatus(),
        repos.links.listAll(),
        repos.teams.listAll(),
        repos.workshops.listAll(),
      ]);

      const registered = ELIGIBLE_STATUSES.reduce((sum, s) => sum + (statuses.get(s) ?? 0), 0);
      // A link goes inactive when its registration is waitlisted, declined or
      // deleted, so inactive links count as neither verified nor checked in.
      const active = links.filter((link) => link.active);
      const checkedIn = active.filter((link) => link.checkedIn).length;

      return {
        registered,
        waitlisted: statuses.get('waitlisted') ?? 0,
        verified: active.length,
        checkedIn,
        checkInPercent: percent(checkedIn, registered),
        teams: teams.length,
        onTeams: teams.reduce((sum, team) => sum + team.memberCount, 0),
        workshops: workshops.map(({ name, registered, capacity, waitlisted }) => ({
          name,
          registered,
          capacity,
          waitlisted,
        })),
      };
    },
  };
}
