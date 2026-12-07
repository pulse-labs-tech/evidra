import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { defineMessages, getMessages, useMessages } from './index';
import { setLocalePreference } from './locale-store';

const greeting = defineMessages(
  {
    title: 'Home',
    meetings: (n: number) => (n === 1 ? '1 meeting' : `${n} meetings`),
    nested: { close: 'Close' },
  },
  {
    vi: {
      title: 'Trang chủ',
      meetings: (n) => `${n} cuộc họp`,
      nested: { close: 'Đóng' },
    },
  },
);

afterEach(cleanup);

describe('defineMessages', () => {
  it('keeps each language’s words, and functions take their arguments', () => {
    expect(greeting.en.title).toBe('Home');
    expect(greeting.vi.title).toBe('Trang chủ');
    expect(greeting.en.meetings(1)).toBe('1 meeting');
    expect(greeting.en.meetings(3)).toBe('3 meetings');
    expect(greeting.vi.meetings(3)).toBe('3 cuộc họp');
    expect(greeting.vi.nested.close).toBe('Đóng');
  });

  it('does not compile when a language drifts from English', () => {
    defineMessages(
      { title: 'Home', count: (n: number) => `${n}` },
      // @ts-expect-error -- `count` is missing
      { vi: { title: 'Trang chủ' } },
    );
    defineMessages(
      { title: 'Home' },
      // @ts-expect-error -- `extra` is not in English
      { vi: { title: 'Trang chủ', extra: 'x' } },
    );
    defineMessages(
      { count: (n: number) => `${n}` },
      // @ts-expect-error -- takes a string where English takes a number
      { vi: { count: (n: string) => n } },
    );
    defineMessages(
      { title: 'Home' },
      // @ts-expect-error -- a function where English has a string
      { vi: { title: () => 'Trang chủ' } },
    );
    expect(true).toBe(true);
  });
});

describe('useMessages', () => {
  it('reads the language the app is in, and follows a change', () => {
    setLocalePreference('en');
    function Title() {
      return <h1>{useMessages(greeting).title}</h1>;
    }
    const { rerender } = render(<Title />);
    expect(screen.getByRole('heading').textContent).toBe('Home');
    expect(getMessages(greeting).title).toBe('Home');

    setLocalePreference('vi');
    rerender(<Title />);
    expect(screen.getByRole('heading').textContent).toBe('Trang chủ');
    expect(getMessages(greeting).title).toBe('Trang chủ');
    setLocalePreference('system');
  });
});
