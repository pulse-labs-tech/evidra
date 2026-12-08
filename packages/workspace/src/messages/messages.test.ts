// Every message set says the same things in every language: the same keys, the
// same kind of value (text or a function of the same shape), nothing empty, and
// nothing left in English by accident. The type checker already enforces the
// shape; this guards the content. Each check collects what is wrong, so a failure
// names the messages (by path) rather than just the bundle.

import { LOCALES, type Locale } from '@evidra/core';
import type { MessageTree } from '@evidra/i18n';
import { describe, expect, it } from 'vitest';
import { askMessages } from './ask';
import { automationMessages } from './automations';
import { captureMessages } from './capture';
import { commonMessages } from './common';
import { dialogMessages } from './dialogs';
import { homeMessages } from './home';
import { meetingMessages } from './meeting';
import { meetingsMessages } from './meetings';
import { sampleMessages } from './sample';
import { settingsMessages } from './settings';
import { shellMessages } from './shell';

const BUNDLES: Record<string, Record<Locale, MessageTree>> = {
  ask: askMessages,
  automations: automationMessages,
  capture: captureMessages,
  common: commonMessages,
  dialogs: dialogMessages,
  home: homeMessages,
  meeting: meetingMessages,
  meetings: meetingsMessages,
  sample: sampleMessages,
  settings: settingsMessages,
  shell: shellMessages,
};

/** Text that reads the same in Vietnamese on purpose: a language's own name. */
const SAME_ON_PURPOSE = new Set([
  'transcriptLanguage.options.en',
  'transcriptLanguage.options.vi',
  // a product name: Windows (DPAPI)
  'privacy.encryption.keyStores.dpapi',
]);

type Value = string | ((...args: never[]) => string);

function leaves(tree: MessageTree, prefix = ''): [path: string, value: Value][] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'object' ? leaves(value, `${prefix}${key}.`) : [[`${prefix}${key}`, value]],
  );
}

const OTHERS = LOCALES.filter((l) => l !== 'en');

describe.each(Object.entries(BUNDLES))('%s messages', (_name, bundle) => {
  const en = leaves(bundle.en);

  it.each(OTHERS)('%s has the keys of English, and the same kind of value for each', (locale) => {
    const other = new Map(leaves(bundle[locale]));
    const problems = en.flatMap(([path, value]) => {
      const translated = other.get(path);
      if (translated === undefined) return [`${path}: missing`];
      if (typeof translated !== typeof value) return [`${path}: not the same kind`];
      if (typeof value === 'function' && typeof translated === 'function') {
        return translated.length === value.length ? [] : [`${path}: takes other arguments`];
      }
      return [];
    });
    const extra = [...other.keys()].filter((path) => !en.some(([p]) => p === path));
    expect([...problems, ...extra.map((path) => `${path}: not in English`)]).toEqual([]);
  });

  it.each(LOCALES)('%s has no empty text', (locale) => {
    const empty = leaves(bundle[locale])
      .filter(([, value]) => typeof value === 'string' && !value.trim())
      .map(([path]) => path);
    expect(empty).toEqual([]);
  });

  it('is not left in English in Vietnamese', () => {
    const vi = new Map(leaves(bundle.vi));
    // short words the two languages share ("Markdown", "PhoWhisper") are not untranslated text
    const same = en
      .filter(
        ([path, value]) =>
          typeof value === 'string' &&
          value.length >= 12 &&
          !SAME_ON_PURPOSE.has(path) &&
          vi.get(path) === value,
      )
      .map(([path]) => path);
    expect(same).toEqual([]);
  });
});
