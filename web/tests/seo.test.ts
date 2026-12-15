import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import robots from '@/app/robots';
import sitemap from '@/app/sitemap';
import { appUrl } from '@/lib/app-url';
import { PRIVATE_PATHS, PUBLIC_PAGES } from '@/lib/seo';

const APP = join(__dirname, '..', 'app');

function pageFileFor(path: string): boolean {
  const rel = path === '/' ? '' : path.slice(1);
  return ['(public)', '(auth)'].some((group) => existsSync(join(APP, group, rel, 'page.tsx')));
}

describe('SEO: robots and sitemap', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('builds absolute URLs from NEXT_PUBLIC_APP_URL without a trailing slash', () => {
    vi.stubEnv('NEXT_PUBLIC_APP_URL', 'https://exportops.example/');
    expect(appUrl()).toBe('https://exportops.example');
    expect(robots().sitemap).toBe('https://exportops.example/sitemap.xml');
    expect(sitemap()[0].url).toBe('https://exportops.example/');
  });

  it('lists only public pages that exist in the sitemap', () => {
    for (const page of PUBLIC_PAGES) {
      expect(pageFileFor(page.path), page.path).toBe(true);
    }
    const urls = sitemap().map((e) => new URL(e.url).pathname);
    for (const priv of PRIVATE_PATHS) {
      expect(urls.some((u) => u.startsWith(priv.replace(/\/$/, '')))).toBe(false);
    }
  });

  it('keeps every signed-in workspace route out of search engines', () => {
    const rules = robots().rules;
    const disallow = (Array.isArray(rules) ? rules[0] : rules).disallow as string[];
    const workspaceRoutes = readdirSync(join(APP, '(workspace)'), { withFileTypes: true })
      .filter((d) => d.isDirectory())
      .map((d) => `/${d.name}`);
    for (const route of [...workspaceRoutes, '/api', '/onboarding', '/invite', '/dev']) {
      expect(disallow.some((d) => route.startsWith(d.replace(/\/$/, ''))), route).toBe(true);
    }
  });
});
