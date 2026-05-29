export type ResolveMode = 'editor_preview' | 'pdf_render';

export interface PdfRect {
  x: number;
  y: number;
  width: number;
  height: number;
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

export const defaultBindings: BindingState = {
  invoiceNumber: 'INV-100',
  quantity: '',
  showLogo: false
};

export const pdfLayoutDocument = {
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
              color: { red: 31, green: 38, blue: 41, alpha: 255 },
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
              visible_when: {
                operator: 'PdfConditionAll',
                conditions: [
                  [
                    'PdfBoolCondition',
                    {
                      field_key: 'show_logo',
                      operator: 'PdfBoolEquals',
                      expected: true
                    }
                  ]
                ]
              },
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
              {
                key: 'name',
                header: 'Item',
                field_key: 'name',
                width: 300,
                align: 'PdfTextAlignLeft'
              },
              {
                key: 'qty',
                header: 'Qty',
                field_key: 'quantity',
                width: 80,
                align: 'PdfTextAlignRight'
              }
            ],
            empty_text: 'No line items'
          }
        ],
        [
          'PdfLayoutShape',
          {
            frame: frame('divider', 40, 312, 500, 1),
            kind: 'PdfShapeLine',
            style: {
              fill: undefined,
              stroke: { red: 210, green: 214, blue: 218, alpha: 255 },
              stroke_width: 1
            }
          }
        ]
      ]
    },
    rest: []
  }
};

export function createPdfLayoutData(bindings: BindingState) {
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
              ...(bindings.quantity.trim()
                ? [{ key: 'quantity', value: bindings.quantity.trim() }]
                : [])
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

export function createResolveRequest(bindings: BindingState, mode: ResolveMode) {
  return {
    document: pdfLayoutDocument,
    data: createPdfLayoutData(bindings),
    mode
  };
}

function frame(id: string, x: number, y: number, width: number, height: number) {
  return {
    id,
    rect: { x, y, width, height },
    visible_when: undefined,
    locked: false
  };
}
