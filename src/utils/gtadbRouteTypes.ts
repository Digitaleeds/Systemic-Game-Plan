export const GTADB_ROAD_SPEED_KMH: Record<string, number> = {
  highway: 120,
  expressway: 112,
  'race track': 120,
  route: 90,
  'route link': 70,
  'highway link': 65,
  'street (A/B/C)': 58,
  road: 58,
  'road link': 55,
  service: 35,
  private: 35,
  restricted: 35,
  alleyway: 28,
  offroad: 32,
  'dirt road': 30,
  'car park': 20,
  'parking lot': 20,
  ferry: 30,
  'other (class 13)': 40,
  default: 40,
};

export const GTADB_DRIVABLE_ROAD_TYPES = new Set<string>([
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
  // Legacy type names kept for backwards compatibility
  'route',
  'road',
  'highway link',
  'route link',
  'road link',
  'dirt road',
  'ferry',
  'parking lot',
]);

export function isDrivableGtadbRoadType(rawType: string): boolean {
  return GTADB_DRIVABLE_ROAD_TYPES.has(rawType);
}

export function getGtadbRoadSpeedKmh(rawType: string): number {
  return GTADB_ROAD_SPEED_KMH[rawType] ?? GTADB_ROAD_SPEED_KMH.default;
}

export function getScenicMultiplierForRoadType(rawType: string): number {
  if (
    rawType === 'highway' ||
    rawType === 'expressway' ||
    rawType === 'highway link'
  ) {
    return 1.85;
  }
  if (
    rawType === 'offroad' ||
    rawType === 'dirt road' ||
    rawType === 'ferry'
  ) {
    return 0.9;
  }
  if (rawType === 'car park' || rawType === 'parking lot' || rawType === 'restricted') {
    return 1.45;
  }
  return 0.88;
}

export function formatGtadbRoadName(type: string, rawName: string): string {
  if (rawName && !rawName.startsWith('SVG Road')) {
    return rawName;
  }
  if (type === 'highway') return 'Leonida Highway';
  if (type === 'expressway') return 'Leonida Expressway';
  if (type === 'street (A/B/C)' || type === 'road') return 'City Street';
  if (type === 'route') return 'State Route';
  if (type === 'highway link' || type === 'route link') return 'Highway Ramp';
  if (type === 'ferry') return 'Coastal Ferry Crossing';
  if (type === 'offroad' || type === 'dirt road') return 'Backcountry Trail';
  if (type === 'alleyway') return 'Service Alley';
  if (type === 'service' || type === 'private') return 'Access Road';
  if (type === 'car park' || type === 'parking lot') return 'Parking Connector';
  return 'Local Road';
}
