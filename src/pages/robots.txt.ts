import type { APIRoute } from 'astro';
import { absoluteUrl } from '../utils/paths';

/**
 * robots.txt is generated (not a static public/ file) so the Sitemap URL
 * derives from the single source of truth (src/config/site.config.ts) and can
 * never drift from the canonical origin again.
 */
export const GET: APIRoute = () => {
  const body = `User-agent: *\nAllow: /\nSitemap: ${absoluteUrl('/sitemap.xml')}\n`;
  return new Response(body, { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
};
