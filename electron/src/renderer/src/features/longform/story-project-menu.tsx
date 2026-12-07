import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDownIcon, FolderOpenIcon } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/popover';
import { buttonVariants } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { ProjectSettings } from './project-settings';
import type { Draft, Mode } from './longform-session';

/**
 * The open story as one title-bar control: its name drops down saving it,
 * starting a new one and every saved project to switch to, so the workspace
 * below keeps its full height for the script and the timeline.
 */
export function StoryProjectMenu({
  mode,
  draft,
  disabled,
  onChange,
  onReplace,
  onBusy,
}: {
  mode: Mode;
  draft: Draft;
  disabled: boolean;
  onChange: (value: Partial<Draft>) => void;
  onReplace: (value: Draft) => void;
  onBusy: (busy: boolean) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const name = draft.title.trim();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        data-slot="button"
        aria-label={t('projectActions.switch')}
        title={name || t('projectActions.switch')}
        className={cn(
          buttonVariants({ size: 'sm', variant: 'ghost' }),
          'min-w-0 shrink gap-1.5 ps-2.5 pe-2 ring-1 ring-(--toolbar-control-hover) ring-inset data-popup-open:bg-(--toolbar-control-hover)',
        )}
      >
        <FolderOpenIcon className="text-muted-foreground" />
        <span
          dir="auto"
          className={cn(
            'max-w-[min(16rem,22vw)] min-w-0 truncate',
            name ? 'font-medium' : 'text-muted-foreground',
          )}
        >
          {name || t('projects.title')}
        </span>
        <ChevronDownIcon className="text-muted-foreground transition-transform in-data-popup-open:rotate-180" />
      </PopoverTrigger>
      <PopoverContent
        side="bottom"
        align="start"
        aria-label={t('projects.title')}
        data-slot="story-project-menu"
        className="studio-scrollbar max-h-[min(34rem,var(--available-height))] w-[min(24rem,calc(100vw-2rem))] overflow-y-auto p-3.5 text-[13px]"
      >
        <ProjectSettings
          bare
          mode={mode}
          draft={draft}
          disabled={disabled}
          onChange={onChange}
          onReplace={(next) => {
            onReplace(next);
            setOpen(false);
          }}
          onBusy={onBusy}
        />
      </PopoverContent>
    </Popover>
  );
}
