/** Public origin of the app, without a trailing slash (NEXT_PUBLIC_APP_URL, else localhost). */
export function appUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL?.trim() || 'http://localhost:3000').replace(/\/+$/, '');
}
