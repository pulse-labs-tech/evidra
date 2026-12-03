// Ask with evidence: question → answer whose every claim cites the transcript,
// or an honest "not enough evidence". On desktop the answer is the transcript
// passages that match (no AI model is connected); the web demo answers from
// the sample.

import { type AnswerClaim, type AskScope, formatTime } from '@evidra/core';
import { Badge, Button, field, Heading, Input, Panel, Select, SourceCitation } from '@evidra/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useServices } from '../services';

const SAMPLE_SUGGESTIONS = ['What decisions were made?', 'What are my next steps?'];

export function AskPanel({
  meetingId,
  onCite,
}: {
  /** the open meeting, for the "This meeting" scope */
  meetingId?: string;
  onCite: (claim: AnswerClaim) => void;
}) {
  const { ask } = useServices();
  const search = ask.mode === 'search';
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
      <Badge tone="ai" icon={search ? 'search' : 'spark'}>
        {search ? 'Search with evidence' : 'Ask with evidence'}
      </Badge>
      <Heading className="mt-4">
        {search ? 'Find where it was said.' : 'Find answers in your conversations.'}
      </Heading>
      <p className="mb-6 mt-2 text-sm leading-6 text-secondary">
        {search
          ? 'Type what you are looking for, in Vietnamese or English. Every result is a passage from your transcripts, with the moment it was said.'
          : 'Every claim links directly to its source in the transcript.'}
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
          {search ? 'What are you looking for?' : 'Your question'}
        </label>
        <div className="flex gap-2">
          <Input
            id="question"
            className="flex-1"
            placeholder={search ? 'e.g. ngày ra mắt sản phẩm' : 'What decisions were made?'}
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
          />
          <Button
            variant="primary"
            icon="arrow"
            aria-label={search ? 'Search transcripts' : 'Ask question'}
            type="submit"
            disabled={answer.isPending}
          />
        </div>
      </form>
      {!search && (
        <div className="mt-3 flex flex-wrap gap-2">
          {SAMPLE_SUGGESTIONS.map((q) => (
            <Button key={q} variant="secondary" onClick={() => submit(q)}>
              {q}
            </Button>
          ))}
        </div>
      )}
      {answer.data && (
        <Panel className="mt-6 p-5">
          <div className="mb-4 flex justify-between">
            <Heading level={3}>{search ? 'From your transcripts' : 'Answer'}</Heading>
            <Badge tone="ai">{search ? 'Matching passages' : 'AI answer'}</Badge>
          </div>
          <p className="mb-4 text-xs text-secondary">Scope: {answer.data.scope}</p>
          {answer.data.kind === 'uncertain' ? (
            <>
              <p className="text-sm leading-7">
                {search
                  ? 'Nothing in the selected transcripts matches these words.'
                  : 'There isn’t enough evidence in the selected sources to answer this question.'}
              </p>
              <p className="mt-4 text-sm text-secondary">
                {search
                  ? 'Try the words people would have said, such as a name, a product or a date.'
                  : 'Try a question about onboarding, launch decisions, or next steps.'}
              </p>
            </>
          ) : (
            answer.data.claims.map((claim) => (
              <p
                key={`${claim.meetingId}:${claim.sourceSeconds}`}
                className="mb-3 text-base leading-7 last:mb-0"
              >
                {search ? `“${claim.text}”` : claim.text}{' '}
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
        {search
          ? 'Searches the transcripts on this device. AI answers are not connected yet.'
          : 'Answers come from the sample model until the AI service is connected.'}
      </p>
    </div>
  );
}
