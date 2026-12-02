import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { cn } from '../lib/cn';
import { Button } from './button';

afterEach(cleanup);

describe('cn', () => {
  it('lets later utilities override earlier ones of the same group', () => {
    expect(cn('px-3 inline-flex', 'px-1 grid')).toBe('px-1 grid');
  });
});

describe('Button', () => {
  it('lets a className override the variant base', () => {
    render(<Button className="justify-start">Go</Button>);
    const button = screen.getByRole('button', { name: 'Go' });
    expect(button.className).toContain('justify-start');
    expect(button.className).not.toContain('justify-center');
  });

  it('keeps icon-only buttons named for assistive tech', () => {
    render(<Button icon="close" aria-label="Close dialog" />);
    expect(screen.getByRole('button', { name: 'Close dialog' })).toBeTruthy();
  });
});
