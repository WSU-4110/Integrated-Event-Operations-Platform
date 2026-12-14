import { EmbedBuilder } from 'discord.js';
import type { EventStats, WorkshopFill } from '../../services/statsService.js';
import { Colors } from './theme.js';

/** Discord's limit for one embed field's value. */
const FIELD_VALUE_LIMIT = 1024;
/** Room kept for the "…and N more" line. */
const MORE_LINE_RESERVE = 24;

function workshopLine(w: WorkshopFill): string {
  const waitlist = w.waitlisted > 0 ? ` (+${w.waitlisted} waitlisted)` : '';
  return `**${w.name}**: ${w.registered}/${w.capacity}${waitlist}`;
}

/** One line per workshop, cut short with "…and N more" to fit in a field. */
export function workshopFillText(workshops: readonly WorkshopFill[]): string {
  if (workshops.length === 0) return 'No workshops yet.';
  const lines: string[] = [];
  let length = 0;
  for (const [i, w] of workshops.entries()) {
    const line = workshopLine(w);
    if (length + line.length + 1 > FIELD_VALUE_LIMIT - MORE_LINE_RESERVE) {
      lines.push(`…and ${workshops.length - i} more`);
      break;
    }
    lines.push(line);
    length += line.length + 1;
  }
  return lines.join('\n');
}

/** The organizer-only /admin stats reply. */
export function buildStatsEmbed(stats: EventStats, now: Date): EmbedBuilder {
  const rate = stats.checkInPercent === null ? '—' : `${stats.checkInPercent}%`;
  return new EmbedBuilder()
    .setColor(Colors.brand)
    .setTitle('📊 BuilderWars stats')
    .addFields(
      { name: 'Registered', value: String(stats.registered), inline: true },
      { name: 'Verified', value: String(stats.verified), inline: true },
      { name: 'Checked in', value: `${stats.checkedIn} (${rate})`, inline: true },
      { name: 'Waitlisted', value: String(stats.waitlisted), inline: true },
      { name: 'Teams', value: `${stats.teams} (${stats.onTeams} members)`, inline: true },
      { name: 'Workshops', value: workshopFillText(stats.workshops) },
    )
    .setFooter({ text: 'Check-in rate is out of registered participants.' })
    .setTimestamp(now);
}
