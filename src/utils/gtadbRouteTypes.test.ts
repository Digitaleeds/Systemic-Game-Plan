import assert from 'node:assert/strict';
import test from 'node:test';
import {
  formatGtadbRoadName,
  getGtadbRoadSpeedKmh,
  getScenicMultiplierForRoadType,
  isDrivableGtadbRoadType,
} from './gtadbRouteTypes';

test('recognizes live GTADB roads.json drivable types and excludes non-car corridors', () => {
  const drivable = [
    'highway',
    'expressway',
    'street (A/B/C)',
    'offroad',
    'car park',
    'service',
    'private',
    'restricted',
    'alleyway',
    'race track',
    'other (class 13)',
  ];
  for (const roadType of drivable) {
    assert.equal(
      isDrivableGtadbRoadType(roadType),
      true,
      `Expected ${roadType} to be drivable`
    );
  }

  for (const nonCar of ['water route', 'train track', 'airport runway', 'bike lane']) {
    assert.equal(
      isDrivableGtadbRoadType(nonCar),
      false,
      `Expected ${nonCar} to be excluded from car routing`
    );
  }
});

test('assigns realistic speed hierarchy and scenic weights across GTADB road classes', () => {
  assert.ok(getGtadbRoadSpeedKmh('highway') > getGtadbRoadSpeedKmh('street (A/B/C)'));
  assert.ok(
    getGtadbRoadSpeedKmh('expressway') > getGtadbRoadSpeedKmh('street (A/B/C)')
  );
  assert.ok(getGtadbRoadSpeedKmh('street (A/B/C)') > getGtadbRoadSpeedKmh('offroad'));
  assert.ok(
    getScenicMultiplierForRoadType('expressway') >
      getScenicMultiplierForRoadType('street (A/B/C)')
  );
});

test('preserves named GTADB streets and provides readable fallback names', () => {
  assert.equal(formatGtadbRoadName('street (A/B/C)', 'Ocean Dr'), 'Ocean Dr');
  assert.equal(formatGtadbRoadName('expressway', ''), 'Leonida Expressway');
  assert.equal(formatGtadbRoadName('street (A/B/C)', 'SVG Road 12'), 'City Street');
  assert.equal(formatGtadbRoadName('offroad', ''), 'Backcountry Trail');
});
