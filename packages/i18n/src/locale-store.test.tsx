import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The store keeps its state in the module: each test starts from a fresh copy.
const load = async () => {
  vi.resetModules();
  return import('./index');
};

const languages = (...tags: string[]) =>
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(tags);

beforeEach(() => {
  localStorage.clear();
  document.documentElement.lang = 'en';
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('detecting the language', () => {
  it('follows the browser’s languages in order', async () => {
    languages('fr-FR', 'vi-VN', 'en');
    const { getLocale } = await load();
    expect(getLocale()).toBe('vi');
  });

  it('falls back to English when the browser speaks none of ours', async () => {
    languages('ja-JP');
    const { getLocale } = await load();
    expect(getLocale()).toBe('en');
  });

  it('uses navigator.language when there is no list', async () => {
    languages();
    vi.spyOn(navigator, 'language', 'get').mockReturnValue('vi');
    const { getLocale } = await load();
    expect(getLocale()).toBe('vi');
  });

  it('prefers a saved choice to the system', async () => {
    languages('en-US');
    localStorage.setItem('evidra.locale', 'vi');
    const { getLocale, useLocalePreference } = await load();
    expect(getLocale()).toBe('vi');
    expect(typeof useLocalePreference).toBe('function');
  });

  it('ignores a saved value that is not one of our languages', async () => {
    languages('vi');
    localStorage.setItem('evidra.locale', 'klingon');
    const { getLocale } = await load();
    expect(getLocale()).toBe('vi');
  });

  it('still works when storage cannot be read', async () => {
    languages('vi');
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('denied');
    });
    const { getLocale } = await load();
    expect(getLocale()).toBe('vi');
  });

  it('takes the host’s list over the browser’s when boot is given one', async () => {
    languages('en-US');
    const { bootLocale, getLocale } = await load();
    expect(bootLocale(['fr-FR', 'vi-VN'])).toBe('vi');
    expect(getLocale()).toBe('vi');
  });

  it('sets <html lang> on boot, before anything renders', async () => {
    languages('vi');
    const { bootLocale } = await load();
    bootLocale();
    expect(document.documentElement.lang).toBe('vi');
  });
});

describe('choosing a language', () => {
  it('switches at once, saves the choice and sets <html lang>', async () => {
    languages('en');
    const { getLocale, setLocalePreference } = await load();
    setLocalePreference('vi');
    expect(getLocale()).toBe('vi');
    expect(localStorage.getItem('evidra.locale')).toBe('vi');
    expect(document.documentElement.lang).toBe('vi');
  });

  it('goes back to following the system, and forgets the choice', async () => {
    languages('en');
    const { getLocale, setLocalePreference } = await load();
    setLocalePreference('vi');
    setLocalePreference('system');
    expect(getLocale()).toBe('en');
    expect(localStorage.getItem('evidra.locale')).toBeNull();
  });

  it('keeps the choice for the session when it cannot be saved', async () => {
    languages('en');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    const { getLocale, setLocalePreference } = await load();
    setLocalePreference('vi');
    expect(getLocale()).toBe('vi');
  });
});

describe('in a component', () => {
  const probe = async () => {
    const mod = await load();
    let renders = 0;
    function Probe() {
      renders++;
      return (
        <p>
          {mod.useLocale()}/{mod.useLocalePreference()}
        </p>
      );
    }
    return { ...mod, Probe, renders: () => renders };
  };

  it('renders the right language on the first render, with no second one', async () => {
    languages('vi');
    const { Probe, renders } = await probe();
    render(<Probe />);
    expect(screen.getByText('vi/system')).toBeTruthy();
    expect(renders()).toBe(1);
  });

  it('re-renders once when the language is chosen', async () => {
    languages('en');
    const { Probe, renders, setLocalePreference } = await probe();
    render(<Probe />);
    act(() => setLocalePreference('vi'));
    expect(screen.getByText('vi/vi')).toBeTruthy();
    expect(renders()).toBe(2);
    // choosing what is already chosen changes nothing
    act(() => setLocalePreference('vi'));
    expect(renders()).toBe(2);
  });

  it('follows the system while nothing was chosen, and stops once something is', async () => {
    const spy = languages('en');
    const { Probe, setLocalePreference } = await probe();
    render(<Probe />);
    spy.mockReturnValue(['vi']);
    act(() => void window.dispatchEvent(new Event('languagechange')));
    expect(screen.getByText('vi/system')).toBeTruthy();

    act(() => setLocalePreference('en'));
    spy.mockReturnValue(['vi']);
    act(() => void window.dispatchEvent(new Event('languagechange')));
    expect(screen.getByText('en/en')).toBeTruthy();
  });

  it('follows a choice made in another tab', async () => {
    languages('en');
    const { Probe } = await probe();
    render(<Probe />);
    localStorage.setItem('evidra.locale', 'vi');
    act(() => void window.dispatchEvent(new StorageEvent('storage', { key: 'evidra.locale' })));
    expect(screen.getByText('vi/vi')).toBeTruthy();
  });

  it('stops listening to the window once nothing is mounted', async () => {
    languages('en');
    const remove = vi.spyOn(window, 'removeEventListener');
    const { Probe } = await probe();
    const { unmount } = render(<Probe />);
    unmount();
    expect(remove).toHaveBeenCalledWith('languagechange', expect.any(Function));
    expect(remove).toHaveBeenCalledWith('storage', expect.any(Function));
  });
});
