import {
  Building2,
  Car,
  Compass,
  Crosshair,
  Home,
  MapPin,
  PawPrint,
  Radio,
  Skull,
  Sparkles,
  Store,
  Users,
  Wrench,
} from 'lucide-react';
import type { CodexDatabaseId, CodexEntry } from '../types/codex';

export function getCodexCategoryIcon(category: CodexDatabaseId) {
  switch (category) {
    case 'characters':
      return Users;
    case 'locations':
      return MapPin;
    case 'gangs':
      return Skull;
    case 'wildlife':
      return PawPrint;
    case 'weapons':
      return Crosshair;
    case 'equipment':
      return Wrench;
    case 'vehicles':
      return Car;
    case 'properties':
      return Home;
    case 'missions':
      return Compass;
    case 'activities':
      return Sparkles;
    case 'businesses':
      return Store;
    case 'radio':
      return Radio;
    default:
      return Building2;
  }
}

export const CODEX_MENU_SCOPE_HINTS: Record<CodexDatabaseId, string> = {
  characters: 'Protagonists, cast & status',
  locations: 'Regions, sectors & counties',
  gangs: 'Syndicates, crews & leaders',
  wildlife: 'Land, air & marine fauna',
  weapons: 'Ammu-Nation prices & stats',
  equipment: 'Tactical & robbery gadgets',
  vehicles: 'Classes, spawns & 5-stat cards',
  properties: 'Safehouses & garage slots',
  missions: 'Story chapters & side jobs',
  activities: 'Minigames, pool & pastimes',
  businesses: 'Storefronts, goods & car fences',
  radio: 'Stations, DJs & tracklists',
};

export function formatCodexMoney(amount?: number): string | null {
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return null;
  if (amount <= 0) return 'Free';
  return `$${amount.toLocaleString()}`;
}

export function getCodexEntryPriceLabel(entry: CodexEntry): string | null {
  return (
    formatCodexMoney(entry.ammuNationPrice) ??
    formatCodexMoney(entry.vehiclePrice) ??
    formatCodexMoney(entry.propertyPrice) ??
    formatCodexMoney(entry.equipmentCost)
  );
}
