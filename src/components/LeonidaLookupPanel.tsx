import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  Plus,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { LEONIDA_REGIONS } from '../data/leonidaLayers';
import type {
  GtadbSection,
  LeonidaRegionId,
  ResolvedLocation,
} from '../types/map';
import type { ElevationGrid } from '../utils/gtadbGeo';
import {
  formatElevationMeters,
  formatGtadbMeters,
} from '../utils/gtadbGeo';
import {
  type LeonidaRegionFilter,
  lookupLeonidaPoisAndSectors,
} from '../utils/leonidaEnrichmentLogic';
import { ScopeRedirectBanner } from './ScopeRedirectBanner';
import type { ScopeRedirectSuggestion } from '../utils/gta6ScopeGuard';
import {
  WIKIGTAVI_LOCATIONS_URL,
  buildWikigtaviRegionUrl,
} from '../utils/wikigtaviSource';

interface LeonidaLookupPanelProps {
  locations: ResolvedLocation[];
  sections: GtadbSection[];
  elevationGrid: ElevationGrid | null;
  focusedQueryRequest?: {
    query: string;
    regionId?: LeonidaRegionId;
    nonce: number;
  } | null;
  onSelectLocation: (loc: ResolvedLocation, focus3D?: boolean) => void;
  onQuickJumpRegion: (regionId: LeonidaRegionId) => void;
  onAddRouteStop: (loc: ResolvedLocation) => void;
  onSaveAsCustomWaypoint?: (loc: ResolvedLocation) => void;
  onSelectScopeSuggestion?: (suggestion: ScopeRedirectSuggestion) => void;
}

export const LeonidaLookupPanel = React.memo(function LeonidaLookupPanel({
  locations,
  sections,
  elevationGrid,
  focusedQueryRequest,
  onSelectLocation,
  onQuickJumpRegion,
  onAddRouteStop,
  onSaveAsCustomWaypoint,
  onSelectScopeSuggestion,
}: LeonidaLookupPanelProps) {
  const [expanded, setExpanded] = useState(false);
  const [lookupQuery, setLookupQuery] = useState('');
  const [regionFilter, setRegionFilter] =
    useState<LeonidaRegionFilter>('all');

  useEffect(() => {
    if (!focusedQueryRequest) return;
    setExpanded(true);
    setLookupQuery(focusedQueryRequest.query);
    if (focusedQueryRequest.regionId) {
      setRegionFilter(focusedQueryRequest.regionId);
    }
  }, [focusedQueryRequest]);

  const response = useMemo(
    () =>
      lookupLeonidaPoisAndSectors({
        query: lookupQuery,
        regionFilter,
        locations,
        sections,
        elevationGrid,
        limit: 6,
      }),
    [elevationGrid, locations, lookupQuery, regionFilter, sections]
  );

  const activeRegionLabel =
    regionFilter === 'all'
      ? 'All 7 Regions'
      : LEONIDA_REGIONS.find((r) => r.id === regionFilter)?.shortLabel ??
        'Leonida';

  return (
    <div
      data-testid="leonida-lookup-section"
      className="border-b border-[#A21CAF]/14 dark:border-[#F472B6]/16"
    >
      <div className="px-4 py-2.5 flex items-center justify-between gap-2">
        <button
          type="button"
          data-testid="leonida-lookup-toggle"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-[#BE185D] dark:focus-visible:outline-[#F472B6]"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <Compass
              className="w-3.5 h-3.5 text-[#BE185D] dark:text-[#F472B6] shrink-0"
              aria-hidden="true"
            />
            <span className="text-xs font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] whitespace-nowrap">
              Leonida Sector Lookup
            </span>
            <span className="text-[11px] text-[#6B21A8] dark:text-[#E9D5FF] truncate">
              {activeRegionLabel}
            </span>
          </span>
          {expanded ? (
            <ChevronUp
              className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0"
              aria-hidden="true"
            />
          ) : (
            <ChevronDown
              className="w-4 h-4 text-slate-500 dark:text-slate-300 shrink-0"
              aria-hidden="true"
            />
          )}
        </button>
      </div>

      {expanded && (
        <div
          data-testid="leonida-lookup-body"
          className="px-4 pb-3.5 pt-1 space-y-2.5"
        >
          {/* Scoped Lookup Input */}
          <div className="relative flex items-center">
            <Search
              className="w-3.5 h-3.5 text-[#6B21A8] dark:text-[#E9D5FF] absolute left-2.5 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              data-testid="leonida-lookup-input"
              aria-label="Lookup State of Leonida POIs and sectors"
              value={lookupQuery}
              onChange={(e) => setLookupQuery(e.target.value)}
              placeholder="Lookup Leonida POI, county, or sector..."
              className="w-full min-h-9 pl-8 pr-8 py-1.5 text-xs rounded-xl vice-input"
            />
            {lookupQuery && (
              <button
                type="button"
                aria-label="Clear Leonida lookup query"
                onClick={() => setLookupQuery('')}
                className="absolute right-1.5 min-w-7 min-h-7 flex items-center justify-center rounded-lg text-[#581C87] dark:text-[#E9D5FF] hover:bg-[#BE185D]/10 dark:hover:bg-white/10 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Interactive Leonida Region Filter Bar */}
          <div
            role="group"
            aria-label="Filter lookup by Leonida region"
            className="flex flex-wrap gap-1"
          >
            <button
              type="button"
              data-testid="leonida-region-filter-all"
              aria-pressed={regionFilter === 'all'}
              onClick={() => setRegionFilter('all')}
              className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                regionFilter === 'all'
                  ? 'vice-cta-primary border-transparent'
                  : 'border-[#A21CAF]/22 dark:border-[#F472B6]/24 bg-white/75 dark:bg-[#2B1242]/75 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#3F1961]'
              }`}
            >
              All Leonida
            </button>
            {LEONIDA_REGIONS.map((reg) => {
              const active = regionFilter === reg.id;
              return (
                <button
                  key={reg.id}
                  type="button"
                  data-testid={`leonida-region-filter-${reg.id}`}
                  aria-pressed={active}
                  onClick={() => setRegionFilter(reg.id)}
                  className={`px-2 py-1 rounded-lg text-[10.5px] font-semibold border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    active
                      ? 'vice-cta-primary border-transparent'
                      : 'border-[#A21CAF]/22 dark:border-[#F472B6]/24 bg-white/75 dark:bg-[#2B1242]/75 text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#FCE7F3] dark:hover:bg-[#3F1961]'
                  }`}
                >
                  {reg.shortLabel}
                </button>
              );
            })}
          </div>

          {/* Transparent Primary Open-Source Attribution */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <p
              data-testid="leonida-lookup-source"
              className="text-[10.5px] font-medium text-[#581C87] dark:text-[#E9D5FF]"
            >
              {response.attributionLabel}
            </p>
            <a
              href={
                regionFilter === 'all'
                  ? WIKIGTAVI_LOCATIONS_URL
                  : buildWikigtaviRegionUrl(regionFilter)
              }
              target="_blank"
              rel="noopener noreferrer"
              data-testid="leonida-lookup-wikigtavi-link"
              className="inline-flex items-center gap-1 text-[10.5px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:underline whitespace-nowrap shrink-0"
            >
              <span>www.wikigtavi.com</span>
              <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
            </a>
          </div>

          {/* Scope Enforcement Banner for Non-Leonida / Off-Topic Queries */}
          {!response.allowed && (
            <ScopeRedirectBanner
              compact
              evaluation={response.scopeEvaluation}
              testId="leonida-lookup-scope-banner"
              onClearQuery={() => setLookupQuery('')}
              onSelectSuggestion={(sug) => {
                if (sug.searchQuery !== undefined) {
                  setLookupQuery(sug.searchQuery);
                } else {
                  setLookupQuery('');
                }
                onSelectScopeSuggestion?.(sug);
              }}
            />
          )}

          {/* Sector Dossier Card */}
          {response.allowed && response.sectorDossier && (
            <div
              data-testid="leonida-sector-dossier"
              className="p-2.5 rounded-xl vice-subsurface space-y-1.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] truncate">
                    {response.sectorDossier.regionMeta.name}
                  </div>
                  <div className="text-[10.5px] font-medium text-[#581C87] dark:text-[#E9D5FF]">
                    {response.sectorDossier.regionMeta.county} ·{' '}
                    <span className="font-mono-tabular">
                      {response.sectorDossier.poiCount} POIs
                    </span>
                    {' · '}
                    <span className="font-mono-tabular">
                      {response.sectorDossier.sectionCount} districts
                    </span>
                    {response.sectorDossier.elevationRangeMeters && (
                      <>
                        {' · '}
                        <span className="font-mono-tabular">
                          {response.sectorDossier.elevationRangeMeters.min}–
                          {response.sectorDossier.elevationRangeMeters.max} m
                        </span>
                      </>
                    )}
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="leonida-dossier-jump-btn"
                  onClick={() =>
                    onQuickJumpRegion(response.sectorDossier!.regionMeta.id)
                  }
                  className="min-h-7 px-2 py-1 rounded-lg border border-[#BE185D]/30 dark:border-[#F472B6]/35 text-[10.5px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/15 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  Focus Sector
                </button>
              </div>
              <p className="text-[11px] leading-snug text-[#4A1259] dark:text-[#F3E8FF]">
                {response.sectorDossier.regionMeta.description}
              </p>
            </div>
          )}

          {/* Enriched Match Cards */}
          {response.allowed && response.results.length > 0 && (
            <ul
              data-testid="leonida-lookup-results"
              className="space-y-2 max-h-72 overflow-y-auto atlas-scroll-smooth pr-0.5"
            >
              {response.results.map((item) => (
                <li
                  key={item.id}
                  data-testid={`leonida-lookup-card-${item.id}`}
                  className="p-2.5 rounded-xl border border-[#A21CAF]/18 dark:border-[#F472B6]/22 bg-white/80 dark:bg-[#26103A]/85 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => onSelectLocation(item.location, false)}
                        className="text-left text-xs font-bold text-[#3B0F4C] dark:text-[#FDF4FF] hover:text-[#BE185D] dark:hover:text-[#F472B6] truncate block w-full cursor-pointer"
                      >
                        {item.location.seed.gameLabel}
                      </button>
                      <div className="text-[10.5px] font-medium text-[#581C87] dark:text-[#E9D5FF] truncate">
                        {item.sectionName} · {item.county} · Ch {item.chapter}
                      </div>
                    </div>
                    <span className="text-[10.5px] font-mono-tabular font-semibold text-[#6B21A8] dark:text-[#F5D0FE] shrink-0">
                      {item.elevationMeters !== null
                        ? formatElevationMeters(item.elevationMeters)
                        : formatGtadbMeters(item.worldPoint.x, item.worldPoint.y)}
                    </span>
                  </div>

                  <p className="text-[11px] leading-snug text-[#3B0F4C]/90 dark:text-[#F3E8FF]/90 line-clamp-2">
                    {item.counterpartNote}
                  </p>

                  {item.nearbyAnchors.length > 0 && (
                    <div className="text-[10px] text-[#581C87] dark:text-[#E9D5FF] truncate">
                      Nearby:{' '}
                      {item.nearbyAnchors
                        .slice(0, 2)
                        .map(
                          (a) =>
                            `${a.label} (${a.distanceMeters} m)`
                        )
                        .join(' · ')}
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      data-testid={`leonida-lookup-fly-${item.id}`}
                      onClick={() => onSelectLocation(item.location, true)}
                      className="min-h-7 px-2 py-1 rounded-lg vice-cta-primary text-[10.5px] font-semibold inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Navigation className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Fly 3D</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`leonida-lookup-stop-${item.id}`}
                      onClick={() => onAddRouteStop(item.location)}
                      className="min-h-7 px-2 py-1 rounded-lg border border-[#A21CAF]/24 dark:border-[#F472B6]/26 text-[10.5px] font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3 h-3 shrink-0" aria-hidden="true" />
                      <span>Add Stop</span>
                    </button>
                    {onSaveAsCustomWaypoint && !item.location.isCustomWaypoint && (
                      <button
                        type="button"
                        data-testid={`leonida-lookup-pin-${item.id}`}
                        onClick={() => onSaveAsCustomWaypoint(item.location)}
                        className="min-h-7 px-2 py-1 rounded-lg border border-[#A21CAF]/24 dark:border-[#F472B6]/26 text-[10.5px] font-semibold text-[#3B0F4C] dark:text-[#FDF4FF] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14 inline-flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
                        <span>Pin</span>
                      </button>
                    )}
                    <a
                      href={item.wikiUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      data-testid={`leonida-lookup-wiki-${item.id}`}
                      className="ml-auto min-h-7 px-2 py-1 rounded-lg border border-[#A21CAF]/24 dark:border-[#F472B6]/26 text-[10.5px] font-semibold text-[#9D174D] dark:text-[#FBCFE8] hover:bg-[#BE185D]/10 dark:hover:bg-[#F472B6]/14 inline-flex items-center gap-1 whitespace-nowrap shrink-0"
                    >
                      <span>WikiGTAVI</span>
                      <ExternalLink className="w-2.5 h-2.5 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {response.allowed && response.results.length === 0 && (
            <div className="p-2.5 rounded-xl vice-subsurface text-[11px] text-[#581C87] dark:text-[#E9D5FF] flex items-center gap-2">
              <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              <span>
                No Leonida POI matched &ldquo;{lookupQuery}&rdquo; in{' '}
                {activeRegionLabel}. Try another Leonida district or clear the filter.
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
});
