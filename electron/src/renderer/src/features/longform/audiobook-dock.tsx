import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { panel, split, type DockNode } from '@/components/dock/dock-tree';
import { clamp, createLongformDock, NOMINAL_FIT, share, type DockFit } from './longform-dock';

const PANELS = ['setup', 'chapters', 'script', 'result'] as const;

/**
 * Editing puts the settings, the chapter list and the manuscript side by side;
 * Script first tucks the chapters under the settings so the manuscript has the
 * width. The last render plays across the bottom once there is one.
 */
export const AUDIOBOOK_LAYOUTS = ['edit', 'script'] as const;
export type AudiobookLayoutChoice = (typeof AUDIOBOOK_LAYOUTS)[number];

const SIDE_WIDTH = 328;
const CHAPTERS_WIDTH = 232;
const RESULT_HEIGHT = 190;

export function audiobookLayout(
  choice: AudiobookLayoutChoice,
  fit: DockFit = NOMINAL_FIT,
): DockNode {
  const left = share(clamp(SIDE_WIDTH / fit.width, 0.16, 0.32));
  const under = share(clamp(RESULT_HEIGHT / fit.height, 0.12, 0.3));
  const top =
    choice === 'script'
      ? split(
          'row',
          [split('column', [panel('setup'), panel('chapters')], [0.62, 0.38]), panel('script')],
          [left, 1 - left],
        )
      : (() => {
          const chapters = share(clamp(CHAPTERS_WIDTH / fit.width, 0.12, 0.22));
          return split(
            'row',
            [panel('setup'), panel('chapters'), panel('script')],
            [left, chapters, share(1 - left - chapters)],
          );
        })();
  return split('column', [top, panel('result')], [1 - under, under]);
}

const audiobook = createLongformDock({
  storageKey: 'voicestudio.audiobook-dock.v1',
  panels: PANELS,
  choices: AUDIOBOOK_LAYOUTS,
  build: audiobookLayout,
  tones: {
    setup: 'bg-muted-foreground/30',
    chapters: 'bg-warning/40',
    script: 'bg-foreground/22',
    result: 'bg-primary/65',
  },
});
export const audiobookDock = audiobook.dock;
export const AudiobookLayoutMenu = audiobook.LayoutMenu;

/** The Audiobook workspace: Setup, Chapters, the manuscript and, once rendered, the result. */
export function AudiobookDock({
  setup,
  chapters,
  script,
  result,
}: {
  setup: ReactNode;
  chapters: ReactNode;
  script: ReactNode;
  /** The last render's player; the panel is hidden until there is one. */
  result: ReactNode | null;
}) {
  const { t } = useTranslation();
  const spec = (id: string, title: string, min: number, content: ReactNode, visible = true) => ({
    id,
    title,
    min,
    content,
    visible,
  });
  return (
    <audiobook.Frame
      slot="audiobook-dock"
      panels={[
        spec('setup', t('dub.project_setup'), 264, setup),
        spec('chapters', t('audiobook.outline'), 160, chapters),
        spec('script', t('clone.script'), 360, script),
        spec('result', t('audiobook.output'), 132, result, result !== null),
      ]}
    />
  );
}
