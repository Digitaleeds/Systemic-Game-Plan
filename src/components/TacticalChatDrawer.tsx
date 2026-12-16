import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  ExternalLink,
  Globe,
  Loader2,
  Send,
  Sparkles,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { ChapterFilterValue, GoogleProfileUser } from '../types/map';
import type { ScopeRedirectSuggestion } from '../utils/gta6ScopeGuard';
import type { AppWorkspaceMode } from '../utils/splitWorkspaceLogic';

export interface GroundingSource {
  title: string;
  url: string;
}

export interface TacticalChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  sources?: GroundingSource[];
  redirectedOffTopic?: boolean;
  suggestions?: ScopeRedirectSuggestion[];
}

interface TacticalChatDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  user: GoogleProfileUser | null;
  getIdToken: () => Promise<string | null>;
  workspaceMode: AppWorkspaceMode;
  activeChapter: ChapterFilterValue;
  selectedLocationLabel: string | null;
  selectedDistrict: string | null;
  activeMissionTitle: string | null;
  onSelectSuggestion: (suggestion: ScopeRedirectSuggestion) => void;
}

const STARTER_PROMPTS = [
  'How do I use Split Screen between the GTA 6 Strategy Guide and 3D Map?',
  'Which Leonida districts and missions open in Chapter 1 around Leonida Keys?',
  'Where can I find shipwrecks and underwater reef collectibles?',
  'Plan a tactical heist route from Port Gellhorn to Vice Beach.',
];

function renderInlineSegments(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**') && part.length > 4) {
      return (
        <strong
          key={idx}
          className="font-semibold text-[#2A0838] dark:text-white"
        >
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`') && part.length > 2) {
      return (
        <code
          key={idx}
          className="px-1 py-0.5 rounded bg-[#BE185D]/12 dark:bg-[#F472B6]/18 font-mono text-[11px] text-[#831843] dark:text-[#FBCFE8]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function FormattedBriefingText({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const nodes: React.ReactNode[] = [];
  let listItems: string[] = [];
  let listOrdered = false;
  let paragraphLines: string[] = [];

  const flushParagraph = (keyPrefix: number) => {
    if (paragraphLines.length === 0) return;
    nodes.push(
      <p key={`p-${keyPrefix}`} className="leading-relaxed">
        {renderInlineSegments(paragraphLines.join(' '))}
      </p>
    );
    paragraphLines = [];
  };

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const Tag = listOrdered ? 'ol' : 'ul';
    nodes.push(
      <Tag
        key={`list-${keyPrefix}`}
        className={`space-y-1.5 pl-4 ${
          listOrdered ? 'list-decimal' : 'list-disc'
        }`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInlineSegments(item)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushParagraph(index);
      flushList(index);
      return;
    }

    const headingMatch = trimmed.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      flushParagraph(index);
      flushList(index);
      nodes.push(
        <h4
          key={`h-${index}`}
          className="font-display text-xs font-bold tracking-wide text-[#9D174D] dark:text-[#F9A8D4] pt-1"
        >
          {renderInlineSegments(headingMatch[1])}
        </h4>
      );
      return;
    }

    const bulletMatch = trimmed.match(/^[-*•]\s+(.+)$/);
    if (bulletMatch) {
      flushParagraph(index);
      if (listItems.length > 0 && listOrdered) {
        flushList(index);
      }
      listOrdered = false;
      listItems.push(bulletMatch[1]);
      return;
    }

    const orderedMatch = trimmed.match(/^\d+\.\s+(.+)$/);
    if (orderedMatch) {
      flushParagraph(index);
      if (listItems.length > 0 && !listOrdered) {
        flushList(index);
      }
      listOrdered = true;
      listItems.push(orderedMatch[1]);
      return;
    }

    flushList(index);
    paragraphLines.push(trimmed);
  });

  flushParagraph(lines.length + 1);
  flushList(lines.length + 2);

  return <div className="space-y-2 text-xs leading-relaxed">{nodes}</div>;
}

export const TacticalChatDrawer: React.FC<TacticalChatDrawerProps> = React.memo(
  ({
    isOpen,
    onClose,
    user,
    getIdToken,
    workspaceMode,
    activeChapter,
    selectedLocationLabel,
    selectedDistrict,
    activeMissionTitle,
    onSelectSuggestion,
  }) => {
    const [messages, setMessages] = useState<TacticalChatMessage[]>([]);
    const [draft, setDraft] = useState('');
    const [modelMode, setModelMode] = useState<'hydrogen' | 'flash-lite'>(
      'hydrogen'
    );
    const [useSearchGrounding, setUseSearchGrounding] = useState(true);
    const [isSending, setIsSending] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);
    const [loadingHistory, setLoadingHistory] = useState(false);

    const scrollEndRef = useRef<HTMLDivElement | null>(null);
    const loadedForUidRef = useRef<string | null>(null);

    useEffect(() => {
      if (!isOpen) return;
      const handleKey = (e: KeyboardEvent) => {
        if (e.key === 'Escape') {
          onClose();
        }
      };
      window.addEventListener('keydown', handleKey);
      return () => window.removeEventListener('keydown', handleKey);
    }, [isOpen, onClose]);

    // Hydrate saved multi-turn chat thread when signed-in user opens drawer
    useEffect(() => {
      if (!isOpen || !user) {
        if (!user) loadedForUidRef.current = null;
        return;
      }
      if (loadedForUidRef.current === user.id) return;

      let active = true;
      setLoadingHistory(true);
      void (async () => {
        try {
          const token = await getIdToken();
          if (!token || !active) return;
          const resp = await fetch('/api/chat/history', {
            headers: {
              Authorization: `Bearer ${token}`,
            },
          });
          if (!resp.ok || !active) return;
          const data = (await resp.json()) as {
            messages?: Array<{
              id: string;
              role: 'user' | 'model';
              text: string;
              sources?: GroundingSource[];
              redirectedOffTopic?: boolean;
            }>;
          };
          if (active && Array.isArray(data.messages)) {
            loadedForUidRef.current = user.id;
            if (data.messages.length > 0) {
              setMessages(data.messages);
            }
          }
        } catch {
          // Silent fallback to local session messages
        } finally {
          if (active) setLoadingHistory(false);
        }
      })();

      return () => {
        active = false;
      };
    }, [isOpen, user, getIdToken]);

    useEffect(() => {
      if (!isOpen) return;
      scrollEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }, [messages, isOpen]);

    const sendMessage = useCallback(
      async (rawText: string) => {
        const trimmed = rawText.trim();
        if (!trimmed || isSending) return;

        setErrorMessage(null);
        setDraft('');

        const userMsg: TacticalChatMessage = {
          id: `user-${Date.now()}`,
          role: 'user',
          text: trimmed,
        };

        const historyPayload = messages.slice(-12).map((m) => ({
          role: m.role,
          text: m.text,
        }));

        setMessages((prev) => [...prev, userMsg]);
        setIsSending(true);

        try {
          const token = user ? await getIdToken() : null;
          const headers: Record<string, string> = {
            'Content-Type': 'application/json',
          };
          if (token) {
            headers.Authorization = `Bearer ${token}`;
          }

          const resp = await fetch('/api/chat', {
            method: 'POST',
            headers,
            body: JSON.stringify({
              message: trimmed,
              history: historyPayload,
              modelMode,
              useSearchGrounding:
                modelMode === 'hydrogen' && useSearchGrounding,
              appContext: {
                workspaceMode,
                activeChapter,
                selectedLocationLabel,
                selectedDistrict,
                activeMissionTitle,
              },
            }),
          });

          const data = (await resp.json()) as {
            text?: string;
            modelUsed?: string;
            sources?: GroundingSource[];
            redirectedOffTopic?: boolean;
            suggestions?: ScopeRedirectSuggestion[];
            error?: string;
          };

          if (!resp.ok) {
            throw new Error(
              data.error || 'Unable to generate a GTA 6 tactical response.'
            );
          }

          const modelMsg: TacticalChatMessage = {
            id: `model-${Date.now()}`,
            role: 'model',
            text: data.text || 'Briefing ready.',
            modelUsed: data.modelUsed,
            sources: Array.isArray(data.sources) ? data.sources : [],
            redirectedOffTopic: Boolean(data.redirectedOffTopic),
            suggestions: Array.isArray(data.suggestions) ? data.suggestions : [],
          };

          setMessages((prev) => [...prev, modelMsg]);
        } catch (err) {
          setErrorMessage(
            err instanceof Error
              ? err.message
              : 'Unable to reach the GTA-VI Tactical Assistant.'
          );
        } finally {
          setIsSending(false);
        }
      },
      [
        activeChapter,
        activeMissionTitle,
        getIdToken,
        isSending,
        messages,
        modelMode,
        selectedDistrict,
        selectedLocationLabel,
        useSearchGrounding,
        user,
        workspaceMode,
      ]
    );

    const handleClearThread = useCallback(async () => {
      setMessages([]);
      setErrorMessage(null);
      if (user) {
        try {
          const token = await getIdToken();
          if (token) {
            await fetch('/api/chat/history', {
              method: 'DELETE',
              headers: {
                Authorization: `Bearer ${token}`,
              },
            });
          }
        } catch {
          // ignore network errors on clear
        }
      }
    }, [getIdToken, user]);

    if (!isOpen) return null;

    const contextSummaryParts = [
      workspaceMode === 'split'
        ? 'Split Screen'
        : workspaceMode === 'guide'
          ? 'Strategy Guide'
          : workspaceMode === 'codex'
            ? 'Leonida Codex'
            : '3D Map',
      activeChapter === 'all' ? 'All Chapters' : `Ch ${activeChapter}`,
      selectedLocationLabel ?? activeMissionTitle ?? null,
    ].filter(Boolean);

    return (
      <aside
        role="dialog"
        aria-label="GTA-VI Planner Tactical AI Assistant"
        data-testid="tactical-chat-drawer"
        className="fixed top-[106px] md:top-16 right-3 bottom-3 z-40 w-[min(430px,calc(100vw-1.5rem))] rounded-2xl vice-glass-panel flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="shrink-0 px-4 py-3 vice-panel-header flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <Sparkles
                className="w-4 h-4 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold tracking-wide text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                GTA-VI Tactical Assistant
              </h2>
            </div>
            <p className="text-[11px] text-[#6D2869] dark:text-[#E9D5FF]/85 truncate mt-0.5">
              {contextSummaryParts.join(' · ')}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearThread()}
                data-testid="tactical-chat-clear-btn"
                title="Clear conversation"
                aria-label="Clear conversation"
                className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#6B21A8] dark:text-[#F5D0FE] hover:text-[#BE185D] dark:hover:text-white hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16 transition-colors cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              data-testid="tactical-chat-close-btn"
              aria-label="Close Tactical Assistant"
              className="h-8 w-8 rounded-lg inline-flex items-center justify-center text-[#6B21A8] dark:text-[#F5D0FE] hover:text-[#3B0F4C] dark:hover:text-white hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/16 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Model Mode + Scoped GTA 6 Web Grounding Controls */}
        <div className="shrink-0 px-4 py-2.5 border-b border-[#A21CAF]/14 dark:border-[#F472B6]/18 flex flex-wrap items-center justify-between gap-2 bg-[#FAF0F8]/75 dark:bg-[#1E0A2E]/75">
          <div
            role="group"
            aria-label="Assistant response speed"
            className="inline-flex p-0.5 vice-segmented-track rounded-lg gap-0.5"
          >
            <button
              type="button"
              onClick={() => setModelMode('hydrogen')}
              aria-pressed={modelMode === 'hydrogen'}
              data-testid="chat-mode-hydrogen"
              className={`min-h-7 px-2.5 py-1 text-[11px] font-semibold rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                modelMode === 'hydrogen'
                  ? 'vice-cta-primary'
                  : 'text-[#5B216E] dark:text-[#E9D5FF]'
              }`}
            >
              <Sparkles className="w-3 h-3" aria-hidden="true" />
              <span>Tactical</span>
            </button>
            <button
              type="button"
              onClick={() => setModelMode('flash-lite')}
              aria-pressed={modelMode === 'flash-lite'}
              data-testid="chat-mode-flash-lite"
              className={`min-h-7 px-2.5 py-1 text-[11px] font-semibold rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors ${
                modelMode === 'flash-lite'
                  ? 'vice-cta-primary'
                  : 'text-[#5B216E] dark:text-[#E9D5FF]'
              }`}
            >
              <Zap className="w-3 h-3" aria-hidden="true" />
              <span>Quick</span>
            </button>
          </div>

          {modelMode === 'hydrogen' && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#5B216E] dark:text-[#E9D5FF] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={useSearchGrounding}
                onChange={(e) => setUseSearchGrounding(e.target.checked)}
                data-testid="chat-gta6-grounding-checkbox"
                className="w-3.5 h-3.5 rounded accent-[#BE185D] dark:accent-[#EC4899] cursor-pointer"
              />
              <Globe className="w-3 h-3 text-[#BE185D] dark:text-[#F472B6]" aria-hidden="true" />
              <span>GTA 6 intel grounding</span>
            </label>
          )}
        </div>

        {/* Scrollable Message Thread */}
        <div
          data-testid="tactical-chat-messages"
          className="flex-1 overflow-y-auto atlas-scroll-smooth p-4 space-y-3"
        >
          {loadingHistory && (
            <div className="flex items-center gap-2 text-xs text-[#6D2869] dark:text-[#E9D5FF]">
              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              <span>Loading your briefing history...</span>
            </div>
          )}

          {messages.length === 0 && !loadingHistory && (
            <div className="space-y-3">
              <div className="p-3.5 rounded-xl vice-subsurface space-y-1.5">
                <div className="font-display text-sm font-bold text-[#3B0F4C] dark:text-white">
                  Leonida &amp; GTA-VI Planner Exclusive Briefing
                </div>
                <p className="text-xs leading-relaxed text-[#5B216E] dark:text-[#E9D5FF]/90">
                  Ask anything about Grand Theft Auto VI, the State of Leonida,
                  Chapter 1–5 walkthroughs, districts, shipwrecks, GPS routes,
                  or Split-Screen planner tools. Off-topic questions are
                  automatically redirected back to GTA-VI Planner categories.
                </p>
              </div>

              <div className="space-y-1.5">
                <div className="text-[11px] font-semibold uppercase tracking-wide text-[#86198F] dark:text-[#F0ABFC]">
                  Quick GTA 6 Prompts
                </div>
                <div className="grid grid-cols-1 gap-1.5">
                  {STARTER_PROMPTS.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => void sendMessage(prompt)}
                      className="text-left p-2.5 rounded-xl vice-subsurface hover:border-[#BE185D]/50 dark:hover:border-[#F472B6]/55 text-xs font-medium text-[#3B0F4C] dark:text-[#FDF4FF] flex items-center justify-between gap-2 cursor-pointer transition-colors"
                    >
                      <span>{prompt}</span>
                      <ArrowRight
                        className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
                        aria-hidden="true"
                      />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div key={msg.id} className="flex justify-end">
                  <div className="max-w-[88%] rounded-2xl rounded-br-sm px-3.5 py-2.5 text-xs leading-relaxed vice-cta-primary shadow-sm">
                    {msg.text}
                  </div>
                </div>
              );
            }

            return (
              <div key={msg.id} className="flex justify-start">
                <div
                  className={`max-w-[94%] rounded-2xl rounded-bl-sm p-3.5 space-y-2.5 ${
                    msg.redirectedOffTopic
                      ? 'bg-[#FDF2F8] dark:bg-[#2B1040] border border-[#BE185D]/40 dark:border-[#F472B6]/45 text-[#3B0F4C] dark:text-[#FDF4FF]'
                      : 'vice-subsurface text-[#3B0F4C] dark:text-[#FDF4FF]'
                  }`}
                >
                  <FormattedBriefingText text={msg.text} />

                  {msg.suggestions && msg.suggestions.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {msg.suggestions.map((sug) => (
                        <button
                          key={sug.label}
                          type="button"
                          onClick={() => {
                            if (sug.promptText && !sug.searchQuery && !sug.workspaceMode) {
                              void sendMessage(sug.promptText);
                            } else {
                              onSelectSuggestion(sug);
                            }
                          }}
                          className="inline-flex items-center gap-1 min-h-7 px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-[#3D1759] text-[#4A1259] dark:text-[#FDF4FF] border border-[#A21CAF]/25 dark:border-[#F472B6]/35 hover:border-[#BE185D] dark:hover:border-[#F472B6] cursor-pointer transition-colors"
                        >
                          <Compass
                            className="w-3 h-3 text-[#BE185D] dark:text-[#F472B6]"
                            aria-hidden="true"
                          />
                          <span>{sug.label}</span>
                        </button>
                      ))}
                    </div>
                  )}

                  {msg.sources && msg.sources.length > 0 && (
                    <div className="pt-2 border-t border-[#A21CAF]/14 dark:border-[#F472B6]/18 space-y-1">
                      <div className="text-[10px] font-semibold uppercase tracking-wide text-[#86198F] dark:text-[#F0ABFC]">
                        GTA 6 References
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {msg.sources.map((src) => (
                          <a
                            key={src.url}
                            href={src.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-[#F6E3F4] dark:bg-[#3B1455] text-[#4A1259] dark:text-[#FBCFE8] hover:underline"
                          >
                            <span className="truncate max-w-44">{src.title}</span>
                            <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {isSending && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-bl-sm px-3.5 py-2.5 vice-subsurface inline-flex items-center gap-2 text-xs text-[#5B216E] dark:text-[#E9D5FF]">
                <Loader2
                  className="w-3.5 h-3.5 animate-spin text-[#BE185D] dark:text-[#F472B6]"
                  aria-hidden="true"
                />
                <span>Preparing GTA 6 tactical briefing...</span>
              </div>
            </div>
          )}

          {errorMessage && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/60 border border-rose-500/40 text-xs text-rose-800 dark:text-rose-200"
            >
              {errorMessage}
            </div>
          )}

          <div ref={scrollEndRef} />
        </div>

        {/* Input Form */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(draft);
          }}
          className="shrink-0 p-3 border-t border-[#A21CAF]/16 dark:border-[#F472B6]/18 bg-[#FAF0F8]/90 dark:bg-[#1E0A2E]/90 flex items-center gap-2"
        >
          <label htmlFor="tactical-chat-input" className="sr-only">
            Ask GTA-VI Tactical Assistant
          </label>
          <input
            id="tactical-chat-input"
            data-testid="tactical-chat-input"
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Ask about GTA 6 missions, POIs, or Split Screen..."
            maxLength={4000}
            className="flex-1 min-h-10 px-3 py-2 text-xs rounded-xl vice-input"
          />
          <button
            type="submit"
            disabled={isSending || !draft.trim()}
            data-testid="tactical-chat-send-btn"
            aria-label="Send message"
            className="min-h-10 px-3.5 py-2 rounded-xl vice-cta-primary text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shrink-0"
          >
            {isSending ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            <span className="hidden sm:inline">Ask</span>
          </button>
        </form>
      </aside>
    );
  }
);
