// Unit tests for src/utils/time.ts (node:test + node:assert/strict).
// Every input is a fixed date, so results never depend on the machine's clock
// or local time zone.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  discordTimestamp,
  formatEventTime,
  isValidTimeZone,
  parseEventTime,
  renderTimePlaceholders,
  type TimestampStyle,
} from '../src/utils/time.js';

const DETROIT = 'America/Detroit';

// Hacking starts at noon Detroit time on Nov 14, 2026 (EST, UTC-5) = 17:00 UTC.
const HACKING_STARTS = new Date(Date.UTC(2026, 10, 14, 17, 0, 0));
const HACKING_STARTS_SECONDS = HACKING_STARTS.getTime() / 1000;

describe('discordTimestamp', () => {
  it('uses the full date-time style (F) by default', () => {
    assert.equal(discordTimestamp(HACKING_STARTS), `<t:${HACKING_STARTS_SECONDS}:F>`);
  });

  it('accepts every Discord timestamp style', () => {
    const styles: TimestampStyle[] = ['t', 'T', 'd', 'D', 'f', 'F', 'R'];
    for (const style of styles) {
      assert.equal(
        discordTimestamp(HACKING_STARTS, style),
        `<t:${HACKING_STARTS_SECONDS}:${style}>`,
      );
    }
  });

  it('rounds milliseconds down to whole seconds', () => {
    assert.equal(discordTimestamp(new Date(1_999), 'R'), '<t:1:R>');
    assert.equal(discordTimestamp(new Date(0), 'R'), '<t:0:R>');
  });

  it('throws on an invalid date', () => {
    assert.throws(() => discordTimestamp(new Date('not a date')), /Invalid date/);
  });
});

describe('renderTimePlaceholders', () => {
  it('replaces a placeholder that has an offset and a style', () => {
    assert.equal(
      renderTimePlaceholders('Hacking starts {t:2026-11-14T12:00:00-05:00|t}!'),
      `Hacking starts <t:${HACKING_STARTS_SECONDS}:t>!`,
    );
  });

  it('uses style F when no style is given, and accepts a Z offset', () => {
    assert.equal(
      renderTimePlaceholders('{t:2026-11-14T17:00:00Z}'),
      `<t:${HACKING_STARTS_SECONDS}:F>`,
    );
  });

  it('replaces every placeholder in the text', () => {
    const end = HACKING_STARTS_SECONDS + 24 * 60 * 60;
    assert.equal(
      renderTimePlaceholders('{t:2026-11-14T12:00:00-05:00|f} to {t:2026-11-15T12:00:00-05:00|R}'),
      `<t:${HACKING_STARTS_SECONDS}:f> to <t:${end}:R>`,
    );
  });

  it('leaves text without valid placeholders unchanged', () => {
    assert.equal(renderTimePlaceholders('No times here.'), 'No times here.');
    assert.equal(renderTimePlaceholders(''), '');
    // "x" is not a Discord style, so the text is not treated as a placeholder.
    const unknownStyle = '{t:2026-11-14T12:00:00-05:00|x}';
    assert.equal(renderTimePlaceholders(unknownStyle), unknownStyle);
  });

  it('throws when a time has no UTC offset', () => {
    assert.throws(() => renderTimePlaceholders('{t:2026-11-14T12:00:00}'), /needs a UTC offset/);
  });

  it('throws when a time cannot be parsed', () => {
    assert.throws(() => renderTimePlaceholders('{t:2026-99-99T12:00:00Z}'), /Invalid time/);
  });
});

describe('parseEventTime', () => {
  it('reads a local time in the event time zone during standard time (EST)', () => {
    assert.deepEqual(parseEventTime('2026-11-14 12:00', DETROIT), HACKING_STARTS);
  });

  it('reads a local time during daylight saving time (EDT, UTC-4)', () => {
    assert.deepEqual(
      parseEventTime('2026-07-04 14:00', DETROIT),
      new Date(Date.UTC(2026, 6, 4, 18, 0)),
    );
  });

  it('accepts a T separator, a one-digit hour and surrounding spaces', () => {
    assert.deepEqual(parseEventTime('2026-11-14T12:00', DETROIT), HACKING_STARTS);
    assert.deepEqual(
      parseEventTime('2026-11-14 9:05', DETROIT),
      new Date(Date.UTC(2026, 10, 14, 14, 5)),
    );
    assert.deepEqual(parseEventTime('   2026-11-14 12:00  ', DETROIT), HACKING_STARTS);
  });

  it('uses an explicit offset instead of the event time zone', () => {
    assert.deepEqual(parseEventTime('2026-11-14T12:00:00-05:00', 'Asia/Tokyo'), HACKING_STARTS);
    assert.deepEqual(parseEventTime('2026-11-14T17:00:00Z', DETROIT), HACKING_STARTS);
  });

  it('returns null for text that is not a time', () => {
    assert.equal(parseEventTime('', DETROIT), null);
    assert.equal(parseEventTime('tomorrow at noon', DETROIT), null);
    assert.equal(parseEventTime('11/14/2026 12:00', DETROIT), null);
    assert.equal(parseEventTime('2026-13-01T00:00:00Z', DETROIT), null);
  });

  it('returns null for impossible dates and times', () => {
    assert.equal(parseEventTime('2026-02-30 10:00', DETROIT), null);
    assert.equal(parseEventTime('2026-11-14 25:00', DETROIT), null);
    assert.equal(parseEventTime('2026-11-14 12:60', DETROIT), null);
  });

  it('returns null for a time skipped by the switch to daylight saving time', () => {
    // On Mar 8, 2026 Detroit clocks jump from 02:00 to 03:00.
    assert.equal(parseEventTime('2026-03-08 02:30', DETROIT), null);
    assert.deepEqual(
      parseEventTime('2026-03-08 03:30', DETROIT),
      new Date(Date.UTC(2026, 2, 8, 7, 30)),
    );
  });
});

describe('isValidTimeZone', () => {
  it('accepts IANA time zone names and UTC', () => {
    assert.equal(isValidTimeZone(DETROIT), true);
    assert.equal(isValidTimeZone('Europe/Berlin'), true);
    assert.equal(isValidTimeZone('Asia/Kolkata'), true);
    assert.equal(isValidTimeZone('UTC'), true);
  });

  it('rejects unknown or empty time zone names', () => {
    assert.equal(isValidTimeZone('Mars/Olympus'), false);
    assert.equal(isValidTimeZone('Detroit'), false);
    assert.equal(isValidTimeZone(''), false);
  });
});

describe('formatEventTime', () => {
  it('shows a UTC instant as wall-clock time in the given zone', () => {
    assert.equal(formatEventTime(HACKING_STARTS, DETROIT), '2026-11-14 12:00');
    assert.equal(formatEventTime(HACKING_STARTS, 'UTC'), '2026-11-14 17:00');
  });

  it('handles zones ahead of UTC, including half-hour offsets and date changes', () => {
    assert.equal(formatEventTime(HACKING_STARTS, 'Asia/Kolkata'), '2026-11-14 22:30');
    assert.equal(formatEventTime(HACKING_STARTS, 'Asia/Tokyo'), '2026-11-15 02:00');
  });

  it('drops seconds and milliseconds', () => {
    const withSeconds = new Date(Date.UTC(2026, 10, 14, 17, 0, 59, 999));
    assert.equal(formatEventTime(withSeconds, DETROIT), '2026-11-14 12:00');
  });

  it('is the inverse of parseEventTime', () => {
    for (const text of ['2026-11-14 12:00', '2026-07-04 14:00', '2026-03-08 03:30']) {
      const parsed = parseEventTime(text, DETROIT);
      assert.ok(parsed, `expected "${text}" to parse`);
      assert.equal(formatEventTime(parsed, DETROIT), text);
    }
  });
});
