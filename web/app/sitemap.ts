import type { MetadataRoute } from 'next';
import { appUrl } from '@/lib/app-url';
import { PUBLIC_PAGES } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const base = appUrl();
  return PUBLIC_PAGES.map((page) => ({
    url: `${base}${page.path}`,
    changeFrequency: page.changeFrequency,
    priority: page.priority,
  }));
}
