import { expect, it } from 'vitest';
import { isLayoutFor } from '@/components/dock/dock-tree';
import { STORY_LAYOUTS, storyLayout } from './story-dock';

const PANELS = ['setup', 'cast', 'script', 'inspector', 'timeline'];

it.each(STORY_LAYOUTS)('the %s layout places every panel exactly once', (choice) => {
  expect(isLayoutFor(storyLayout(choice), PANELS)).toBe(true);
});

it('keeps the side panels usable and the timeline no taller than its tracks need', () => {
  const tall = storyLayout('edit', { width: 1128, height: 1340, tracks: 3, player: false });
  if (tall.kind !== 'split' || tall.children[0].kind !== 'split')
    throw new Error('expected splits');
  const [left, , right] = tall.children[0].sizes;
  expect(left * 1128).toBeGreaterThanOrEqual(300);
  expect(right * 1128).toBeGreaterThanOrEqual(270);
  expect(tall.sizes[1] * 1340).toBeLessThan(260);
  const busy = storyLayout('edit', { width: 1128, height: 1340, tracks: 8, player: true });
  if (busy.kind !== 'split') throw new Error('expected a split');
  expect(busy.sizes[1]).toBeGreaterThan(tall.sizes[1]);
  expect(isLayoutFor(busy, PANELS)).toBe(true);
});

it('gives the timeline the full width when editing and half the height when it leads', () => {
  const edit = storyLayout('edit');
  const lead = storyLayout('timeline');
  if (edit.kind !== 'split' || lead.kind !== 'split') throw new Error('expected splits');
  expect(edit.dir).toBe('column');
  expect(edit.children.at(-1)).toMatchObject({ kind: 'panel', id: 'timeline' });
  expect(lead.sizes.at(-1)).toBeGreaterThan(edit.sizes.at(-1)!);
});
