export type ResolveMode = 'editor_preview' | 'pdf_render';
export type NodeKind =
  | 'PdfLayoutText'
  | 'PdfLayoutImage'
  | 'PdfLayoutStaticTable'
  | 'PdfLayoutDataTable'
  | 'PdfLayoutShape'
  | 'PdfLayoutGroup';

export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface PdfColor {
  red: number;
  green: number;
  blue: number;
  alpha: number;
}

export interface PdfNodeFrame {
  id: string;
  rect: PdfRect;
  visible_when?: PdfConditionGroup;
  locked: boolean;
}

export type PdfVariant<T = Record<string, unknown>> = [string, T];
export type PdfLayoutNode = [NodeKind, Record<string, unknown>];

export interface PdfLayoutPage {
  id: string;
  size: { width: number; height: number };
  nodes: PdfLayoutNode[];
}

export interface PdfLayoutDocument {
  id: string;
  title: string;
  pages: { first: PdfLayoutPage; rest: PdfLayoutPage[] };
}

export interface PdfConditionGroup {
  operator: 'PdfConditionAll' | 'PdfConditionAny';
  conditions: PdfVariant[];
}

export interface PdfResolvedNode {
  node_id: string;
  node_type: string;
  rect: PdfRect;
  content?: unknown;
}

export interface PdfResolvedPage {
  id: string;
  size: { width: number; height: number };
  nodes: PdfResolvedNode[];
}

export interface PdfResolveResult {
  ok: boolean;
  tool: string;
  document_id: string;
  mode: string;
  pages: PdfResolvedPage[];
  diagnostics: Array<{
    kind: string;
    code: string;
    path: string;
    message: string;
    expected?: string;
    received?: string;
  }>;
}

export interface BindingState {
  invoiceNumber: string;
  quantity: string;
  showLogo: boolean;
}

export interface EditorState {
  schemaVersion: 1;
  document: PdfLayoutDocument;
  data: PdfLayoutData;
  mode: ResolveMode;
  selectedPageId: string;
  selectedNodeId: string;
}

export interface PdfLayoutData {
  text_values: Array<{ key: string; value: string }>;
  image_values: Array<{ key: string; url: string }>;
  number_values: Array<{ key: string; value: number }>;
  bool_values: Array<{ key: string; value: boolean }>;
  data_lists: Array<{ key: string; rows: Array<{ cells: Array<{ key: string; value: string }> }> }>;
}

export const defaultBindings: BindingState = {
  invoiceNumber: 'INV-100',
  quantity: '',
  showLogo: false
};

export const defaultEditorState: EditorState = {
  schemaVersion: 1,
  document: createSampleDocument(),
  data: createPdfLayoutData(defaultBindings),
  mode: 'editor_preview',
  selectedPageId: 'page-1',
  selectedNodeId: 'invoice-number'
};

export function createSampleDocument(): PdfLayoutDocument {
  return {
    id: 'invoice-template',
    title: 'Invoice',
    pages: {
      first: {
        id: 'page-1',
        size: { width: 595, height: 842 },
        nodes: [
          [
            'PdfLayoutText',
            {
              frame: frame('invoice-number', 40, 36, 180, 24),
              source: ['PdfBoundText', 'invoice_number'],
              style: {
                font_family: 'sans-serif',
                font_size: 16,
                color: color(31, 38, 41),
                align: 'PdfTextAlignLeft',
                bold: true,
                italic: false
              }
            }
          ],
          [
            'PdfLayoutImage',
            {
              frame: {
                id: 'logo',
                rect: { x: 420, y: 32, width: 96, height: 48 },
                visible_when: boolCondition('show_logo', true),
                locked: false
              },
              source: ['PdfBoundImage', 'logo_url'],
              alt: ['PdfFixedText', 'Company logo'],
              fit: 'PdfImageFitContain'
            }
          ],
          [
            'PdfLayoutDataTable',
            {
              frame: frame('line-items', 40, 128, 500, 160),
              collection_key: 'items',
              columns: [
                { key: 'name', header: 'Item', field_key: 'name', width: 300, align: 'PdfTextAlignLeft' },
                { key: 'qty', header: 'Qty', field_key: 'quantity', width: 80, align: 'PdfTextAlignRight' }
              ],
              empty_text: 'No line items'
            }
          ],
          [
            'PdfLayoutShape',
            {
              frame: frame('divider', 40, 312, 500, 1),
              kind: 'PdfShapeLine',
              style: { fill: undefined, stroke: color(210, 214, 218), stroke_width: 1 }
            }
          ]
        ]
      },
      rest: []
    }
  };
}

export function createPdfLayoutData(bindings: BindingState): PdfLayoutData {
  return {
    text_values: [{ key: 'invoice_number', value: bindings.invoiceNumber }],
    image_values: [{ key: 'logo_url', url: 'https://example.test/logo.png' }],
    number_values: [],
    bool_values: [{ key: 'show_logo', value: bindings.showLogo }],
    data_lists: [
      {
        key: 'items',
        rows: [
          {
            cells: [
              { key: 'name', value: 'Design system retainer' },
              ...(bindings.quantity.trim() ? [{ key: 'quantity', value: bindings.quantity.trim() }] : [])
            ]
          },
          {
            cells: [
              { key: 'name', value: 'Implementation review' },
              { key: 'quantity', value: '1' }
            ]
          }
        ]
      }
    ]
  };
}

export function bindingsFromData(data: PdfLayoutData): BindingState {
  return {
    invoiceNumber: data.text_values.find((item) => item.key === 'invoice_number')?.value ?? '',
    quantity:
      data.data_lists
        .find((list) => list.key === 'items')
        ?.rows[0]?.cells.find((cell) => cell.key === 'quantity')?.value ?? '',
    showLogo: data.bool_values.find((item) => item.key === 'show_logo')?.value ?? false
  };
}

export function createResolveRequest(document: PdfLayoutDocument, data: PdfLayoutData, mode: ResolveMode) {
  return { document, data, mode };
}

export function pagesToArray(document: PdfLayoutDocument): PdfLayoutPage[] {
  return [document.pages.first, ...document.pages.rest];
}

export function pagesFromArray(pages: PdfLayoutPage[]): PdfLayoutDocument['pages'] {
  const [first, ...rest] = pages.length ? pages : [createPage('page-1')];
  return { first, rest };
}

export function updatePages(document: PdfLayoutDocument, updater: (pages: PdfLayoutPage[]) => PdfLayoutPage[]) {
  return { ...document, pages: pagesFromArray(updater(pagesToArray(document))) };
}

export function getFrame(node: PdfLayoutNode): PdfNodeFrame {
  return asRecord(node[1].frame) as unknown as PdfNodeFrame;
}

export function getNodeId(node: PdfLayoutNode): string {
  return getFrame(node).id;
}

export function updateNodeFrame(node: PdfLayoutNode, frame: PdfNodeFrame): PdfLayoutNode {
  return [node[0], { ...node[1], frame }];
}

export function findNode(document: PdfLayoutDocument, nodeId: string): PdfLayoutNode | undefined {
  for (const page of pagesToArray(document)) {
    const found = findNodeInList(page.nodes, nodeId);
    if (found) return found;
  }
  return undefined;
}

export function updateNode(
  document: PdfLayoutDocument,
  nodeId: string,
  updater: (node: PdfLayoutNode) => PdfLayoutNode
): PdfLayoutDocument {
  return updatePages(document, (pages) =>
    pages.map((page) => ({ ...page, nodes: updateNodeList(page.nodes, nodeId, updater) }))
  );
}

export function deleteNode(document: PdfLayoutDocument, nodeId: string): PdfLayoutDocument {
  return updatePages(document, (pages) =>
    pages.map((page) => ({ ...page, nodes: deleteNodeFromList(page.nodes, nodeId) }))
  );
}

export function duplicateNode(document: PdfLayoutDocument, pageId: string, nodeId: string): [PdfLayoutDocument, string] {
  const source = findNode(document, nodeId);
  if (!source) return [document, nodeId];
  const duplicate = cloneNode(source);
  const nextId = uniqueId(document, `${getNodeId(source)}-copy`);
  duplicate[1].frame = {
    ...getFrame(duplicate),
    id: nextId,
    rect: { ...getFrame(duplicate).rect, x: getFrame(duplicate).rect.x + 16, y: getFrame(duplicate).rect.y + 16 }
  };
  return [
    updatePages(document, (pages) =>
      pages.map((page) => (page.id === pageId ? { ...page, nodes: [...page.nodes, duplicate] } : page))
    ),
    nextId
  ];
}

export function addNode(document: PdfLayoutDocument, pageId: string, kind: NodeKind): [PdfLayoutDocument, string] {
  const id = uniqueId(document, kind.replace('PdfLayout', '').toLowerCase());
  const node = createNode(kind, id);
  return [
    updatePages(document, (pages) =>
      pages.map((page) => (page.id === pageId ? { ...page, nodes: [...page.nodes, node] } : page))
    ),
    id
  ];
}

export function addPage(document: PdfLayoutDocument): [PdfLayoutDocument, string] {
  const pages = pagesToArray(document);
  const id = uniquePageId(document, `page-${pages.length + 1}`);
  return [{ ...document, pages: pagesFromArray([...pages, createPage(id)]) }, id];
}

export function duplicatePage(document: PdfLayoutDocument, pageId: string): [PdfLayoutDocument, string] {
  const pages = pagesToArray(document);
  const page = pages.find((item) => item.id === pageId) ?? pages[0];
  const id = uniquePageId(document, `${page.id}-copy`);
  const existing = new Set(collectNodeIds(document));
  const copy = clone(page) as PdfLayoutPage;
  copy.id = id;
  copy.nodes = reIdNodes(copy.nodes, existing);
  return [{ ...document, pages: pagesFromArray([...pages, copy]) }, id];
}

export function deletePage(document: PdfLayoutDocument, pageId: string): [PdfLayoutDocument, string] {
  const pages = pagesToArray(document);
  const nextPages = pages.length > 1 ? pages.filter((page) => page.id !== pageId) : [createPage('page-1')];
  return [{ ...document, pages: pagesFromArray(nextPages) }, nextPages[0].id];
}

export function validateDocument(document: PdfLayoutDocument): string | undefined {
  if (!document.id || !document.title || !document.pages?.first) return 'Document requires id, title, and pages.first.';
  const nodeIds = collectNodeIds(document);
  const duplicate = nodeIds.find((id, index) => nodeIds.indexOf(id) !== index);
  if (duplicate) return `Duplicate node id: ${duplicate}`;
  return undefined;
}

export function collectNodeIds(document: PdfLayoutDocument): string[] {
  return pagesToArray(document).flatMap((page) => collectNodeIdsFromList(page.nodes));
}

export function createPage(id: string): PdfLayoutPage {
  return { id, size: { width: 595, height: 842 }, nodes: [] };
}

export function createNode(kind: NodeKind, id: string): PdfLayoutNode {
  switch (kind) {
    case 'PdfLayoutImage':
      return [kind, { frame: frame(id, 64, 64, 120, 72), source: ['PdfBoundImage', 'logo_url'], alt: ['PdfFixedText', 'Image'], fit: 'PdfImageFitContain' }];
    case 'PdfLayoutStaticTable':
      return [kind, { frame: frame(id, 64, 64, 280, 96), columns: [{ key: 'col', header: 'Column', width: 120, align: 'PdfTextAlignLeft' }], rows: [[['PdfFixedText', 'Value']]] }];
    case 'PdfLayoutDataTable':
      return [kind, { frame: frame(id, 64, 64, 320, 120), collection_key: 'items', columns: [{ key: 'name', header: 'Item', field_key: 'name', width: 220, align: 'PdfTextAlignLeft' }], empty_text: 'No rows' }];
    case 'PdfLayoutShape':
      return [kind, { frame: frame(id, 64, 64, 180, 1), kind: 'PdfShapeLine', style: { fill: undefined, stroke: color(31, 38, 41), stroke_width: 1 } }];
    case 'PdfLayoutGroup':
      return [kind, { frame: frame(id, 64, 64, 220, 120), children: [] }];
    case 'PdfLayoutText':
    default:
      return [kind, { frame: frame(id, 64, 64, 160, 28), source: ['PdfFixedText', 'Text'], style: { font_family: 'sans-serif', font_size: 14, color: color(31, 38, 41), align: 'PdfTextAlignLeft', bold: false, italic: false } }];
  }
}

function frame(id: string, x: number, y: number, width: number, height: number): PdfNodeFrame {
  return { id, rect: { x, y, width, height }, visible_when: undefined, locked: false };
}

function color(red: number, green: number, blue: number, alpha = 255): PdfColor {
  return { red, green, blue, alpha };
}

function boolCondition(fieldKey: string, expected: boolean): PdfConditionGroup {
  return {
    operator: 'PdfConditionAll',
    conditions: [['PdfBoolCondition', { field_key: fieldKey, operator: 'PdfBoolEquals', expected }]]
  };
}

function findNodeInList(nodes: PdfLayoutNode[], nodeId: string): PdfLayoutNode | undefined {
  for (const node of nodes) {
    if (getNodeId(node) === nodeId) return node;
    if (node[0] === 'PdfLayoutGroup') {
      const found = findNodeInList((node[1].children as PdfLayoutNode[]) ?? [], nodeId);
      if (found) return found;
    }
  }
  return undefined;
}

function updateNodeList(
  nodes: PdfLayoutNode[],
  nodeId: string,
  updater: (node: PdfLayoutNode) => PdfLayoutNode
): PdfLayoutNode[] {
  return nodes.map((node) => {
    if (getNodeId(node) === nodeId) return updater(node);
    if (node[0] === 'PdfLayoutGroup') {
      return [node[0], { ...node[1], children: updateNodeList((node[1].children as PdfLayoutNode[]) ?? [], nodeId, updater) }];
    }
    return node;
  });
}

function deleteNodeFromList(nodes: PdfLayoutNode[], nodeId: string): PdfLayoutNode[] {
  return nodes
    .filter((node) => getNodeId(node) !== nodeId)
    .map((node) =>
      node[0] === 'PdfLayoutGroup'
        ? [node[0], { ...node[1], children: deleteNodeFromList((node[1].children as PdfLayoutNode[]) ?? [], nodeId) }]
        : node
    );
}

function collectNodeIdsFromList(nodes: PdfLayoutNode[]): string[] {
  return nodes.flatMap((node) => [
    getNodeId(node),
    ...(node[0] === 'PdfLayoutGroup' ? collectNodeIdsFromList((node[1].children as PdfLayoutNode[]) ?? []) : [])
  ]);
}

function reIdNodes(nodes: PdfLayoutNode[], existing: Set<string>): PdfLayoutNode[] {
  return nodes.map((node) => {
    const copyNode = cloneNode(node);
    const nextId = uniqueIdFromSet(existing, getNodeId(copyNode));
    existing.add(nextId);
    copyNode[1].frame = { ...getFrame(copyNode), id: nextId };
    if (copyNode[0] === 'PdfLayoutGroup') {
      copyNode[1].children = reIdNodes((copyNode[1].children as PdfLayoutNode[]) ?? [], existing);
    }
    return copyNode;
  });
}

function cloneNode(node: PdfLayoutNode): PdfLayoutNode {
  return clone(node) as PdfLayoutNode;
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function uniqueId(document: PdfLayoutDocument, base: string): string {
  return uniqueIdFromSet(new Set(collectNodeIds(document)), base);
}

function uniquePageId(document: PdfLayoutDocument, base: string): string {
  return uniqueIdFromSet(new Set(pagesToArray(document).map((page) => page.id)), base);
}

function uniqueIdFromSet(existing: Set<string>, base: string): string {
  const clean = base.replace(/[^a-z0-9_-]+/gi, '-').replace(/^-+|-+$/g, '') || 'node';
  let candidate = clean;
  let index = 2;
  while (existing.has(candidate)) {
    candidate = `${clean}-${index}`;
    index += 1;
  }
  return candidate;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}
