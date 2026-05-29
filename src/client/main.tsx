import { StrictMode, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import {
  addNode,
  addPage,
  bindingsFromData,
  createPdfLayoutData,
  createResolveRequest,
  defaultBindings,
  defaultEditorState,
  deleteNode,
  deletePage,
  duplicateNode,
  duplicatePage,
  findNode,
  getFrame,
  pagesToArray,
  updateNode,
  updateNodeFrame,
  validateDocument,
  type BindingState,
  type EditorState,
  type NodeKind,
  type PdfColor,
  type PdfConditionGroup,
  type PdfLayoutData,
  type PdfLayoutDocument,
  type PdfLayoutNode,
  type PdfLayoutPage,
  type PdfRect,
  type PdfResolveResult,
  type ResolveMode
} from '../shared/sample.js';
import './styles.css';

const STORAGE_KEY = 'papyr-pdf-layout-editor:v1';
const nodeKinds: NodeKind[] = [
  'PdfLayoutText',
  'PdfLayoutImage',
  'PdfLayoutStaticTable',
  'PdfLayoutDataTable',
  'PdfLayoutShape',
  'PdfLayoutGroup'
];
const textAligns = ['PdfTextAlignLeft', 'PdfTextAlignCenter', 'PdfTextAlignRight'];
const imageFits = ['PdfImageFitContain', 'PdfImageFitCover', 'PdfImageFitFill'];
const shapeKinds = ['PdfShapeLine', 'PdfShapeRectangle'];

function App(): JSX.Element {
  const [state, setState] = useState<EditorState>(() => readSavedState());
  const [result, setResult] = useState<PdfResolveResult | undefined>();
  const [error, setError] = useState<string | undefined>();
  const [jsonDraft, setJsonDraft] = useState(() => formatJson(readSavedState().document));
  const [jsonError, setJsonError] = useState<string | undefined>();

  const pages = pagesToArray(state.document);
  const activePage = pages.find((page) => page.id === state.selectedPageId) ?? pages[0];
  const selectedNode = findNode(state.document, state.selectedNodeId);
  const resolvedPage = result?.pages.find((page) => page.id === activePage.id) ?? result?.pages[0];
  const resolvedNodes = resolvedPage?.nodes ?? [];
  const request = useMemo(
    () => createResolveRequest(state.document, state.data, state.mode),
    [state.document, state.data, state.mode]
  );
  const bindings = bindingsFromData(state.data);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }, [state]);

  useEffect(() => {
    setJsonDraft(formatJson(state.document));
  }, [state.document]);

  useEffect(() => {
    let cancelled = false;
    async function resolve(): Promise<void> {
      const validationError = validateDocument(state.document);
      if (validationError) {
        setError(validationError);
        return;
      }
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
  }, [request, state.document]);

  function patchState(patch: Partial<EditorState>): void {
    setState((current) => ({ ...current, ...patch }));
  }

  function patchBindings(nextBindings: BindingState): void {
    patchState({ data: createPdfLayoutData(nextBindings) });
  }

  function mutateSelected(updater: (node: PdfLayoutNode) => PdfLayoutNode): void {
    if (!selectedNode) return;
    patchState({ document: updateNode(state.document, state.selectedNodeId, updater) });
  }

  function selectNode(nodeId: string): void {
    patchState({ selectedNodeId: nodeId });
  }

  function applyDocument(nextDocument: PdfLayoutDocument, selectedNodeId = state.selectedNodeId): void {
    const validationError = validateDocument(nextDocument);
    if (validationError) {
      setJsonError(validationError);
      return;
    }
    const nextPages = pagesToArray(nextDocument);
    patchState({
      document: nextDocument,
      selectedPageId: nextPages.some((page) => page.id === state.selectedPageId)
        ? state.selectedPageId
        : nextPages[0].id,
      selectedNodeId
    });
    setJsonError(undefined);
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="brand">
          <strong>Papyr PDF Layout Editor</strong>
          <span>{state.document.title}</span>
        </div>
        <div className="segmented" aria-label="Resolve mode">
          <button type="button" aria-pressed={state.mode === 'editor_preview'} onClick={() => patchState({ mode: 'editor_preview' })}>
            Editor preview
          </button>
          <button type="button" aria-pressed={state.mode === 'pdf_render'} onClick={() => patchState({ mode: 'pdf_render' })}>
            PDF render
          </button>
        </div>
        <div className="top-actions">
          <button type="button" onClick={() => downloadJson('template.json', state.document)}>
            Export template
          </button>
          <button type="button" onClick={() => downloadJson('resolved-layout.json', result ?? request)}>
            Export resolved
          </button>
          <label className="file-button">
            Import JSON
            <input
              type="file"
              accept="application/json,.json"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) void importDocument(file, (document) => applyDocument(document));
                event.target.value = '';
              }}
            />
          </label>
          <button type="button" onClick={() => patchState(defaultEditorState)}>
            Reset
          </button>
        </div>
      </header>

      <main className="workspace">
        <aside className="panel layers-panel">
          <PanelHeader title="Pages" caption="Switch pages and manage page templates." />
          <div className="page-tabs">
            {pages.map((page) => (
              <button
                key={page.id}
                type="button"
                className={page.id === activePage.id ? 'is-active' : ''}
                onClick={() => patchState({ selectedPageId: page.id })}
              >
                {page.id}
              </button>
            ))}
          </div>
          <div className="button-grid">
            <button type="button" onClick={() => {
              const [document, pageId] = addPage(state.document);
              patchState({ document, selectedPageId: pageId, selectedNodeId: '' });
            }}>
              Add page
            </button>
            <button type="button" onClick={() => {
              const [document, pageId] = duplicatePage(state.document, activePage.id);
              patchState({ document, selectedPageId: pageId, selectedNodeId: '' });
            }}>
              Duplicate
            </button>
            <button type="button" onClick={() => {
              const [document, pageId] = deletePage(state.document, activePage.id);
              patchState({ document, selectedPageId: pageId, selectedNodeId: '' });
            }}>
              Delete
            </button>
          </div>

          <PanelHeader title="Layers" caption="Template nodes on the selected page." />
          <AddNodeControl
            onAdd={(kind) => {
              const [document, nodeId] = addNode(state.document, activePage.id, kind);
              patchState({ document, selectedNodeId: nodeId });
            }}
          />
          <div className="layers">
            {activePage.nodes.map((node) => (
              <LayerRow
                key={getFrame(node).id}
                node={node}
                selectedNodeId={state.selectedNodeId}
                onSelect={selectNode}
              />
            ))}
          </div>
        </aside>

        <section className="canvas-zone">
          <div className="canvas-head">
            <div>
              <h1>{state.document.title}</h1>
              <p>{result ? `resolved: ${result.mode}` : 'resolving...'}</p>
            </div>
            <span className="page-size">
              {activePage.size.width} x {activePage.size.height} pt
            </span>
          </div>
          <div className="paper" aria-label="PDF page preview" style={{ width: activePage.size.width, height: activePage.size.height }}>
            {resolvedNodes.map((node) => (
              <ResolvedNode
                key={node.node_id}
                node={node}
                selected={node.node_id === state.selectedNodeId}
                onSelect={() => selectNode(node.node_id)}
                onCommitRect={(rect) =>
                  patchState({
                    document: updateNode(state.document, node.node_id, (templateNode) =>
                      updateNodeFrame(templateNode, { ...getFrame(templateNode), rect })
                    )
                  })
                }
              />
            ))}
          </div>
        </section>

        <aside className="panel inspector-panel">
          <PanelHeader title="Bindings" caption="Values sent to resolve_pdf_layout_document." />
          <BindingEditor bindings={bindings} onChange={patchBindings} />

          <PanelHeader title="Document" caption="Template metadata and page size." />
          <DocumentEditor
            document={state.document}
            page={activePage}
            onDocument={(document) => applyDocument(document)}
            onPage={(page) =>
              applyDocument({
                ...state.document,
                pages: pagesToDocumentPages(pages.map((item) => (item.id === activePage.id ? page : item)))
              })
            }
          />

          <PanelHeader title="Selected" caption="Type-aware node editing." />
          {selectedNode ? (
            <NodeInspector
              node={selectedNode}
              onChange={(node, nextId) => {
                mutateSelected(() => node);
                if (nextId) patchState({ selectedNodeId: nextId });
              }}
              onDuplicate={() => {
                const [document, nodeId] = duplicateNode(state.document, activePage.id, state.selectedNodeId);
                patchState({ document, selectedNodeId: nodeId });
              }}
              onDelete={() => {
                patchState({ document: deleteNode(state.document, state.selectedNodeId), selectedNodeId: '' });
              }}
            />
          ) : (
            <p className="empty padded">Select a node or add one from Layers.</p>
          )}

          <PanelHeader title="Template JSON" caption="Direct edit for advanced schema fields." />
          <div className="json-editor">
            <textarea value={jsonDraft} onChange={(event) => setJsonDraft(event.target.value)} spellCheck={false} />
            {jsonError ? <p className="error">{jsonError}</p> : null}
            <button
              type="button"
              onClick={() => {
                try {
                  applyDocument(JSON.parse(jsonDraft) as PdfLayoutDocument);
                } catch (caught) {
                  setJsonError(caught instanceof Error ? caught.message : String(caught));
                }
              }}
            >
              Apply JSON
            </button>
          </div>

          <PanelHeader title="Diagnostics" caption="Resolver and editor validation." />
          <Diagnostics error={error} result={result} />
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

function AddNodeControl({ onAdd }: { onAdd: (kind: NodeKind) => void }): JSX.Element {
  const [kind, setKind] = useState<NodeKind>('PdfLayoutText');
  return (
    <div className="add-node">
      <select value={kind} onChange={(event) => setKind(event.target.value as NodeKind)}>
        {nodeKinds.map((item) => (
          <option key={item} value={item}>
            {item.replace('PdfLayout', '')}
          </option>
        ))}
      </select>
      <button type="button" onClick={() => onAdd(kind)}>
        Add node
      </button>
    </div>
  );
}

function LayerRow({
  node,
  selectedNodeId,
  onSelect,
  depth = 0
}: {
  node: PdfLayoutNode;
  selectedNodeId: string;
  onSelect: (nodeId: string) => void;
  depth?: number;
}): JSX.Element {
  const frame = getFrame(node);
  const children = node[0] === 'PdfLayoutGroup' ? ((node[1].children as PdfLayoutNode[]) ?? []) : [];
  return (
    <>
      <button
        type="button"
        className={`layer-row ${frame.id === selectedNodeId ? 'is-active' : ''}`}
        style={{ paddingLeft: 7 + depth * 18 }}
        onClick={() => onSelect(frame.id)}
      >
        <span className="node-mark">{node[0].replace('PdfLayout', '').slice(0, 1)}</span>
        <span>
          <span className="layer-title">{frame.id}</span>
          <span className="layer-meta">
            {node[0].replace('PdfLayout', '')} · {frame.rect.width}x{frame.rect.height}
          </span>
        </span>
        <span className="state-pill">{frame.locked ? 'locked' : 'edit'}</span>
      </button>
      {children.map((child) => (
        <LayerRow key={getFrame(child).id} node={child} selectedNodeId={selectedNodeId} onSelect={onSelect} depth={depth + 1} />
      ))}
    </>
  );
}

function ResolvedNode({
  node,
  selected,
  onSelect,
  onCommitRect
}: {
  node: { node_id: string; node_type: string; rect: PdfRect; content?: unknown };
  selected: boolean;
  onSelect: () => void;
  onCommitRect: (rect: PdfRect) => void;
}): JSX.Element {
  const [draftRect, setDraftRect] = useState(node.rect);
  const dragRef = useRef<undefined | { mode: 'move' | 'resize'; startX: number; startY: number; rect: PdfRect }>();
  const draftRectRef = useRef(node.rect);

  useEffect(() => {
    setDraftRect(node.rect);
    draftRectRef.current = node.rect;
  }, [node.rect.x, node.rect.y, node.rect.width, node.rect.height]);

  function begin(event: React.PointerEvent, mode: 'move' | 'resize'): void {
    event.preventDefault();
    event.stopPropagation();
    onSelect();
    dragRef.current = { mode, startX: event.clientX, startY: event.clientY, rect: draftRect };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function move(event: React.PointerEvent): void {
    const drag = dragRef.current;
    if (!drag) return;
    const dx = Math.round(event.clientX - drag.startX);
    const dy = Math.round(event.clientY - drag.startY);
    const nextRect =
      drag.mode === 'move'
        ? { ...drag.rect, x: drag.rect.x + dx, y: drag.rect.y + dy }
        : { ...drag.rect, width: Math.max(1, drag.rect.width + dx), height: Math.max(1, drag.rect.height + dy) };
    draftRectRef.current = nextRect;
    setDraftRect(nextRect);
  }

  function end(): void {
    if (!dragRef.current) return;
    dragRef.current = undefined;
    onCommitRect(draftRectRef.current);
  }

  const className = `pdf-node pdf-node--${node.node_type.replace('_', '-')} ${
    selected ? 'is-selected' : ''
  } ${node.content ? '' : 'is-hidden'}`;
  return (
    <button
      type="button"
      className={className}
      style={{ left: draftRect.x, top: draftRect.y, width: draftRect.width, height: draftRect.height }}
      onClick={onSelect}
      onPointerDown={(event) => begin(event, 'move')}
      onPointerMove={move}
      onPointerUp={end}
    >
      {renderNodeContent(node)}
      {selected ? (
        <span
          className="resize-handle"
          onPointerDown={(event) => begin(event, 'resize')}
          onPointerMove={move}
          onPointerUp={end}
        />
      ) : null}
    </button>
  );
}

function BindingEditor({ bindings, onChange }: { bindings: BindingState; onChange: (bindings: BindingState) => void }): JSX.Element {
  return (
    <div className="fields">
      <TextField label="invoice_number" value={bindings.invoiceNumber} onChange={(invoiceNumber) => onChange({ ...bindings, invoiceNumber })} />
      <TextField label="items.quantity" value={bindings.quantity} placeholder="empty shows {{items.quantity}}" onChange={(quantity) => onChange({ ...bindings, quantity })} />
      <label className="check-row">
        <input type="checkbox" checked={bindings.showLogo} onChange={(event) => onChange({ ...bindings, showLogo: event.target.checked })} />
        show_logo
      </label>
    </div>
  );
}

function DocumentEditor({
  document,
  page,
  onDocument,
  onPage
}: {
  document: PdfLayoutDocument;
  page: PdfLayoutPage;
  onDocument: (document: PdfLayoutDocument) => void;
  onPage: (page: PdfLayoutPage) => void;
}): JSX.Element {
  return (
    <div className="fields">
      <TextField label="document.id" value={document.id} onChange={(id) => onDocument({ ...document, id })} />
      <TextField label="title" value={document.title} onChange={(title) => onDocument({ ...document, title })} />
      <TextField label="page.id" value={page.id} onChange={(id) => onPage({ ...page, id })} />
      <NumberField label="page.width" value={page.size.width} onChange={(width) => onPage({ ...page, size: { ...page.size, width } })} />
      <NumberField label="page.height" value={page.size.height} onChange={(height) => onPage({ ...page, size: { ...page.size, height } })} />
    </div>
  );
}

function NodeInspector({
  node,
  onChange,
  onDuplicate,
  onDelete
}: {
  node: PdfLayoutNode;
  onChange: (node: PdfLayoutNode, nextId?: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}): JSX.Element {
  const frame = getFrame(node);
  const payload = node[1];
  const patchPayload = (patch: Record<string, unknown>) => onChange([node[0], { ...payload, ...patch }]);
  const patchFrame = (patch: Partial<typeof frame>) => {
    const nextFrame = { ...frame, ...patch };
    onChange(updateNodeFrame(node, nextFrame), patch.id);
  };
  return (
    <div className="fields">
      <div className="button-grid">
        <button type="button" onClick={onDuplicate}>Duplicate node</button>
        <button type="button" onClick={onDelete}>Delete node</button>
      </div>
      <TextField label="frame.id" value={frame.id} onChange={(id) => patchFrame({ id })} />
      <RectEditor rect={frame.rect} onChange={(rect) => patchFrame({ rect })} />
      <label className="check-row">
        <input type="checkbox" checked={frame.locked} onChange={(event) => patchFrame({ locked: event.target.checked })} />
        locked
      </label>
      <VisibleWhenEditor frame={frame} onChange={(visible_when) => patchFrame({ visible_when })} />
      {node[0] === 'PdfLayoutText' ? (
        <TextNodeEditor payload={payload} onChange={patchPayload} />
      ) : node[0] === 'PdfLayoutImage' ? (
        <ImageNodeEditor payload={payload} onChange={patchPayload} />
      ) : node[0] === 'PdfLayoutShape' ? (
        <ShapeNodeEditor payload={payload} onChange={patchPayload} />
      ) : node[0] === 'PdfLayoutDataTable' ? (
        <JsonField label="columns" value={payload.columns} onChange={(columns) => patchPayload({ columns })} extra={<TextField label="collection_key" value={String(payload.collection_key ?? '')} onChange={(collection_key) => patchPayload({ collection_key })} />} />
      ) : node[0] === 'PdfLayoutStaticTable' ? (
        <JsonField label="table" value={{ columns: payload.columns, rows: payload.rows }} onChange={(table) => patchPayload(asRecord(table))} />
      ) : (
        <JsonField label="children" value={payload.children ?? []} onChange={(children) => patchPayload({ children })} />
      )}
      <pre>{JSON.stringify(node, null, 2)}</pre>
    </div>
  );
}

function TextNodeEditor({ payload, onChange }: { payload: Record<string, unknown>; onChange: (patch: Record<string, unknown>) => void }): JSX.Element {
  const style = asRecord(payload.style);
  return (
    <>
      <SourceEditor label="source" value={payload.source} fixedTag="PdfFixedText" boundTag="PdfBoundText" onChange={(source) => onChange({ source })} />
      <TextField label="font_family" value={String(style.font_family ?? '')} onChange={(font_family) => onChange({ style: { ...style, font_family } })} />
      <NumberField label="font_size" value={numberOr(style.font_size, 12)} onChange={(font_size) => onChange({ style: { ...style, font_size } })} />
      <SelectField label="align" value={String(style.align ?? 'PdfTextAlignLeft')} options={textAligns} onChange={(align) => onChange({ style: { ...style, align } })} />
      <ColorEditor label="color" value={asColor(style.color)} onChange={(color) => onChange({ style: { ...style, color } })} />
      <label className="check-row"><input type="checkbox" checked={Boolean(style.bold)} onChange={(event) => onChange({ style: { ...style, bold: event.target.checked } })} />bold</label>
      <label className="check-row"><input type="checkbox" checked={Boolean(style.italic)} onChange={(event) => onChange({ style: { ...style, italic: event.target.checked } })} />italic</label>
    </>
  );
}

function ImageNodeEditor({ payload, onChange }: { payload: Record<string, unknown>; onChange: (patch: Record<string, unknown>) => void }): JSX.Element {
  return (
    <>
      <SourceEditor label="source" value={payload.source} fixedTag="PdfFixedImage" boundTag="PdfBoundImage" onChange={(source) => onChange({ source })} />
      <SourceEditor label="alt" value={payload.alt} fixedTag="PdfFixedText" boundTag="PdfBoundText" onChange={(alt) => onChange({ alt })} />
      <SelectField label="fit" value={String(payload.fit ?? 'PdfImageFitContain')} options={imageFits} onChange={(fit) => onChange({ fit })} />
    </>
  );
}

function ShapeNodeEditor({ payload, onChange }: { payload: Record<string, unknown>; onChange: (patch: Record<string, unknown>) => void }): JSX.Element {
  const style = asRecord(payload.style);
  return (
    <>
      <SelectField label="kind" value={String(payload.kind ?? 'PdfShapeLine')} options={shapeKinds} onChange={(kind) => onChange({ kind })} />
      <NumberField label="stroke_width" value={numberOr(style.stroke_width, 1)} onChange={(stroke_width) => onChange({ style: { ...style, stroke_width } })} />
      <ColorEditor label="stroke" value={asColor(style.stroke)} onChange={(stroke) => onChange({ style: { ...style, stroke } })} />
      <ColorEditor label="fill" value={asColor(style.fill)} nullable onChange={(fill) => onChange({ style: { ...style, fill } })} />
    </>
  );
}

function RectEditor({ rect, onChange }: { rect: PdfRect; onChange: (rect: PdfRect) => void }): JSX.Element {
  return (
    <div className="rect-grid">
      {(['x', 'y', 'width', 'height'] as const).map((key) => (
        <NumberField key={key} label={key} value={rect[key]} min={key === 'width' || key === 'height' ? 1 : undefined} onChange={(value) => onChange({ ...rect, [key]: value })} />
      ))}
    </div>
  );
}

function VisibleWhenEditor({ frame, onChange }: { frame: { visible_when?: PdfConditionGroup }; onChange: (value: PdfConditionGroup | undefined) => void }): JSX.Element {
  const enabled = Boolean(frame.visible_when);
  const group = frame.visible_when ?? { operator: 'PdfConditionAll', conditions: [['PdfBoolCondition', { field_key: 'show_logo', operator: 'PdfBoolEquals', expected: true }]] };
  const first = group.conditions[0] ?? ['PdfBoolCondition', { field_key: 'show_logo', operator: 'PdfBoolEquals', expected: true }];
  const firstValue = asRecord(first[1]);
  return (
    <div className="subpanel">
      <label className="check-row"><input type="checkbox" checked={enabled} onChange={(event) => onChange(event.target.checked ? group : undefined)} />visible_when</label>
      {enabled ? (
        <>
          <SelectField label="operator" value={group.operator} options={['PdfConditionAll', 'PdfConditionAny']} onChange={(operator) => onChange({ ...group, operator: operator as PdfConditionGroup['operator'] })} />
          <SelectField label="condition" value={first[0]} options={['PdfBoolCondition', 'PdfStringCondition', 'PdfNumberCondition']} onChange={(tag) => onChange({ ...group, conditions: [[tag, firstValue]] })} />
          <TextField label="field_key" value={String(firstValue.field_key ?? '')} onChange={(field_key) => onChange({ ...group, conditions: [[first[0], { ...firstValue, field_key }]] })} />
          <TextField label="expected" value={String(firstValue.expected ?? '')} onChange={(expected) => onChange({ ...group, conditions: [[first[0], { ...firstValue, expected: coerceExpected(first[0], expected) }]] })} />
        </>
      ) : null}
    </div>
  );
}

function SourceEditor({ label, value, fixedTag, boundTag, onChange }: { label: string; value: unknown; fixedTag: string; boundTag: string; onChange: (value: [string, string]) => void }): JSX.Element {
  const variant = Array.isArray(value) ? value : [fixedTag, ''];
  return (
    <div className="source-row">
      <SelectField label={`${label}.type`} value={String(variant[0])} options={[fixedTag, boundTag]} onChange={(tag) => onChange([tag, String(variant[1] ?? '')])} />
      <TextField label={`${label}.value`} value={String(variant[1] ?? '')} onChange={(next) => onChange([String(variant[0]), next])} />
    </div>
  );
}

function JsonField({ label, value, onChange, extra }: { label: string; value: unknown; onChange: (value: unknown) => void; extra?: JSX.Element }): JSX.Element {
  const [draft, setDraft] = useState(formatJson(value));
  const [error, setError] = useState<string | undefined>();
  useEffect(() => setDraft(formatJson(value)), [JSON.stringify(value)]);
  return (
    <div className="json-field">
      {extra}
      <label>
        {label}
        <textarea value={draft} onChange={(event) => setDraft(event.target.value)} spellCheck={false} />
      </label>
      {error ? <p className="error">{error}</p> : null}
      <button type="button" onClick={() => {
        try {
          onChange(JSON.parse(draft));
          setError(undefined);
        } catch (caught) {
          setError(caught instanceof Error ? caught.message : String(caught));
        }
      }}>Apply {label}</button>
    </div>
  );
}

function Diagnostics({ error, result }: { error?: string; result?: PdfResolveResult }): JSX.Element {
  return (
    <div className="inspector-section">
      {error ? <p className="error">{error}</p> : null}
      {result?.diagnostics.length ? (
        <ul className="diagnostics">
          {result.diagnostics.map((diagnostic, index) => (
            <li key={`${diagnostic.path}-${index}`}><strong>{diagnostic.code}</strong><span>{diagnostic.message}</span></li>
          ))}
        </ul>
      ) : (
        <p className="empty">No diagnostics</p>
      )}
    </div>
  );
}

function TextField({ label, value, placeholder, onChange }: { label: string; value: string; placeholder?: string; onChange: (value: string) => void }): JSX.Element {
  return <label>{label}<input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} /></label>;
}

function NumberField({ label, value, min, onChange }: { label: string; value: number; min?: number; onChange: (value: number) => void }): JSX.Element {
  return <label>{label}<input type="number" min={min} value={value} onChange={(event) => onChange(Math.max(min ?? -Infinity, Math.round(Number(event.target.value) || 0)))} /></label>;
}

function SelectField({ label, value, options, onChange }: { label: string; value: string; options: string[]; onChange: (value: string) => void }): JSX.Element {
  return <label>{label}<select value={value} onChange={(event) => onChange(event.target.value)}>{options.map((option) => <option key={option} value={option}>{option}</option>)}</select></label>;
}

function ColorEditor({ label, value, nullable, onChange }: { label: string; value: PdfColor; nullable?: boolean; onChange: (value: PdfColor | undefined) => void }): JSX.Element {
  return (
    <div className="color-row">
      <span>{label}</span>
      {(['red', 'green', 'blue', 'alpha'] as const).map((key) => (
        <input key={key} type="number" min={0} max={255} value={value[key]} onChange={(event) => onChange({ ...value, [key]: clamp255(Number(event.target.value)) })} />
      ))}
      {nullable ? <button type="button" onClick={() => onChange(undefined)}>none</button> : null}
    </div>
  );
}

function renderNodeContent(node: { content?: unknown }): JSX.Element | string {
  const content = normalizeVariant(node.content);
  if (!content) return 'hidden by visible_when';
  if (content.tag === 'PdfResolvedText') return String(content.value.value ?? '');
  if (content.tag === 'PdfResolvedImage') return 'LOGO';
  if (content.tag === 'PdfResolvedShape') return '';
  if (content.tag === 'PdfResolvedDataTable' || content.tag === 'PdfResolvedStaticTable') {
    const headers = Array.isArray(content.value.headers) ? content.value.headers : [];
    const rows = Array.isArray(content.value.rows) ? content.value.rows : [];
    return (
      <table>
        <thead><tr>{headers.map((header) => <th key={String(header)}>{String(header)}</th>)}</tr></thead>
        <tbody>{rows.map((row: unknown, rowIndex: number) => <tr key={rowIndex}>{(Array.isArray(row) ? row : []).map((cell, cellIndex) => <td key={cellIndex} className={String(cell).startsWith('{{') ? 'placeholder' : ''}>{String(cell)}</td>)}</tr>)}</tbody>
      </table>
    );
  }
  return content.tag.replace('PdfResolved', '');
}

function normalizeVariant(value: unknown): { tag: string; value: Record<string, unknown> } | undefined {
  if (!value) return undefined;
  if (Array.isArray(value)) return { tag: String(value[0]), value: asRecord(value[1]) };
  const record = asRecord(value);
  const [tag, payload] = Object.entries(record)[0] ?? [];
  return tag ? { tag, value: asRecord(payload) } : undefined;
}

function readSavedState(): EditorState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (!saved) return defaultEditorState;
    const parsed = JSON.parse(saved) as EditorState;
    return parsed.schemaVersion === 1 ? parsed : defaultEditorState;
  } catch {
    return defaultEditorState;
  }
}

function pagesToDocumentPages(pages: PdfLayoutPage[]): PdfLayoutDocument['pages'] {
  const [first, ...rest] = pages;
  return { first: first ?? { id: 'page-1', size: { width: 595, height: 842 }, nodes: [] }, rest };
}

function formatJson(value: unknown): string {
  return JSON.stringify(value, null, 2);
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

function asColor(value: unknown): PdfColor {
  const record = asRecord(value);
  return {
    red: numberOr(record.red, 0),
    green: numberOr(record.green, 0),
    blue: numberOr(record.blue, 0),
    alpha: numberOr(record.alpha, 255)
  };
}

function numberOr(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

function clamp255(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value || 0)));
}

function coerceExpected(tag: string, value: string): string | number | boolean {
  if (tag === 'PdfBoolCondition') return value === 'true';
  if (tag === 'PdfNumberCondition') return Math.round(Number(value) || 0);
  return value;
}

async function importDocument(file: File, onDocument: (document: PdfLayoutDocument) => void): Promise<void> {
  const text = await file.text();
  onDocument(JSON.parse(text) as PdfLayoutDocument);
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
