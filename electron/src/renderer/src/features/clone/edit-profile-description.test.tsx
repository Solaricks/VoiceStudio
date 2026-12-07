import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { Profile } from '@/lib/api/types';

const mock = vi.hoisted(() => ({ json: vi.fn() }));
vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key, i18n: { language: 'en' } }),
}));
vi.mock('@/lib/api/client', () => ({
  apiJson: mock.json,
  describeError: (error: Error) => error.message,
  profileAudioUrl: (id: string, audioUrl?: string | null) => audioUrl ?? `/profiles/${id}/audio`,
}));
vi.mock('@/hooks/use-profiles', () => ({
  useDeleteProfile: () => ({ isPending: false, mutateAsync: vi.fn() }),
  useReplaceProfileAudio: () => ({ mutateAsync: vi.fn() }),
}));
vi.mock('@/hooks/use-tts-readiness', () => ({ useTtsReadiness: () => null }));
vi.mock('@/components/waveform-player', () => ({ WaveformPlayer: () => null }));
vi.mock('./reference-input', () => ({
  ReferenceSourcePicker: () => null,
  ReferenceUsageNote: () => null,
}));
vi.mock('./profile-consent', () => ({ ProfileConsent: () => null }));
vi.mock('./profile-preview', () => ({ ProfilePreview: () => null }));
vi.mock('./profile-usage', () => ({ ProfileUsagePanel: () => null }));
vi.mock('./language-picker', () => ({ LanguagePicker: () => null }));
vi.mock('./persona-export', () => ({ PersonaExport: () => null }));
vi.mock('./profile-image-editor', () => ({ ProfileImageEditor: () => null }));
import { EditProfile } from './edit-profile';

const base = {
  id: 'v1',
  name: 'Scarlet',
  kind: 'clone',
  ref_audio_path: 'v1.wav',
  audio_url: '/profiles/v1/audio?v=1',
  ref_text: 'words',
  instruct: '',
  description: 'A warm narrator.',
  language: 'Auto',
  created_at: 1,
  is_locked: 0,
} as unknown as Profile;

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it('shows the stored description and saves an edit through PUT /profiles/{id}', async () => {
  mock.json.mockResolvedValue({ ...base, description: 'Deep and calm.' });
  const onDone = vi.fn();
  render(
    <QueryClientProvider client={new QueryClient()}>
      <EditProfile profile={base} onDone={onDone} />
    </QueryClientProvider>,
  );
  const field = screen.getByLabelText('clone.description');
  expect(field).toHaveValue('A warm narrator.');
  fireEvent.change(field, { target: { value: 'Deep and calm.' } });
  fireEvent.submit(screen.getByRole('button', { name: 'clone.save' }).closest('form')!);
  await waitFor(() => expect(onDone).toHaveBeenCalledOnce());
  const [url, init] = mock.json.mock.calls[0];
  expect(url).toBe('/profiles/v1');
  expect(init.method).toBe('PUT');
  expect(JSON.parse(init.body).description).toBe('Deep and calm.');
});
