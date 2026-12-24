/**
 * Which routes search engines may index. Public marketing pages go in the
 * sitemap; the signed-in workspace, auth callbacks and APIs are disallowed.
 */
export const PUBLIC_PAGES = [
  { path: '/', changeFrequency: 'weekly', priority: 1 },
  { path: '/pricing', changeFrequency: 'monthly', priority: 0.8 },
  { path: '/faq', changeFrequency: 'monthly', priority: 0.7 },
  { path: '/help', changeFrequency: 'monthly', priority: 0.6 },
  { path: '/site-map', changeFrequency: 'monthly', priority: 0.5 },
  { path: '/signup', changeFrequency: 'yearly', priority: 0.5 },
  { path: '/login', changeFrequency: 'yearly', priority: 0.3 },
  { path: '/privacy', changeFrequency: 'yearly', priority: 0.2 },
  { path: '/terms', changeFrequency: 'yearly', priority: 0.2 },
] as const;

export const PRIVATE_PATHS = [
  '/api/',
  '/auth/',
  '/admin',
  '/bonds',
  '/orders',
  '/payments',
  '/dashboard',
  '/dev/',
  '/documents',
  '/invite/',
  '/notifications',
  '/onboarding',
  '/ports',
  '/research',
  '/settings',
  '/shipments',
] as const;
