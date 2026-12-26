import { DurableObject } from 'cloudflare:workers';
import { loadTrends } from './x-trends.mjs';

export class WorldwideTrends extends DurableObject {
  async read() {
    return loadTrends(this.ctx.storage, this.env.X_BEARER_TOKEN);
  }
}

function panel({ names, time, error }) {
  if (!names) return new Response(error, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  const escape = (s) => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const links = names.map(
    (name) =>
      '<a href="https://x.com/search?q=' +
      encodeURIComponent(name) +
      '" rel="noopener noreferrer" target="_blank">' +
      escape(name) +
      '</a>',
  );
  return new Response(links.join('\n'), {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'X-Sample-Time': String(time),
      'Cache-Control': 'private, no-store',
      'Content-Security-Policy': "default-src 'none'; frame-ancestors 'none'",
    },
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/health') {
      return Response.json({ ok: true }, { headers: { 'Cache-Control': 'no-store' } });
    }
    if (url.pathname === '/x-trends') {
      if (request.method !== 'GET' || url.search) return new Response(null, { status: 400 });
      if (
        !['vogueclouds.com', 'www.vogueclouds.com'].includes(url.hostname) ||
        !env.X_BEARER_TOKEN ||
        env.X_DISABLED === '1'
      )
        return panel({ error: 'disabled' });
      try {
        return panel(await env.X_TRENDS.getByName('worldwide').read());
      } catch {
        // A storage outage must never trigger a direct request to X.
        return panel({ error: 'unavailable' });
      }
    }
    return env.ASSETS.fetch(request);
  },
};
