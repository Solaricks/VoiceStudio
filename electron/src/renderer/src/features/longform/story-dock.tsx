import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { panel, split, type DockNode } from '@/components/dock/dock-tree';
import {
  clamp,
  createLongformDock,
  LONGFORM_DOCK_QUERY,
  NOMINAL_FIT,
  share,
  type DockFit,
} from './longform-dock';

export const STORY_DOCK_QUERY = LONGFORM_DOCK_QUERY;

const PANELS = ['setup', 'cast', 'script', 'inspector', 'timeline'] as const;

/**
 * Editing is the editor's layout: settings and cast down the left, the script
 * in the middle, the inspector on the right, and the timeline across the full
 * width underneath. Script first gives the words the room; Timeline first gives
 * it to the lanes.
 */
export const STORY_LAYOUTS = ['edit', 'script', 'timeline'] as const;
export type StoryLayoutChoice = (typeof STORY_LAYOUTS)[number];

const SIDE_WIDTH = 320;
const INSPECTOR_WIDTH = 288;
const SETUP_HEIGHT = 460;

/**
 * The side panels keep a width their controls fit in, and the timeline is as
 * tall as its tracks need, so a tall or narrow window neither squeezes the
 * settings nor leaves the timeline mostly empty. The script takes the rest.
 */
export function storyLayout(choice: StoryLayoutChoice, fit: DockFit = NOMINAL_FIT): DockNode {
  const left = share(clamp(SIDE_WIDTH / fit.width, 0.16, 0.3));
  const right = share(clamp(INSPECTOR_WIDTH / fit.width, 0.14, 0.26));
  // Header, ruler and a row per speaker, plus the play bar once there is a render.
  const lanes = 40 + 20 + clamp(fit.tracks, 2, 8) * 40 + 20 + (fit.player ? 56 : 0);
  const columns = [left, share(1 - left - right), right];
  // Setup is as tall as its settings and Generate; the cast list takes what is left.
  const side = (height: number) => {
    const setup = share(clamp(SETUP_HEIGHT / height, 0.4, 0.64));
    return split('column', [panel('setup'), panel('cast')], [setup, 1 - setup]);
  };
  if (choice === 'script') {
    const under = share(clamp(lanes / fit.height, 0.14, 0.32));
    return split(
      'row',
      [
        side(fit.height),
        split('column', [panel('script'), panel('timeline')], [1 - under, under]),
        panel('inspector'),
      ],
      columns,
    );
  }
  const under = choice === 'timeline' ? 0.5 : share(clamp(lanes / fit.height, 0.16, 0.4));
  return split(
    'column',
    [
      split('row', [side(fit.height * (1 - under)), panel('script'), panel('inspector')], columns),
      panel('timeline'),
    ],
    [1 - under, under],
  );
}

const stories = createLongformDock({
  storageKey: 'voicestudio.story-dock.v1',
  panels: PANELS,
  choices: STORY_LAYOUTS,
  build: storyLayout,
  // The script reads as text and the timeline stands out.
  tones: {
    setup: 'bg-muted-foreground/30',
    cast: 'bg-muted-foreground/18',
    script: 'bg-foreground/22',
    inspector: 'bg-warning/40',
    timeline: 'bg-primary/65',
  },
});
export const storyDock = stories.dock;
export const StoryLayoutMenu = stories.LayoutMenu;

type Slot = { content: ReactNode };

/** The Stories workspace: Setup, Cast, Script, Inspector and Timeline. */
export function StoryDock({
  setup,
  cast,
  script,
  inspector,
  timeline,
  tracks,
  player,
}: {
  /** Speakers with a timeline row, and whether a render's play bar is shown. */
  tracks: number;
  player: boolean;
  setup: Slot;
  cast: Slot;
  script: Slot;
  inspector: Slot;
  timeline: Slot;
}) {
  const { t } = useTranslation();
  const spec = (id: string, title: string, min: number, slot: Slot) => ({
    id,
    title,
    min,
    content: slot.content,
    visible: true,
  });
  return (
    <stories.Frame
      slot="story-dock"
      tracks={tracks}
      player={player}
      panels={[
        spec('setup', t('dub.project_setup'), 264, setup),
        spec('cast', t('stories.cast'), 132, cast),
        spec('script', t('clone.script'), 360, script),
        spec('inspector', t('stories.inspector'), 232, inspector),
        spec('timeline', t('stories.timeline'), 120, timeline),
      ]}
    />
  );
}
