import { LEONIDA_LAYERS } from '../data/leonidaLayers.ts';
import {
  POI_CATEGORY_GROUPS,
  POI_SUBCATEGORIES,
} from '../data/poiCatalogSpec.ts';
import { GTA6_STORY_MISSIONS } from './missionTrackerLogic.ts';
import { LEONIDA_SHIPWRECK_SITES } from './waterBathymetry.ts';

export type ScopeSurface = 'map-search' | 'guide-search' | 'route-search' | 'assistant';

export interface ScopeRedirectSuggestion {
  label: string;
  searchQuery?: string;
  workspaceMode?: 'map' | 'split' | 'guide' | 'codex';
  sidebarTab?: 'explore' | 'routes' | 'saved' | 'profile';
  promptText?: string;
}

export interface Gta6ScopeEvaluation {
  allowed: boolean;
  reason: 'ok' | 'other-game' | 'general-offtopic';
  redirectTitle: string;
  redirectMessage: string;
  suggestions: ScopeRedirectSuggestion[];
}

const OTHER_GAME_PATTERNS: RegExp[] = [
  /\bgta\s*(?:5|v|iv|4|iii|3|2|1|online|san andreas|vice city stories|liberty city stories)\b/i,
  /\bsan andreas\b/i,
  /\blos santos\b/i,
  /\bliberty city\b/i,
  /\bpaleto bay\b/i,
  /\bblaine county\b/i,
  /\btrevor philips\b/i,
  /\bmichael de santa\b/i,
  /\bfranklin clinton\b/i,
  /\bred dead\b/i,
  /\brdr\s*2?\b/i,
  /\barthur morgan\b/i,
  /\bfortnite\b/i,
  /\bminecraft\b/i,
  /\belden ring\b/i,
  /\bcall of duty\b/i,
  /\bwarzone\b/i,
  /\bvalorant\b/i,
  /\bcyberpunk\b/i,
  /\bskyrim\b/i,
  /\bstarfield\b/i,
  /\bzelda\b/i,
  /\bpokemon\b/i,
  /\broblox\b/i,
  /\bapex legends\b/i,
  /\bleague of legends\b/i,
  /\boverwatch\b/i,
  /\bbaldur'?s gate\b/i,
  /\bcounter[- ]?strike\b/i,
  /\bcs2\b/i,
  /\bcsgo\b/i,
  /\bwitcher\b/i,
  /\bpalworld\b/i,
  /\bsuper mario\b/i,
  /\bgenshin\b/i,
  /\bdestiny\s*2\b/i,
  /\bdiablo\b/i,
  /\bhalo\b/i,
  /\bfifa\b/i,
  /\bmadden\b/i,
];

const GENERAL_OFFTOPIC_PATTERNS: RegExp[] = [
  /\b(?:weather|forecast|temperature|rain tomorrow)\b/i,
  /\b(?:bitcoin|crypto|ethereum|stock price|nasdaq|s&p\s*500|forex)\b/i,
  /\b(?:recipe|how to cook|bake a|calories in|meal prep)\b/i,
  /\b(?:homework|write an essay|solve this equation|calculus|algebra|chemistry)\b/i,
  /\b(?:python script|javascript tutorial|react tutorial|sql query|regex help|leetcode)\b/i,
  /\b(?:news today|breaking news|president|election|parliament|congress)\b/i,
  /\b(?:flight tickets|cheap flights|hotels? near me|restaurants? near me|pizza near me)\b/i,
  /\b(?:google search|search google|bing search|wikipedia|chatgpt|claude ai)\b/i,
  /\b(?:horoscope|zodiac|tarot)\b/i,
  /\b(?:nfl|nba|mlb|nhl|premier league|champions league|super bowl|world cup)\b/i,
  /\b(?:translate to|translation of|synonym for|antonym for)\b/i,
  /\b(?:real estate|mortgage rate|tax return|irs)\b/i,
  /\b(?:workout plan|diet plan|weight loss|bmi)\b/i,
];

const QUESTION_OPENER_RE =
  /^(?:what|who|where|when|why|how|tell me|explain|can you|please|search|find me|give me|write|create|summarize|calculate)\b/i;

const GTA6_CORE_TERMS = new Set<string>([
  'gta6',
  'gta',
  'gtavi',
  'vi',
  'gtadb',
  'leonida',
  'vice',
  'vicecity',
  'gellhorn',
  'ambrosia',
  'kalaga',
  'grassrivers',
  'keys',
  'watson',
  'hamlet',
  'yorktown',
  'redhill',
  'prawn',
  'starfish',
  'cuba',
  'kelly',
  'cataline',
  'mariana',
  'waning',
  'sands',
  'ocean',
  'beach',
  'lucia',
  'jason',
  'brian',
  'heder',
  'cal',
  'hampton',
  'boobie',
  'ike',
  'drequan',
  'raul',
  'bautista',
  'dimez',
  'shipwreck',
  'shipwrecks',
  'wreck',
  'wrecks',
  'reef',
  'reefs',
  'bathymetry',
  'safehouse',
  'safehouses',
  'pawn',
  'airboat',
  'heist',
  'heists',
  'robbery',
  'robberies',
  'collectible',
  'collectibles',
  'flamingo',
  'stunt',
  'ammunation',
  'marina',
  'yacht',
  'mission',
  'missions',
  'chapter',
  'chapters',
  'walkthrough',
  'guide',
  'strategy',
  'split',
  'splitscreen',
  'minimap',
  'waypoint',
  'waypoints',
  'route',
  'routes',
  'gps',
  '3d',
  'map',
  'poi',
  'pois',
  'landmark',
  'landmarks',
  'district',
  'districts',
  'neighborhood',
  'neighborhoods',
  'explorer',
  'explore',
  'saved',
  'snapshot',
  'profile',
  'recalibration',
  'calibration',
  'compass',
  'tilt',
  'zoom',
  'focus',
  'spotlight',
  'clusters',
  'cluster',
  'trailer',
  'day',
  'night',
  'install',
  'pwa',
  'offline',
  'cache',
  'planner',
  'kenton',
  'waink',
  'ahol',
  'wireframe',
  'elevation',
  'terrain',
  'water',
  'canal',
  'bridge',
  'highway',
  'airport',
  'port',
  'docks',
  'club',
  'hotel',
  'motel',
  'strip',
  'bar',
  'diner',
  'garage',
  'customs',
  'vehicle',
  'vehicles',
  'car',
  'cars',
  'boat',
  'boats',
  'helicopter',
  'plane',
  'weapon',
  'weapons',
  'gear',
  'loadout',
  'tactical',
  'trivia',
  'tracker',
  'youtube',
  'keep',
]);

function buildDynamicDomainVocabulary(): Set<string> {
  const vocab = new Set<string>(GTA6_CORE_TERMS);

  const pushTokens = (text: string | undefined) => {
    if (!text) return;
    const words = text.toLowerCase().match(/[a-z0-9]{3,}/g);
    if (!words) return;
    for (const w of words) {
      vocab.add(w);
    }
  };

  for (const layer of LEONIDA_LAYERS) {
    pushTokens(layer.id);
    pushTokens(layer.label);
    pushTokens(layer.subtitle);
  }
  for (const grp of POI_CATEGORY_GROUPS) {
    pushTokens(grp.id);
    pushTokens(grp.label);
  }
  for (const sub of POI_SUBCATEGORIES) {
    pushTokens(sub.id);
    pushTokens(sub.label);
  }
  for (const m of GTA6_STORY_MISSIONS) {
    pushTokens(m.code);
    pushTokens(m.title);
    pushTokens(m.district);
    pushTokens(m.regionLabel);
    pushTokens(m.recommendedGear);
  }
  for (const wreck of LEONIDA_SHIPWRECK_SITES) {
    pushTokens(wreck.title);
    pushTokens(wreck.district);
  }

  return vocab;
}

const DOMAIN_VOCAB = buildDynamicDomainVocabulary();

function defaultSuggestionsForSurface(
  query: string,
  surface: ScopeSurface
): ScopeRedirectSuggestion[] {
  const q = query.toLowerCase();

  if (/\b(car|vehicle|drive|race|highway|road|bike)\b/.test(q)) {
    return [
      {
        label: 'Vehicles & Showrooms',
        searchQuery: 'Vehicle',
        workspaceMode: 'split',
        sidebarTab: 'explore',
        promptText: 'Which Leonida districts have the best vehicle dealerships and highway chases in GTA 6?',
      },
      {
        label: 'GPS Route Planner',
        workspaceMode: 'map',
        sidebarTab: 'routes',
        promptText: 'Plan a scenic GTA 6 coastal route from Port Gellhorn to Vice Beach.',
      },
      {
        label: 'Chapter 1–5 Missions',
        workspaceMode: surface === 'map-search' ? 'split' : 'guide',
        promptText: 'Walk me through the early GTA 6 story missions in Chapter 1.',
      },
    ];
  }

  if (/\b(food|eat|pizza|restaurant|drink|bar|club|hotel)\b/.test(q)) {
    return [
      {
        label: 'Vice City Clubs & Dining',
        searchQuery: 'Club',
        workspaceMode: 'map',
        sidebarTab: 'explore',
        promptText: 'Where are the major clubs, hotels, and nightlife landmarks in Vice City?',
      },
      {
        label: 'Ocean Beach District',
        searchQuery: 'Ocean Beach',
        workspaceMode: 'split',
        sidebarTab: 'explore',
        promptText: 'What POIs and missions are located around Ocean Beach?',
      },
      {
        label: 'Safehouses & Hangouts',
        searchQuery: 'Safehouse',
        workspaceMode: 'map',
        sidebarTab: 'explore',
        promptText: 'Show me all key GTA 6 safehouses across Leonida.',
      },
    ];
  }

  if (/\b(water|ocean|boat|dive|swim|island|beach|sea|fish)\b/.test(q)) {
    return [
      {
        label: 'Shipwreck Gallery',
        searchQuery: 'Shipwreck',
        workspaceMode: 'map',
        sidebarTab: 'explore',
        promptText: 'Where are the underwater shipwrecks and reef dive sites in Leonida?',
      },
      {
        label: 'Leonida Keys',
        searchQuery: 'Keys',
        workspaceMode: 'split',
        sidebarTab: 'explore',
        promptText: 'What landmarks and collectibles are in the Leonida Keys?',
      },
      {
        label: 'Grassrivers Airboat Route',
        searchQuery: 'Grassrivers',
        workspaceMode: 'split',
        sidebarTab: 'explore',
        promptText: 'Guide me through the Grassrivers missions and waterways.',
      },
    ];
  }

  return [
    {
      label: 'Split Screen (Guide + 3D Map)',
      workspaceMode: 'split',
      promptText: 'How do I use Split Screen between the GTA 6 Strategy Guide and 3D Map?',
    },
    {
      label: 'Story Missions (Ch 1–5)',
      searchQuery: 'Mission',
      workspaceMode: surface === 'map-search' ? 'split' : 'guide',
      promptText: 'Summarize the GTA 6 story chapters and active Mission Tracker missions.',
    },
    {
      label: 'Vice City Landmarks',
      searchQuery: 'Vice City',
      workspaceMode: 'map',
      sidebarTab: 'explore',
      promptText: 'What are the top landmarks to explore first in Vice City?',
    },
    {
      label: 'Shipwrecks & Collectibles',
      searchQuery: 'Shipwreck',
      workspaceMode: 'map',
      sidebarTab: 'explore',
      promptText: 'Where can I find shipwrecks and hidden collectibles in Leonida?',
    },
  ];
}

export interface EvaluateScopeOptions {
  surface?: ScopeSurface;
  hasLocalDatasetMatch?: boolean;
}

/**
 * Enforces strict GTA 6 / State of Leonida / GTA-VI Planner scope on search queries and AI prompts.
 * Blocks unrelated games and random off-topic questions, redirecting users back to app categories & usability.
 */
export function evaluateGta6Scope(
  rawQuery: string,
  options: EvaluateScopeOptions = {}
): Gta6ScopeEvaluation {
  const surface = options.surface ?? 'map-search';
  const trimmed = rawQuery.trim();

  if (!trimmed) {
    return {
      allowed: true,
      reason: 'ok',
      redirectTitle: '',
      redirectMessage: '',
      suggestions: [],
    };
  }

  const normalized = trimmed.toLowerCase();

  // 1. Explicit block on other games (GTA 5, RDR2, Fortnite, etc.) — even if short or combined with generic words
  const hasExplicitGta6Token =
    /\b(?:gta\s*(?:6|vi)|gtavi|leonida|port gellhorn|ambrosia|grassrivers|mount kalaga)\b/i.test(
      normalized
    );

  if (!hasExplicitGta6Token) {
    for (const pattern of OTHER_GAME_PATTERNS) {
      if (pattern.test(normalized)) {
        return {
          allowed: false,
          reason: 'other-game',
          redirectTitle: 'GTA 6 & Leonida Exclusive Scope',
          redirectMessage:
            'GTA-VI Planner only supports Grand Theft Auto VI, the State of Leonida, and built-in planner tools. Redirect your search to a GTA 6 mission, district, or map category below.',
          suggestions: defaultSuggestionsForSurface(trimmed, surface),
        };
      }
    }
  }

  // 2. Explicit block on general web / random real-world queries
  if (!hasExplicitGta6Token) {
    for (const pattern of GENERAL_OFFTOPIC_PATTERNS) {
      if (pattern.test(normalized)) {
        return {
          allowed: false,
          reason: 'general-offtopic',
          redirectTitle: 'Redirected to GTA-VI Planner',
          redirectMessage:
            'General web searches and off-topic questions are disabled here. Use GTA-VI Planner to explore Leonida POIs, Mission Tracker chapters, GPS road routes, or Split-Screen walkthroughs.',
          suggestions: defaultSuggestionsForSurface(trimmed, surface),
        };
      }
    }
  }

  // 3. Check domain vocabulary match
  const tokens = normalized.match(/[a-z0-9]{2,}/g) ?? [];
  const hasDomainWord =
    hasExplicitGta6Token ||
    tokens.some((tok) => DOMAIN_VOCAB.has(tok));

  if (hasDomainWord) {
    return {
      allowed: true,
      reason: 'ok',
      redirectTitle: '',
      redirectMessage: '',
      suggestions: [],
    };
  }

  // 4. For live search inputs (map-search / guide-search / route-search):
  //    Allow short partial queries (< 3 chars) or phrases matching real dataset POIs/districts,
  //    unless it's clearly a random conversational question or >= 2 unrelated words with 0 matches.
  if (surface !== 'assistant') {
    if (options.hasLocalDatasetMatch) {
      return {
        allowed: true,
        reason: 'ok',
        redirectTitle: '',
        redirectMessage: '',
        suggestions: [],
      };
    }

    const looksLikeQuestion = QUESTION_OPENER_RE.test(normalized) || trimmed.includes('?');
    if (!looksLikeQuestion && tokens.length <= 1 && trimmed.length < 5) {
      return {
        allowed: true,
        reason: 'ok',
        redirectTitle: '',
        redirectMessage: '',
        suggestions: [],
      };
    }

    if (looksLikeQuestion || tokens.length >= 2 || trimmed.length >= 5) {
      return {
        allowed: false,
        reason: 'general-offtopic',
        redirectTitle: 'Search Scoped to GTA-VI Planner',
        redirectMessage:
          `No GTA 6 or Leonida category matched "${trimmed}". Try jumping to one of the planner's core categories or switching to Split Screen.`,
        suggestions: defaultSuggestionsForSurface(trimmed, surface),
      };
    }

    return {
      allowed: true,
      reason: 'ok',
      redirectTitle: '',
      redirectMessage: '',
      suggestions: [],
    };
  }

  // 5. For the AI Tactical Assistant: require at least one GTA 6 / Leonida / app-usability signal
  return {
    allowed: false,
    reason: 'general-offtopic',
    redirectTitle: 'GTA-VI Planner Assistant Scope',
    redirectMessage:
      'I am dedicated exclusively to GTA 6, the State of Leonida, and GTA-VI Planner features (Split Screen, 3D Map, Mission Tracker, GPS Routing, Collectibles, and Saved Places). Pick a topic below or ask about any Leonida mission or district.',
    suggestions: defaultSuggestionsForSurface(trimmed, surface),
  };
}
