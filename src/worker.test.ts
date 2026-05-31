import { describe, expect, it, vi } from 'vitest';
import worker from './worker.js';
import {
  createPdfLayoutData,
  createResolveRequest,
  createSampleDocument,
  defaultBindings
} from './shared/sample.js';

vi.mock('@f12o/papyr-moonbit-bridge', () => ({
  resolvePdfLayoutJson: (input: { document?: { id?: string }; mode?: string }) => ({
    ok: Boolean(input.document?.id),
    tool: 'resolve_pdf_layout_document',
    document_id: input.document?.id ?? '',
    mode: input.mode ?? 'pdf_render',
    pages: input.document?.id ? [{ id: 'page-1', size: { width: 595, height: 842 }, nodes: [] }] : [],
    diagnostics: input.document?.id
      ? []
      : [{ kind: 'parse', code: 'bridge_error', path: 'request', message: 'missing document' }]
  })
}));

describe('worker', () => {
  const env: Env = {
    ASSETS: { fetch: async () => new Response('asset') } as unknown as Fetcher
  };

  it('resolves PDF layout requests', async () => {
    const response = await worker.fetch(
      incomingRequest('https://example.test/api/resolve-pdf-layout', {
        method: 'POST',
        body: JSON.stringify(createResolveRequest(createSampleDocument(), createPdfLayoutData(defaultBindings), 'editor_preview'))
      }),
      env
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toMatchObject({
      ok: true,
      document_id: 'invoice-template',
      mode: 'editor_preview'
    });
  });

  it('rejects invalid JSON', async () => {
    const response = await worker.fetch(
      incomingRequest('https://example.test/api/resolve-pdf-layout', {
        method: 'POST',
        body: '{'
      }),
      env
    );
    expect(response.status).toBe(400);
  });
});

function incomingRequest(input: string, init?: RequestInit): Request<unknown, IncomingRequestCfProperties<unknown>> {
  return new Request(input, init) as Request<unknown, IncomingRequestCfProperties<unknown>>;
}
