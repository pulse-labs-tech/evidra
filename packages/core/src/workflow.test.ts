import { describe, expect, it } from 'vitest';
import { exportFileName } from './export';
import type { Meeting } from './schemas';
import { DESTINATION_IDS, destinationFor, moveStep, WORKFLOW_DESTINATIONS } from './workflow';

describe('workflow steps', () => {
  it('keeps a destination that fits a new action, else picks the first that does', () => {
    expect(destinationFor('create-tasks', 'linear')).toBe('linear');
    expect(destinationFor('send-summary', 'jira')).toBe('slack');
  });

  it('lists every destination once, tasks first, as the Integrations page shows them', () => {
    expect(DESTINATION_IDS).toEqual(['jira', 'linear', 'notion', 'slack', 'telegram', 'email']);
    expect(new Set(DESTINATION_IDS).size).toBe(DESTINATION_IDS.length);
    expect(WORKFLOW_DESTINATIONS['create-tasks']).toContain('jira');
  });

  it('moves a step up or down, never past the ends', () => {
    expect(moveStep(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moveStep(['a', 'b', 'c'], 0, -1)).toEqual(['a', 'b', 'c']);
    expect(moveStep(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });
});

describe('exportFileName', () => {
  const named = (title: string) => exportFileName({ title } as Meeting);

  it('keeps Vietnamese letters readable, đ included', () => {
    expect(named('Họp đội Q4')).toBe('hop-doi-q4.md');
  });

  it('falls back to a name when nothing Latin is left', () => {
    expect(named('会议')).toBe('meeting.md');
  });
});
