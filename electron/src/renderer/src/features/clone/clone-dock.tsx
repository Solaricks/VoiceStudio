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
} from '@/features/longform/longform-dock';

export const CLONE_DOCK_QUERY = LONGFORM_DOCK_QUERY;

const PANELS = ['script', 'sample', 'output'] as const;

/**
 * Editing keeps the voice sample and the output beside the script; Script
 * first puts the output under the script so the words have the full height
 * of the side column for the sample.
 */
export const CLONE_LAYOUTS = ['edit', 'script'] as const;
export type CloneLayoutChoice = (typeof CLONE_LAYOUTS)[number];

const SIDE_WIDTH = 380;
const OUTPUT_HEIGHT = 220;

export function cloneLayout(choice: CloneLayoutChoice, fit: DockFit = NOMINAL_FIT): DockNode {
  const side = share(clamp(SIDE_WIDTH / fit.width, 0.2, 0.38));
  if (choice === 'script') {
    const under = share(clamp(OUTPUT_HEIGHT / fit.height, 0.16, 0.34));
    return split(
      'row',
      [split('column', [panel('script'), panel('output')], [1 - under, under]), panel('sample')],
      [1 - side, side],
    );
  }
  return split(
    'row',
    [panel('script'), split('column', [panel('sample'), panel('output')], [0.56, 0.44])],
    [1 - side, side],
  );
}

const clone = createLongformDock({
  storageKey: 'voicestudio.clone-dock.v1',
  panels: PANELS,
  choices: CLONE_LAYOUTS,
  build: cloneLayout,
  tones: {
    script: 'bg-foreground/22',
    sample: 'bg-warning/40',
    output: 'bg-primary/65',
  },
});
export const cloneDock = clone.dock;
export const CloneLayoutMenu = clone.LayoutMenu;

/** The cloning workspace: the script, the voice's sample and what was generated. */
export function CloneDock({
  script,
  sample,
  output,
}: {
  script: ReactNode;
  sample: ReactNode;
  output: ReactNode;
}) {
  const { t } = useTranslation();
  const spec = (id: string, title: string, min: number, content: ReactNode) => ({
    id,
    title,
    min,
    content,
    visible: true,
  });
  return (
    <clone.Frame
      slot="clone-dock"
      panels={[
        spec('script', t('clone.script'), 380, script),
        spec('sample', t('cloneFlow.voice_sample'), 280, sample),
        spec('output', t('clone.output_title'), 150, output),
      ]}
    />
  );
}
