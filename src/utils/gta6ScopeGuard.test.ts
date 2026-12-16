import assert from 'node:assert/strict';
import test from 'node:test';
import { evaluateGta6Scope } from './gta6ScopeGuard.ts';

test('evaluateGta6Scope allows empty and valid GTA 6 / Leonida queries', () => {
  assert.equal(evaluateGta6Scope('').allowed, true);
  assert.equal(
    evaluateGta6Scope('Vice City Pawn Shop', { surface: 'map-search' }).allowed,
    true
  );
  assert.equal(
    evaluateGta6Scope('How do I use split screen between guide and map?', {
      surface: 'assistant',
    }).allowed,
    true
  );
  assert.equal(
    evaluateGta6Scope('Where are the shipwrecks in Leonida Keys?', {
      surface: 'assistant',
    }).allowed,
    true
  );
  assert.equal(
    evaluateGta6Scope('Chapter 2 Port Gellhorn mission walkthrough', {
      surface: 'guide-search',
    }).allowed,
    true
  );
});

test('evaluateGta6Scope blocks other games and redirects to GTA-VI Planner', () => {
  const gta5 = evaluateGta6Scope('GTA 5 Los Santos map', {
    surface: 'map-search',
  });
  assert.equal(gta5.allowed, false);
  assert.equal(gta5.reason, 'other-game');
  assert.ok(gta5.suggestions.length >= 2);

  const elden = evaluateGta6Scope('best elden ring build guide', {
    surface: 'assistant',
  });
  assert.equal(elden.allowed, false);
  assert.equal(elden.reason, 'other-game');

  const fortnite = evaluateGta6Scope('fortnite item shop today', {
    surface: 'guide-search',
  });
  assert.equal(fortnite.allowed, false);
  assert.equal(fortnite.reason, 'other-game');
});

test('evaluateGta6Scope blocks random general web queries and redirects toward app usability', () => {
  const weather = evaluateGta6Scope('what is the weather forecast tomorrow', {
    surface: 'assistant',
  });
  assert.equal(weather.allowed, false);
  assert.equal(weather.reason, 'general-offtopic');

  const pizza = evaluateGta6Scope('best pizza near me', {
    surface: 'map-search',
  });
  assert.equal(pizza.allowed, false);
  assert.equal(pizza.reason, 'general-offtopic');
  assert.ok(
    pizza.suggestions.some((s) => s.label.toLowerCase().includes('vice city'))
  );

  const crypto = evaluateGta6Scope('bitcoin price prediction 2026', {
    surface: 'guide-search',
  });
  assert.equal(crypto.allowed, false);
  assert.equal(crypto.reason, 'general-offtopic');
});

test('evaluateGta6Scope respects local dataset matches for valid short POI names', () => {
  const localMatch = evaluateGta6Scope('Zebra', {
    surface: 'map-search',
    hasLocalDatasetMatch: true,
  });
  assert.equal(localMatch.allowed, true);
});
