// "Search workspace" (Mod+K): meetings by title, tag or participant, plus quick actions.

import { formatMeetingDate, modKey, type Meeting } from '@evidra/core';
import { useLocale, useMessages } from '@evidra/i18n';
import { Button, Icon, Input } from '@evidra/ui';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useDeferredValue, useState } from 'react';
import { queries } from '../data/queries';
import { commonMessages } from '../messages/common';
import { dialogMessages } from '../messages/dialogs';
import { useServices } from '../services';
import { useUiActions } from '../shell/ui-state';

/** `tagLabel` says the tag as the reader sees it: they search for what is on screen */
export const matchesMeeting = (m: Meeting, query: string, tagLabel: (tag: string) => string) =>
  `${m.title} ${tagLabel(m.tag)} ${m.participants.join(' ')}`
    .toLowerCase()
    .includes(query.trim().toLowerCase());

export function SearchDialog() {
  const t = useMessages(dialogMessages).search;
  const common = useMessages(commonMessages);
  const locale = useLocale();
  const services = useServices();
  const navigate = useNavigate();
  const { closeDialog, openDialog } = useUiActions();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const { data: meetings = [] } = useQuery(queries.meetings(services));
  const results = meetings.filter((m) => matchesMeeting(m, deferred, common.tag));

  const go = (to: () => Promise<void>) => {
    closeDialog();
    void to();
  };

  return (
    <>
      <Input
        aria-label={t.label}
        className="w-full"
        placeholder={t.placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <p className="mb-2 mt-5 text-xs font-medium text-secondary">{t.meetings}</p>
      {results.map((m) => (
        <Button
          key={m.id}
          icon="file"
          className="min-h-16 w-full justify-start text-left"
          onClick={() =>
            go(() => navigate({ to: '/meetings/$meetingId', params: { meetingId: m.id } }))
          }
        >
          <span className="min-w-0 flex-1">
            {m.title}
            <span className="mt-1 block text-xs font-normal">
              {formatMeetingDate(m.startedAt, locale)}
            </span>
          </span>
          <Icon name="arrow" />
        </Button>
      ))}
      {!results.length && <p className="py-6 text-sm text-secondary">{t.none}</p>}
      <p className="mb-2 mt-5 text-xs font-medium uppercase tracking-wider text-secondary">
        {t.quickActions}
      </p>
      <Button
        className="w-full justify-start"
        icon="mic"
        onClick={() => openDialog({ id: 'new-meeting' })}
      >
        {t.newMeeting} <kbd className="ml-auto text-xs">{modKey()} N</kbd>
      </Button>
      <Button
        className="w-full justify-start"
        icon="home"
        onClick={() => go(() => navigate({ to: '/' }))}
      >
        {t.goHome}
      </Button>
    </>
  );
}
