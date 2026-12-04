// Search with evidence: the answer is the transcript passages that match the
// words typed, each citing the moment it was said (no AI model is connected).

import { type AnswerClaim, type AskScope, formatTime } from '@evidra/core';
import { Badge, Button, field, Heading, Input, Panel, Select, SourceCitation } from '@evidra/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '../services';

export function AskPanel({
  meetingId,
  onCite,
}: {
  /** the open meeting, for the "This meeting" scope */
  meetingId?: string;
  onCite: (claim: AnswerClaim) => void;
}) {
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
        Search with evidence
      </Badge>
      <Heading className="mt-4">Find where it was said.</Heading>
      <p className="mb-6 mt-2 text-sm leading-6 text-secondary">
        Type what you are looking for, in Vietnamese or English. Every result is a passage from your
        transcripts, with the moment it was said.
      </p>
      {scopes.length > 1 && (
        <label className="mb-5 flex items-center gap-3 text-sm">
          Source scope
          <Select
            value={scope}
            onChange={(e) => {
              setScope(e.target.value as AskScope);
              answer.reset();
            }}
            className={field}
          >
            {scopes.map((v) => (
              <option key={v}>{v}</option>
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
          What are you looking for?
        </label>
        <div className="flex gap-2">
          <Input
            id="question"
            className="flex-1"
            placeholder="e.g. ngày ra mắt sản phẩm"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
          />
          <Button
            variant="primary"
            icon="arrow"
            aria-label="Search transcripts"
            type="submit"
            disabled={answer.isPending}
          />
        </div>
      </form>
      {answer.data && (
        <Panel className="mt-6 p-5">
          <div className="mb-4 flex justify-between">
            <Heading level={3}>From your transcripts</Heading>
            <Badge tone="accent">Matching passages</Badge>
          </div>
          <p className="mb-4 text-xs text-secondary">Scope: {answer.data.scope}</p>
          {answer.data.kind === 'uncertain' ? (
            <>
              <p className="text-sm leading-7">
                Nothing in the selected transcripts matches these words.
              </p>
              <p className="mt-4 text-sm text-secondary">
                Try the words people would have said, such as a name, a product or a date.
              </p>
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
                      title: `${claim.speaker} · ${formatTime(claim.sourceSeconds)}`,
                      excerpt: claim.excerpt,
                    },
                  ]}
                  actionLabel="Open in transcript"
                  onAction={() => onCite(claim)}
                />
              </p>
            ))
          )}
        </Panel>
      )}
      <p className="mt-5 text-xs text-secondary">
        Searches the transcripts on this device. AI answers are not connected yet.
      </p>
    </div>
  );
}
