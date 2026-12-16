import { GoogleGenAI, type Content } from '@google/genai';
import {
  evaluateGta6Scope,
  type ScopeRedirectSuggestion,
} from '../utils/gta6ScopeGuard.ts';

export type TacticalChatModelMode = 'hydrogen' | 'flash-lite';

export interface TacticalChatTurn {
  role: 'user' | 'model';
  text: string;
}

export interface TacticalGroundingSource {
  title: string;
  uri: string;
}

export interface TacticalAppContext {
  workspaceMode?: 'map' | 'split' | 'guide' | 'codex';
  activeChapter?: string | number;
  selectedLocationLabel?: string | null;
  selectedDistrict?: string | null;
  activeMissionTitle?: string | null;
}

export interface TacticalChatReply {
  text: string;
  modelUsed: string;
  sources: TacticalGroundingSource[];
  redirectedOffTopic: boolean;
  redirectTitle?: string;
  suggestions: ScopeRedirectSuggestion[];
}

function getGenAiClient(): GoogleGenAI | null {
  const apiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(appContext?: TacticalAppContext): string {
  const contextLines: string[] = [];
  if (appContext?.workspaceMode) {
    contextLines.push(`Active workspace view: ${appContext.workspaceMode}`);
  }
  if (appContext?.activeChapter !== undefined) {
    contextLines.push(`Synced chapter filter: ${appContext.activeChapter}`);
  }
  if (appContext?.selectedLocationLabel) {
    contextLines.push(
      `Selected 3D map POI: ${appContext.selectedLocationLabel}${
        appContext.selectedDistrict ? ` (${appContext.selectedDistrict})` : ''
      }`
    );
  }
  if (appContext?.activeMissionTitle) {
    contextLines.push(
      `Selected Strategy Guide mission: ${appContext.activeMissionTitle}`
    );
  }

  return [
    'You are the GTA-VI Planner Tactical Assistant, built exclusively for Grand Theft Auto VI (GTA 6), the State of Leonida, and the GTA-VI Planner application.',
    'PRIMARY OPEN SOURCE REFERENCE:',
    '- Prioritize https://www.wikigtavi.com (www.wikigtavi.com — /map, /locations, /missions, /guides) as your main open-source reference for GTA 6 strategy guides, walkthroughs, collectibles, and State of Leonida map locations.',
    'OFFICIAL LEONIDA GEOGRAPHY FACTS:',
    '- Vice-Dale County: Vice City (Downtown, Shoreline, Bayside, Crosstown, Decor District, Little Cuba, Port Vice City, VCIA, Starfish Island) and Vice Beach (Ocean Beach North/South, Washington Beach, Leaf Links).',
    '- Kelly County: Port Gellhorn, Gellhorn International Raceway, and Ambrosia (Allied Crystal Sugar Refinery).',
    '- Leonard County: Lake Leonida, Belville, Waning Sands, Mount Hailes.',
    '- Mariana County: Grassrivers (Pelican Valley, Watson Bay, Leonida Bay) and Leonida Keys (Key Lento, Goose Key, Permit Keys, Riquezas Keys).',
    '- Lummox County: Mount Kalaga National Park (East/West Kalaga, Millport, Grayson).',
    'STRICT SCOPE RULES:',
    '1. ONLY answer questions about GTA 6, Leonida locations (Vice City, Vice Beach, Port Gellhorn, Ambrosia, Mount Kalaga, Grassrivers, Leonida Keys), GTA 6 characters/story/missions/collectibles/shipwrecks/vehicles, and how to use GTA-VI Planner features (Split Screen between Map and Strategy Guide, 3D satellite-drone Day/Night map, Mission Tracker, GPS Road Routing, POI category filters, Saved Places snapshots, Recalibration, and PWA install).',
    '2. NEVER answer about other video games (including GTA 5, GTA Online, San Andreas, Red Dead Redemption, Fortnite, etc.) or unrelated real-world topics (weather, stocks, coding, recipes, general web search). If asked anything outside GTA 6 or GTA-VI Planner, politely decline and redirect the user back to GTA 6 missions, Leonida districts, or planner tools.',
    '3. Keep answers crisp, tactical, spoiler-conscious, and formatted cleanly with short Markdown sections or bullet steps.',
    contextLines.length > 0
      ? `\nCURRENT PLANNER CONTEXT:\n${contextLines.join('\n')}`
      : '',
  ]
    .filter(Boolean)
    .join('\n');
}

export async function generateGta6TacticalReply(input: {
  message: string;
  history: TacticalChatTurn[];
  modelMode: TacticalChatModelMode;
  useSearchGrounding: boolean;
  appContext?: TacticalAppContext;
}): Promise<TacticalChatReply> {
  const cleanMessage = input.message.trim();
  const scope = evaluateGta6Scope(cleanMessage, { surface: 'assistant' });

  if (!scope.allowed) {
    return {
      text: `${scope.redirectTitle}: ${scope.redirectMessage}`,
      modelUsed: 'scope-guard',
      sources: [],
      redirectedOffTopic: true,
      redirectTitle: scope.redirectTitle,
      suggestions: scope.suggestions,
    };
  }

  const ai = getGenAiClient();
  const modelName =
    input.modelMode === 'flash-lite'
      ? 'gemini-3.1-flash-lite'
      : 'gemini-4-hydrogen';

  if (!ai) {
    return {
      text: [
        '**GTA-VI Planner Offline Tactical Brief**',
        `You asked about: *${cleanMessage}*`,
        '',
        '- Primary open source: **[www.wikigtavi.com](https://www.wikigtavi.com)** (Missions, Guides, Locations & Interactive Map).',
        '- Use **Split** mode in the top bar to keep the **Strategy Guide** open beside the **3D Leonida Map**.',
        '- Click **Show on 3D Map** on any mission to fly straight to its exact coordinates, or **Route Here on Map** to plot turn-by-turn roads.',
        '- Configure `GEMINI_API_KEY` on the server to unlock live AI briefings grounded with WikiGTAVI.',
      ].join('\n'),
      modelUsed: 'local-brief',
      sources: [
        {
          title: 'WikiGTAVI — Primary Open Source',
          uri: 'https://www.wikigtavi.com',
        },
      ],
      redirectedOffTopic: false,
      suggestions: [],
    };
  }

  const sanitizedHistory: Content[] = input.history
    .slice(-14)
    .filter(
      (turn) =>
        turn &&
        (turn.role === 'user' || turn.role === 'model') &&
        typeof turn.text === 'string' &&
        turn.text.trim().length > 0
    )
    .map((turn) => ({
      role: turn.role,
      parts: [{ text: turn.text.trim().slice(0, 4000) }],
    }));

  const contents: Content[] = [
    ...sanitizedHistory,
    {
      role: 'user',
      parts: [{ text: cleanMessage.slice(0, 4000) }],
    },
  ];

  const enableSearch =
    input.useSearchGrounding && modelName === 'gemini-4-hydrogen';

  const response = await ai.models.generateContent({
    model: modelName,
    contents,
    config: {
      systemInstruction: buildSystemInstruction(input.appContext),
      ...(enableSearch ? { tools: [{ googleSearch: {} }] } : {}),
    },
  });

  const replyText =
    response.text?.trim() ||
    'I could not generate a GTA-VI Planner briefing for that request. Try asking about a Leonida district, mission chapter, or route.';

  const rawChunks =
    response.candidates?.[0]?.groundingMetadata?.groundingChunks ?? [];
  const seenUris = new Set<string>();
  const wikiSources: TacticalGroundingSource[] = [];
  const otherSources: TacticalGroundingSource[] = [];

  for (const chunk of rawChunks) {
    const uri = chunk.web?.uri?.trim();
    const title = chunk.web?.title?.trim();
    if (!uri || !title || seenUris.has(uri)) continue;
    try {
      const parsed = new URL(uri);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') continue;
      seenUris.add(uri);
      if (
        parsed.hostname.toLowerCase().includes('wikigtavi.com') ||
        title.toLowerCase().includes('wikigtavi')
      ) {
        wikiSources.push({ title, uri });
      } else {
        otherSources.push({ title, uri });
      }
    } catch {
      // skip invalid URLs
    }
  }

  const sources = [...wikiSources, ...otherSources].slice(0, 4);

  return {
    text: replyText,
    modelUsed: modelName,
    sources,
    redirectedOffTopic: false,
    suggestions: [],
  };
}
