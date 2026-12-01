// Unit tests for src/utils/customId.ts (node:test + node:assert/strict).
// Buttons and menus store their state in the custom ID as
// `namespace:action:arg1:arg2`, limited to 100 characters by Discord.
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { buildCustomId, parseCustomId } from '../src/utils/customId.js';

describe('buildCustomId', () => {
  it('joins the namespace and action with a colon', () => {
    assert.equal(buildCustomId('help', 'open'), 'help:open');
  });

  it('appends string and number arguments in order', () => {
    assert.equal(buildCustomId('team', 'join', 'abc123', 42), 'team:join:abc123:42');
    assert.equal(buildCustomId('workshop', 'signup', 0), 'workshop:signup:0');
  });

  it('rejects an empty namespace, action or argument', () => {
    assert.throws(() => buildCustomId('', 'join'), /Invalid custom ID part/);
    assert.throws(() => buildCustomId('team', ''), /Invalid custom ID part/);
    assert.throws(() => buildCustomId('team', 'join', ''), /Invalid custom ID part/);
  });

  it('rejects a part that contains the separator', () => {
    assert.throws(() => buildCustomId('team:x', 'join'), /Invalid custom ID part: "team:x"/);
    assert.throws(() => buildCustomId('team', 'join', 'a:b'), /Invalid custom ID part/);
  });

  it('allows exactly 100 characters and rejects 101', () => {
    // "ns:act:" is 7 characters.
    const atLimit = buildCustomId('ns', 'act', 'x'.repeat(93));
    assert.equal(atLimit.length, 100);
    assert.throws(() => buildCustomId('ns', 'act', 'x'.repeat(94)), /longer than 100 characters/);
  });
});

describe('parseCustomId', () => {
  it('splits a custom ID into namespace, action and arguments', () => {
    assert.deepEqual(parseCustomId('team:join:abc123:42'), {
      namespace: 'team',
      action: 'join',
      args: ['abc123', '42'],
    });
  });

  it('returns an empty argument list when there are no arguments', () => {
    assert.deepEqual(parseCustomId('help:open'), { namespace: 'help', action: 'open', args: [] });
  });

  it('returns null when the namespace or action is missing', () => {
    assert.equal(parseCustomId(''), null);
    assert.equal(parseCustomId('team'), null);
    assert.equal(parseCustomId(':join'), null);
    assert.equal(parseCustomId('team:'), null);
  });

  it('reverses buildCustomId, with number arguments coming back as strings', () => {
    const id = buildCustomId('announce', 'confirm', 7, 'draft');
    assert.deepEqual(parseCustomId(id), {
      namespace: 'announce',
      action: 'confirm',
      args: ['7', 'draft'],
    });
  });
});
