import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIKIGTAVI_BASE_URL,
  WIKIGTAVI_LOCATIONS_URL,
  WIKIGTAVI_MISSIONS_URL,
  buildWikigtaviLocationUrl,
  buildWikigtaviMissionUrl,
  buildWikigtaviRegionUrl,
  formatWikigtaviStatusBadge,
  isVercelSecurityCheckpoint,
  parseRobotsSitemapRefs,
  parseWikigtaviSitemapUrls,
  sanitizeWikigtaviUrl,
} from './wikigtaviSource.ts';

test('wikigtaviSource — URL sanitization, deep links, and sitemap parsing', async (t) => {
  await t.test('normalizes valid wikigtavi.com URLs and blocks unsafe/external URLs', () => {
    assert.equal(
      sanitizeWikigtaviUrl('https://wikigtavi.com/locations'),
      'https://www.wikigtavi.com/locations'
    );
    assert.equal(
      sanitizeWikigtaviUrl('/missions?chapter=2'),
      'https://www.wikigtavi.com/missions?chapter=2'
    );
    assert.equal(
      sanitizeWikigtaviUrl('http://www.wikigtavi.com/map'),
      'https://www.wikigtavi.com/map'
    );
    assert.equal(sanitizeWikigtaviUrl('javascript:alert(1)'), null);
    assert.equal(sanitizeWikigtaviUrl('data:text/html,<script>'), null);
    assert.equal(sanitizeWikigtaviUrl('https://evil.example.com/map'), null);
    assert.equal(sanitizeWikigtaviUrl(''), null);
  });

  await t.test('builds valid WikiGTAVI location, region, and mission deep links', () => {
    const locUrl = buildWikigtaviLocationUrl({
      label: 'Ocean View Hotel #1',
      regionId: 'vice-beach',
      district: 'Ocean Beach',
      categoryLabel: 'Safehouse',
    });
    const parsedLoc = new URL(locUrl);
    assert.equal(parsedLoc.origin, WIKIGTAVI_BASE_URL);
    assert.equal(parsedLoc.pathname, '/locations');
    assert.equal(parsedLoc.searchParams.get('q'), 'Ocean View Hotel');
    assert.equal(parsedLoc.searchParams.get('region'), 'Vice Beach');
    assert.equal(parsedLoc.searchParams.get('district'), 'Ocean Beach');

    const regUrl = buildWikigtaviRegionUrl('port-gellhorn');
    assert.ok(regUrl.startsWith(WIKIGTAVI_LOCATIONS_URL));
    assert.ok(regUrl.includes('Port+Gellhorn'));

    const missionUrl = buildWikigtaviMissionUrl({
      title: 'Low Tide Parole',
      chapter: 1,
      regionId: 'leonida-keys',
      district: 'Key Lento Causeway',
    });
    const parsedMission = new URL(missionUrl);
    assert.equal(`${parsedMission.origin}${parsedMission.pathname}`, WIKIGTAVI_MISSIONS_URL);
    assert.equal(parsedMission.searchParams.get('q'), 'Low Tide Parole');
    assert.equal(parsedMission.searchParams.get('chapter'), '1');
    assert.equal(parsedMission.searchParams.get('region'), 'Leonida Keys');
  });

  await t.test('parses sitemap XML and robots.txt strictly scoped to www.wikigtavi.com', () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?>
      <urlset>
        <url><loc>https://www.wikigtavi.com/</loc></url>
        <url><loc>https://wikigtavi.com/map</loc></url>
        <url><loc>https://attacker.test/phish</loc></url>
        <url><loc>https://www.wikigtavi.com/missions</loc></url>
      </urlset>`;
    assert.deepEqual(parseWikigtaviSitemapUrls(xml), [
      'https://www.wikigtavi.com/',
      'https://www.wikigtavi.com/map',
      'https://www.wikigtavi.com/missions',
    ]);

    const robots = [
      'User-Agent: *',
      'Allow: /',
      'Sitemap: https://www.wikigtavi.com/sitemap.xml',
      'Sitemap: https://www.wikigtavi.com/news-sitemap.xml',
      'Sitemap: https://other-site.example/sitemap.xml',
    ].join('\n');
    assert.deepEqual(parseRobotsSitemapRefs(robots), [
      'https://www.wikigtavi.com/sitemap.xml',
      'https://www.wikigtavi.com/news-sitemap.xml',
    ]);
  });

  await t.test('detects Vercel Security Checkpoint and formats sync badges', () => {
    assert.equal(
      isVercelSecurityCheckpoint(
        429,
        { 'x-vercel-mitigated': 'challenge' },
        'Vercel Security Checkpoint'
      ),
      true
    );
    assert.equal(isVercelSecurityCheckpoint(200, {}, '<html>OK</html>'), false);

    assert.equal(
      formatWikigtaviStatusBadge({ status: 'live', robotsVerified: true }),
      'WikiGTAVI · Live Sync'
    );
    assert.equal(
      formatWikigtaviStatusBadge({
        status: 'checkpoint-grounded',
        robotsVerified: true,
      }),
      'WikiGTAVI · Grounded'
    );
    assert.equal(formatWikigtaviStatusBadge(null), 'WikiGTAVI · Open Source');
  });
});
