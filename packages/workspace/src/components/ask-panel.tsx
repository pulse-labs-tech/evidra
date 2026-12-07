// Search with evidence: the answer is the transcript passages that match the
// words typed, each citing the moment it was said (no AI model is connected).

import { type AnswerClaim, type AskScope, formatTime } from '@evidra/core';
import { useMessages } from '@evidra/i18n';
import { Badge, Button, field, Heading, Input, Panel, Select, SourceCitation } from '@evidra/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { commonMessages } from '../messages/common';
import { askMessages } from '../messages/ask';
import { meetingMessages } from '../messages/meeting';
import { useServices } from '../services';

export function AskPanel({
  meetingId,
  onCite,
}: {
  /** the open meeting, for the "This meeting" scope */
  meetingId?: string;
  onCite: (claim: AnswerClaim) => void;
}) {
  const t = useMessages(askMessages);
  const { citation } = useMessages(meetingMessages);
  const common = useMessages(commonMessages);
  const { ask } = useServices();
  const scopes = ask.scopes.filter((s) => meetingId || s !== 'This meeting');
  const [scope, setScope] = useState<AskScope>(
    meetingId && scopes.includes('This meeting') ? 'This meeting' : 'Entire workspace',
  );
  const [question, setQuestion] = useState('');
  const answer = useMutation({
    mutationFn: (q: string) => ask.ask(q, scope, meetingId),
  });
  const submit = (q: string) => {
    setQuestion(q);
    answer.mutate(q);
  };

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Badge tone="accent" icon="search">
        {t.badge}
      </Badge>
      <Heading className="mt-4">{t.heading}</Heading>
      <p className="mb-6 mt-2 text-sm leading-6 text-secondary">{t.intro}</p>
      {scopes.length > 1 && (
        <label className="mb-5 flex items-center gap-3 text-sm">
          {t.scopeLabel}
          <Select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as AskScope);
              answer.reset();
            }}
            className={field}
          >
            {scopes.map((v) => (
              <option key={v} value={v}>
                {t.scopes[v]}
              </option>
            ))}
          </Select>
        </label>
      )}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(question);
        }}
      >
        <label htmlFor="question" className="mb-2 block text-sm font-medium">
          {t.question}
        </label>
        <div className="flex gap-2">
          <Input
            id="question"
            className="flex-1"
            placeholder={t.placeholder}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
          />
          <Button
            variant="primary"
            icon="arrow"
            aria-label={t.submit}
            type="submit"
            disabled={answer.isPending}
          />
        </div>
      </form>
      {answer.data && (
        <Panel className="mt-6 p-5">
          <div className="mb-4 flex justify-between">
            <Heading level={3}>{t.results}</Heading>
            <Badge tone="accent">{t.matching}</Badge>
          </div>
          <p className="mb-4 text-xs text-secondary">{t.scope(t.scopes[answer.data.scope])}</p>
          {answer.data.kind === 'uncertain' ? (
            <>
              <p className="text-sm leading-7">{t.nothing}</p>
              <p className="mt-4 text-sm text-secondary">{t.tryWords}</p>
            </>
          ) : (
            answer.data.claims.map((claim) => (
              <p
                key={`${claim.meetingId}:${claim.sourceSeconds}`}
                className="mb-3 text-base leading-7 last:mb-0"
              >
                {`“${claim.text}”`}{' '}
                <SourceCitation
                  label={
                    claim.meetingId === meetingId
                      ? formatTime(claim.sourceSeconds)
                      : `${claim.meetingTitle} · ${formatTime(claim.sourceSeconds)}`
                  }
                  sources={[
                    {
                      id: `${claim.meetingId}:${claim.sourceSeconds}`,
                      title: `${common.speaker(claim.speaker)} · ${formatTime(claim.sourceSeconds)}`,
                      excerpt: claim.excerpt,
                    },
                  ]}
                  labels={citation}
                  actionLabel={citation.open}
                  onAction={() => onCite(claim)}
                />
              </p>
            ))
          )}
        </Panel>
      )}
      <p className="mt-5 text-xs text-secondary">{t.footnote}</p>
    </div>
  );
}
