import { StrictMode, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  createResolveRequest,
  defaultBindings,
  type BindingState,
  type PdfResolvedNode,
  type PdfResolveResult,
  type ResolveMode
} from '../shared/sample.js';
import './styles.css';

const nodeLabels = new Map([
  ['invoice-number', 'Invoice number'],
  ['logo', 'Logo'],
  ['line-items', 'Line items'],
  ['divider', 'Divider']
]);

function App(): JSX.Element {
  const [mode, setMode] = useState<ResolveMode>('editor_preview');
  const [bindings, setBindings] = useState<BindingState>(defaultBindings);
  const [selectedNodeId, setSelectedNodeId] = useState('invoice-number');
  const [result, setResult] = useState<PdfResolveResult | undefined>();
  const [error, setError] = useState<string | undefined>();

  const request = useMemo(() => createResolveRequest(bindings, mode), [bindings, mode]);

  useEffect(() => {
    let cancelled = false;
    async function resolve(): Promise<void> {
      setError(undefined);
      try {
        const response = await fetch('/api/resolve-pdf-layout', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(request)
        });
        const body = (await response.json()) as PdfResolveResult;
        if (!cancelled) setResult(body);
      } catch (caught) {
        if (!cancelled) setError(caught instanceof Error ? caught.message : String(caught));
      }
    }
    void resolve();
    return () => {
      cancelled = true;
    };
  }, [request]);

  const page = result?.pages[0];
  const nodes = page?.nodes ?? [];
  const selectedNode = nodes.find((node) => node.node_id === selectedNodeId) ?? nodes[0];

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <strong>Papyr PDF Layout Editor</strong>
          <span>MoonBit resolver demo</span>
        </div>
        <div className="segmented" aria-label="Resolve mode">
          <button
            type="button"
            aria-pressed={mode === 'editor_preview'}
            onClick={() => setMode('editor_preview')}
          >
            Editor preview
          </button>
          <button
            type="button"
            aria-pressed={mode === 'pdf_render'}
            onClick={() => setMode('pdf_render')}
          >
            PDF render
          </button>
        </div>
        <button
          className="ghost-button"
          type="button"
          onClick={() => downloadJson('resolved-layout.json', result ?? request)}
        >
          Export JSON
        </button>
      </header>

      <main className="workspace">
        <aside className="panel layers-panel">
          <PanelHeader title="Layers" caption="Resolved nodes from the MoonBit PdfLayoutDocument." />
          <div className="layers">
            {nodes.map((node) => (
              <button
                key={node.node_id}
                type="button"
                className={`layer-row ${node.node_id === selectedNode?.node_id ? 'is-active' : ''}`}
                onClick={() => setSelectedNodeId(node.node_id)}
              >
                <span className="node-mark">{node.node_type.slice(0, 1).toUpperCase()}</span>
                <span>
                  <span className="layer-title">{nodeLabels.get(node.node_id) ?? node.node_id}</span>
                  <span className="layer-meta">
                    {node.node_type} · {node.rect.width}x{node.rect.height}
                  </span>
                </span>
                <span className={node.content ? 'state-pill' : 'state-pill is-hidden'}>
                  {node.content ? 'on' : 'hidden'}
                </span>
              </button>
            ))}
          </div>
        </aside>

        <section className="canvas-zone">
          <div className="canvas-head">
            <div>
              <h1>Invoice template</h1>
              <p>{result ? `resolved: ${result.mode}` : 'resolving...'}</p>
            </div>
            <span className="page-size">595 x 842 pt</span>
          </div>
          <div className="paper" aria-label="PDF page preview">
            {nodes.map((node) => (
              <ResolvedNode
                key={node.node_id}
                node={node}
                selected={node.node_id === selectedNode?.node_id}
                onSelect={() => setSelectedNodeId(node.node_id)}
              />
            ))}
          </div>
        </section>

        <aside className="panel inspector-panel">
          <PanelHeader title="Bindings" caption="Values sent to resolve_pdf_layout_document." />
          <div className="fields">
            <label>
              invoice_number
              <input
                value={bindings.invoiceNumber}
                onChange={(event) =>
                  setBindings((current) => ({ ...current, invoiceNumber: event.target.value }))
                }
              />
            </label>
            <label>
              items.quantity
              <input
                placeholder="empty shows {{items.quantity}}"
                value={bindings.quantity}
                onChange={(event) =>
                  setBindings((current) => ({ ...current, quantity: event.target.value }))
                }
              />
            </label>
            <label className="check-row">
              <input
                type="checkbox"
                checked={bindings.showLogo}
                onChange={(event) =>
                  setBindings((current) => ({ ...current, showLogo: event.target.checked }))
                }
              />
              show_logo
            </label>
          </div>

          <div className="inspector-section">
            <h2>Selected</h2>
            <pre>{JSON.stringify(selectedNode ?? null, null, 2)}</pre>
          </div>

          <div className="inspector-section">
            <h2>Diagnostics</h2>
            {error ? <p className="error">{error}</p> : null}
            {result?.diagnostics.length ? (
              <ul className="diagnostics">
                {result.diagnostics.map((diagnostic, index) => (
                  <li key={`${diagnostic.path}-${index}`}>
                    <strong>{diagnostic.code}</strong>
                    <span>{diagnostic.message}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="empty">No diagnostics</p>
            )}
          </div>
        </aside>
      </main>
    </div>
  );
}

function PanelHeader({ title, caption }: { title: string; caption: string }): JSX.Element {
  return (
    <div className="panel-head">
      <h2>{title}</h2>
      <p>{caption}</p>
    </div>
  );
}

function ResolvedNode({
  node,
  selected,
  onSelect
}: {
  node: PdfResolvedNode;
  selected: boolean;
  onSelect: () => void;
}): JSX.Element {
  const style = {
    left: node.rect.x,
    top: node.rect.y,
    width: node.rect.width,
    height: node.rect.height
  };
  const className = `pdf-node pdf-node--${node.node_type.replace('_', '-')} ${
    selected ? 'is-selected' : ''
  } ${node.content ? '' : 'is-hidden'}`;
  return (
    <button type="button" className={className} style={style} onClick={onSelect}>
      {renderNodeContent(node)}
    </button>
  );
}

function renderNodeContent(node: PdfResolvedNode): JSX.Element | string {
  const content = normalizeVariant(node.content);
  if (!content) return 'hidden by visible_when';
  if (content.tag === 'PdfResolvedText') {
    return String(content.value.value ?? '');
  }
  if (content.tag === 'PdfResolvedImage') {
    return 'LOGO';
  }
  if (content.tag === 'PdfResolvedDataTable' || content.tag === 'PdfResolvedStaticTable') {
    const headers = Array.isArray(content.value.headers) ? content.value.headers : [];
    const rows = Array.isArray(content.value.rows) ? content.value.rows : [];
    return (
      <table>
        <thead>
          <tr>
            {headers.map((header) => (
              <th key={String(header)}>{String(header)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row: unknown, rowIndex: number) => (
            <tr key={rowIndex}>
              {(Array.isArray(row) ? row : []).map((cell, cellIndex) => (
                <td key={cellIndex} className={String(cell).startsWith('{{') ? 'placeholder' : ''}>
                  {String(cell)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    );
  }
  return '';
}

function normalizeVariant(value: unknown): { tag: string; value: Record<string, unknown> } | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) {
    return { tag: String(value[0]), value: asRecord(value[1]) };
  }
  const record = asRecord(value);
  const [tag, payload] = Object.entries(record)[0] ?? [];
  if (!tag) return undefined;
  return { tag, value: asRecord(payload) };
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function downloadJson(filename: string, value: unknown): void {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
