import { describe, expect, it } from 'vitest';
import {
  addNode,
  addPage,
  collectNodeIds,
  createSampleDocument,
  deleteNode,
  deletePage,
  duplicateNode,
  duplicatePage,
  findNode,
  getFrame,
  pagesToArray,
  updateNode,
  updateNodeFrame,
  validateDocument
} from './sample.js';

describe('layout document utilities', () => {
  it('adds and deletes pages while preserving a first page', () => {
    const [withPage, pageId] = addPage(createSampleDocument());
    expect(pagesToArray(withPage).map((page) => page.id)).toContain(pageId);

    const [withoutPage, selectedPageId] = deletePage(withPage, 'page-1');
    expect(pagesToArray(withoutPage)).toHaveLength(1);
    expect(selectedPageId).toBe(pageId);
    expect(withoutPage.pages.first.id).toBe(pageId);
  });

  it('duplicates pages with unique nested node ids', () => {
    const [document, pageId] = duplicatePage(createSampleDocument(), 'page-1');
    expect(pageId).toBe('page-1-copy');
    expect(validateDocument(document)).toBeUndefined();
    expect(new Set(collectNodeIds(document)).size).toBe(collectNodeIds(document).length);
  });

  it('adds, updates, duplicates, and deletes nodes by frame id', () => {
    const [withText, nodeId] = addNode(createSampleDocument(), 'page-1', 'PdfLayoutText');
    expect(findNode(withText, nodeId)).toBeTruthy();

    const moved = updateNode(withText, nodeId, (node) =>
      updateNodeFrame(node, { ...getFrame(node), rect: { x: 10, y: 20, width: 30, height: 40 } })
    );
    expect(getFrame(findNode(moved, nodeId)!).rect).toEqual({ x: 10, y: 20, width: 30, height: 40 });

    const [duplicated, copyId] = duplicateNode(moved, 'page-1', nodeId);
    expect(copyId).toBe(`${nodeId}-copy`);
    expect(validateDocument(duplicated)).toBeUndefined();

    const deleted = deleteNode(duplicated, nodeId);
    expect(findNode(deleted, nodeId)).toBeUndefined();
    expect(findNode(deleted, copyId)).toBeTruthy();
  });

  it('reports duplicate frame ids', () => {
    const [document, nodeId] = addNode(createSampleDocument(), 'page-1', 'PdfLayoutText');
    const duplicate = updateNode(document, nodeId, (node) => updateNodeFrame(node, { ...getFrame(node), id: 'logo' }));
    expect(validateDocument(duplicate)).toContain('Duplicate node id: logo');
  });
});
