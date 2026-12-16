import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import type { ResolvedLocation, SavedPlaceSnapshot } from '../types/map';
import {
  buildSmartYoutubeSearchUrl,
  formatPoiConsoleMessage,
  formatPoiKeepNote,
  formatSavedPlaceConsoleMessage,
  formatSavedPlaceKeepNote,
  formatSavedPlacesBundleKeepNote,
  resolvePoiYoutubeLink,
  sanitizeYoutubeUrl,
} from './missionKeepHelpers';

const samplePoi: ResolvedLocation = {
  seed: {
    id: 'ocean-drive-strip',
    gameLabel: 'Ocean Beach Strip',
    gameDistrict: 'Ocean Beach',
    regionId: 'vice-beach',
    regionName: 'Vice Beach',
    layerId: 'businesses',
    gameNote: 'Neon Art Deco beachfront strip packed with side hustles.',
    activities: ['Nightclub recon', 'Getaway car stash'],
    sourceTag: 'Official Reveal',
    mapPoint: { x: 84, y: 58 },
    worldPoint: { x: 1120, y: -640 },
    focusTilt: 48,
    focusHeading: 335,
    focusZoom: 16.2,
    focusRange: 650,
  },
  mapPoint: { x: 84, y: 58 },
  worldPoint: { x: 1120, y: -640 },
  placeId: 'ocean-drive-strip',
  rating: null,
  userRatingCount: null,
  photoUrl: null,
  websiteUri: null,
  county: 'Vice-Dale County',
};

const sampleSnapshot: SavedPlaceSnapshot = {
  id: 'snap-1',
  title: 'Ocean Beach Recon',
  note: 'Alleyway entry behind hotel',
  createdAt: '2026-11-26T09:00:00.000Z',
  viewMode: 'leonidaAtlas',
  captureSource: 'canvas-hires',
  camera: {
    mapCenter: { x: 84, y: 58 },
    worldCenter: { x: 1120, y: -640 },
    zoom: 16.2,
    tilt: 50,
    heading: 330,
    range: 650,
  },
  selectedLocationId: 'ocean-drive-strip',
  selectedLocationLabel: 'Ocean Beach Strip',
  width: 1280,
  height: 720,
  imageDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
  thumbnailDataUrl: 'data:image/png;base64,iVBORw0KGgo=',
};

describe('YouTube mission links & Google Keep formatting helpers', () => {
  it('sanitizes valid YouTube and youtu.be URLs while rejecting unsafe or external hosts', () => {
    assert.equal(
      sanitizeYoutubeUrl('https://www.youtube.com/watch?v=QdBZY2fkU-0'),
      'https://www.youtube.com/watch?v=QdBZY2fkU-0'
    );
    assert.equal(
      sanitizeYoutubeUrl('youtu.be/QdBZY2fkU-0?t=42'),
      'https://youtu.be/QdBZY2fkU-0?t=42'
    );
    assert.equal(
      sanitizeYoutubeUrl('http://m.youtube.com/watch?v=abc123'),
      'https://m.youtube.com/watch?v=abc123'
    );
    assert.equal(sanitizeYoutubeUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeYoutubeUrl('https://evil.example.com/watch?v=1'), null);
    assert.equal(sanitizeYoutubeUrl('   '), null);
  });

  it('builds smart YouTube mission search links and honors valid custom overrides', () => {
    const smart = buildSmartYoutubeSearchUrl(samplePoi);
    assert.ok(smart.startsWith('https://www.youtube.com/results?search_query='));
    assert.ok(decodeURIComponent(smart).includes('GTA 6 Ocean Beach Strip'));

    const fallbackResolved = resolvePoiYoutubeLink(samplePoi, 'https://not-youtube.com/v');
    assert.equal(fallbackResolved.isCustom, false);
    assert.equal(fallbackResolved.url, smart);

    const customResolved = resolvePoiYoutubeLink(
      samplePoi,
      'https://youtu.be/QdBZY2fkU-0'
    );
    assert.equal(customResolved.isCustom, true);
    assert.equal(customResolved.url, 'https://youtu.be/QdBZY2fkU-0');
  });

  it('formats Keep-ready POI notes and Saved Places checklists cleanly', () => {
    const poiNote = formatPoiKeepNote(samplePoi, {
      chapter: 1,
      elevMeters: 14,
      youtubeUrl: 'https://youtu.be/QdBZY2fkU-0',
      isDiscovered: false,
    });
    assert.ok(poiNote.includes('Ocean Beach Strip (Chapter 1)'));
    assert.ok(poiNote.includes('[ ] Nightclub recon'));
    assert.ok(poiNote.includes('YouTube Guide: https://youtu.be/QdBZY2fkU-0'));

    const snapNote = formatSavedPlaceKeepNote(sampleSnapshot);
    assert.ok(snapNote.includes('Ocean Beach Recon'));
    assert.ok(snapNote.includes('Alleyway entry behind hotel'));

    const bundle = formatSavedPlacesBundleKeepNote([sampleSnapshot]);
    assert.ok(bundle.includes('Leonida Saved Places (1)'));
    assert.ok(bundle.includes('[ ] 1. Ocean Beach Recon'));
  });

  it('formats Xbox Messages and PlayStation Messages share payloads for POIs and saved shots', () => {
    const xboxPoi = formatPoiConsoleMessage(samplePoi, 'xbox', {
      chapter: 1,
      elevMeters: 14,
      youtubeUrl: 'https://youtu.be/QdBZY2fkU-0',
      isDiscovered: true,
    });
    assert.ok(xboxPoi.includes('[GTA 6 · Xbox Squad]'));
    assert.ok(xboxPoi.includes('Ocean Beach Strip (Ch 1)'));
    assert.ok(xboxPoi.includes('Cleared'));

    const psnSnap = formatSavedPlaceConsoleMessage(sampleSnapshot, 'playstation');
    assert.ok(psnSnap.includes('[GTA 6 · PlayStation Squad]'));
    assert.ok(psnSnap.includes('Ocean Beach Recon'));
    assert.ok(psnSnap.includes('Alleyway entry behind hotel'));
  });
});
