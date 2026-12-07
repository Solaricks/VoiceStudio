import { useEffect, useRef } from 'react';
import { Menu } from '@base-ui/react/menu';
import { Store } from '@tanstack/store';
import { useStore } from '@tanstack/react-store';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon, LayoutDashboardIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import { DockLayout, type DockPanelSpec } from '@/components/dock/dock-layout';
import { createDockStore } from '@/components/dock/dock-store';
import type { DockNode } from '@/components/dock/dock-tree';
import { cn } from '@/lib/utils';

/** Wide enough for panels side by side; narrower windows keep the stacked editor. */
export const LONGFORM_DOCK_QUERY = '(min-width: 64rem)';

/** What a default arrangement is fitted to: the workspace's size and what its bottom panel holds. */
export type DockFit = { width: number; height: number; tracks: number; player: boolean };
export const NOMINAL_FIT: DockFit = { width: 1400, height: 860, tracks: 3, player: false };
export const clamp = (value: number, low: number, high: number) =>
  Math.min(high, Math.max(low, value));
/** A panel's share of its split, to two places so a one-pixel resize does not rebuild the layout. */
export const share = (value: number) => Math.round(value * 100) / 100;

function LayoutThumb({ node, tones }: { node: DockNode; tones: Record<string, string> }) {
  if (node.kind === 'panel')
    return <span className={cn('min-h-0 min-w-0 flex-1 rounded-[2px]', tones[node.id])} />;
  return (
    <span
      className={cn('flex min-h-0 min-w-0 flex-1 gap-[2px]', node.dir === 'column' && 'flex-col')}
    >
      {node.children.map((child, index) => (
        <span
          key={child.id}
          className="flex min-h-0 min-w-0"
          style={{ flex: `${node.sizes[index]} 1 0` }}
        >
          <LayoutThumb node={child} tones={tones} />
        </span>
      ))}
    </span>
  );
}

/**
 * One editor's docked workspace: its saved arrangement, the Layout choices
 * that replace it, and a default fitted to the window so side panels keep a
 * usable width and the bottom panel is only as tall as its content.
 */
export function createLongformDock<Choice extends string>({
  storageKey,
  panels,
  choices,
  build,
  tones,
}: {
  storageKey: string;
  panels: readonly string[];
  choices: readonly Choice[];
  build: (choice: Choice, fit: DockFit) => DockNode;
  /** Each panel's colour in the Layout thumbnails. */
  tones: Record<string, string>;
}) {
  const choiceKey = `${storageKey}.preset`;
  const readChoice = (): Choice => {
    try {
      const stored = localStorage.getItem(choiceKey) as Choice | null;
      return stored && choices.includes(stored) ? stored : choices[0];
    } catch {
      return choices[0];
    }
  };
  const choice = new Store<Choice>(readChoice());
  let fitted = NOMINAL_FIT;
  const dock = createDockStore(storageKey, panels, () => build(choice.state, fitted));

  /** A Layout menu choice replaces any arrangement the user made, and is remembered. */
  const choose = (next: Choice) => {
    choice.setState(() => next);
    try {
      localStorage.setItem(choiceKey, next);
    } catch {
      // The choice still applies until the page closes.
    }
    dock.reset();
  };

  /** Refit the default arrangement; one the user dragged into place is left alone. */
  const fit = (next: DockFit) => {
    const before = JSON.stringify(build(choice.state, fitted));
    fitted = next;
    if (JSON.stringify(build(choice.state, next)) !== before) dock.refresh();
  };

  /** The arrangements behind one title-bar button, each drawn as a thumbnail. */
  function LayoutMenu() {
    const { t } = useTranslation();
    const current = useStore(choice);
    const { custom } = useStore(dock.store);
    const label = t('dock.layout');
    return (
      <Menu.Root>
        <Menu.Trigger
          data-slot="button"
          aria-label={label}
          title={label}
          className={cn(
            buttonVariants({ size: 'sm', variant: 'ghost' }),
            'shrink-0 gap-1 px-2 data-popup-open:bg-(--toolbar-control-hover)',
          )}
        >
          <LayoutDashboardIcon />
          <ChevronDownIcon className="text-muted-foreground transition-transform in-data-popup-open:rotate-180" />
        </Menu.Trigger>
        <Menu.Portal>
          <Menu.Positioner side="bottom" align="end" sideOffset={6} className="z-50">
            <Menu.Popup
              data-slot="longform-layout-menu"
              className="cn-menu-target cn-menu-translucent rounded-xl p-1.5 surface-glass text-popover-foreground shadow-lg ring-1 ring-border outline-none"
            >
              <Menu.RadioGroup
                aria-label={label}
                // An arrangement made by dragging matches none of the choices.
                value={custom ? '' : current}
                onValueChange={(value) => choose(value as Choice)}
                className="flex gap-1.5"
              >
                {choices.map((item) => (
                  <Menu.RadioItem
                    key={item}
                    value={item}
                    closeOnClick
                    className="flex w-28 cursor-default flex-col gap-1.5 rounded-lg p-1.5 outline-none ring-1 ring-border/60 transition-colors data-checked:bg-primary/12 data-checked:ring-primary/60 data-highlighted:bg-accent"
                  >
                    <span
                      aria-hidden="true"
                      className="flex h-14 rounded-md bg-background/70 p-[3px] ring-1 ring-border/50"
                    >
                      <LayoutThumb node={build(item, NOMINAL_FIT)} tones={tones} />
                    </span>
                    <span className="px-0.5 text-[11px] font-medium leading-tight">
                      {t(`dock.layout_${item}`)}
                    </span>
                  </Menu.RadioItem>
                ))}
              </Menu.RadioGroup>
            </Menu.Popup>
          </Menu.Positioner>
        </Menu.Portal>
      </Menu.Root>
    );
  }

  /**
   * The workspace as panels the user arranges: drag one by its header to any
   * side of another panel or of the window, and drag the bands between them
   * to resize.
   */
  function Frame({
    slot,
    panels: specs,
    tracks = 0,
    player = false,
  }: {
    slot: string;
    panels: DockPanelSpec[];
    /** Rows in the bottom panel, and whether a render's play bar is shown there. */
    tracks?: number;
    player?: boolean;
  }) {
    const { layout } = useStore(dock.store);
    const frame = useRef<HTMLDivElement>(null);
    useEffect(() => {
      const node = frame.current;
      if (!node) return;
      const measure = () => {
        const { width, height } = node.getBoundingClientRect();
        if (width > 0 && height > 0) fit({ width, height, tracks, player });
      };
      measure();
      if (typeof ResizeObserver === 'undefined') return;
      const observer = new ResizeObserver(measure);
      observer.observe(node);
      return () => observer.disconnect();
    }, [tracks, player]);
    return (
      <div ref={frame} data-slot={slot} className="flex min-h-0 min-w-0 flex-1">
        <DockLayout layout={layout} onLayout={dock.update} panels={specs} />
      </div>
    );
  }

  return { dock, choice, choose, fit, LayoutMenu, Frame };
}
