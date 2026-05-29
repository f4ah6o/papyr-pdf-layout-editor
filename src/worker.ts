import {
  createPdfLayoutData,
  createResolveRequest,
  createSampleDocument,
  defaultBindings,
  type PdfResolveResult
} from './shared/sample.js';

export interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.pathname === '/api/sample') {
      return json(createResolveRequest(createSampleDocument(), createPdfLayoutData(defaultBindings), 'editor_preview'));
    }
    if (url.pathname === '/api/resolve-pdf-layout') {
      if (request.method !== 'POST') {
        return json({ ok: false, message: 'Method not allowed' }, { status: 405 });
      }
      return resolvePdfLayout(request);
    }
    return env.ASSETS.fetch(request);
  }
};

async function resolvePdfLayout(request: Request): Promise<Response> {
  let input: unknown;
  try {
    input = await request.json();
  } catch {
    return json({ ok: false, message: 'Invalid JSON request body' }, { status: 400 });
  }

  const { resolvePdfLayoutJson } = await import('@f12o/papyr-moonbit-bridge');
  const result = resolvePdfLayoutJson<PdfResolveResult['pages'][number]>(input as never);
  return json(result);
}

function json(value: unknown, init: ResponseInit = {}): Response {
  const headers = new Headers(init.headers);
  headers.set('content-type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(value), { ...init, headers });
}
