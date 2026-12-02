import { Button, field, Heading, Select, Switch } from '@evidra/ui';
import type { CaptureSettings } from '../settings';

const LANGUAGES: Record<CaptureSettings['language'], string> = {
  auto: 'Auto detect',
  vi: 'Tiếng Việt',
  en: 'English',
};

export function SettingsStage({
  settings,
  onChange,
  onDone,
}: {
  settings: CaptureSettings;
  onChange: (patch: Partial<CaptureSettings>) => void;
  onDone: () => void;
}) {
  const toggles: [label: string, key: 'mic' | 'tabAudio'][] = [
    ['Microphone', 'mic'],
    ['Tab audio', 'tabAudio'],
  ];
  return (
    <>
      <Heading>Capture settings</Heading>
      <p className="mb-5 mt-2 text-sm text-secondary">Synced across your browsers.</p>
      {toggles.map(([label, key]) => (
        <div key={key} className="flex items-center justify-between border-b border-line py-3">
          <span className="text-sm">{label}</span>
          <Switch
            checked={settings[key]}
            aria-label={label}
            onChange={(on) => onChange({ [key]: on })}
          />
        </div>
      ))}
      <label className="mt-4 block text-sm">
        Transcript language
        <Select
          value={settings.language}
          onChange={(e) => onChange({ language: e.target.value as CaptureSettings['language'] })}
          className={`${field} mt-2 w-full`}
        >
          {(Object.keys(LANGUAGES) as CaptureSettings['language'][]).map((l) => (
            <option key={l} value={l}>
              {LANGUAGES[l]}
            </option>
          ))}
        </Select>
      </label>
      <Button variant="primary" className="mt-5 w-full" onClick={onDone}>
        Done
      </Button>
    </>
  );
}
