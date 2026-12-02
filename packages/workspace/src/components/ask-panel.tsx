// Ask with evidence: question → answer whose every claim cites the transcript,
// or an honest "not enough evidence".

import { ASK_SCOPES, type AskScope, type Segment } from '@evidra/core';
import { Badge, Button, field, Heading, Input, Panel, Select } from '@evidra/ui';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { Citation } from '../meeting/citation';
import { useServices } from '../services';

const SUGGESTIONS = ['What decisions were made?', 'What are my next steps?'];

export function AskPanel({
  segments,
  onCite,
}: {
  segments: Segment[];
  onCite: (seconds: number) => void;
}) {
  const { ask } = useServices();
  const [scope, setScope] = useState<AskScope>('Entire workspace');
  const [question, setQuestion] = useState('');
  const answer = useMutation({
    mutationFn: (q: string) => ask.ask(q, scope),
  });
  const submit = (q: string) => {
    setQuestion(q);
    answer.mutate(q);
  };

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Badge tone="ai" icon="spark">
        Ask with evidence
      </Badge>
      <Heading className="mt-4">Find answers in your conversations.</Heading>
      <p className="mb-6 mt-2 text-sm leading-6 text-secondary">
        Every claim links directly to its source in the transcript.
      </p>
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
          {ASK_SCOPES.map((v) => (
            <option key={v}>{v}</option>
          ))}
        </Select>
      </label>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit(question);
        }}
      >
        <label htmlFor="question" className="mb-2 block text-sm font-medium">
          Your question
        </label>
        <div className="flex gap-2">
          <Input
            id="question"
            className="flex-1"
            placeholder="What decisions were made?"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            required
          />
          <Button
            variant="primary"
            icon="arrow"
            aria-label="Ask question"
            type="submit"
            disabled={answer.isPending}
          />
        </div>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGGESTIONS.map((q) => (
          <Button key={q} variant="secondary" onClick={() => submit(q)}>
            {q}
          </Button>
        ))}
      </div>
      {answer.data && (
        <Panel className="mt-6 p-5">
          <div className="mb-4 flex justify-between">
            <Heading level={3}>Answer</Heading>
            <Badge tone="ai">AI answer</Badge>
          </div>
          <p className="mb-4 text-xs text-secondary">Scope: {answer.data.scope}</p>
          {answer.data.kind === 'uncertain' ? (
            <>
              <p className="text-sm leading-7">
                There isn’t enough evidence in the selected sources to answer this question.
              </p>
              <p className="mt-4 text-sm text-secondary">
                Try a question about onboarding, launch decisions, or next steps.
              </p>
            </>
          ) : (
            answer.data.claims.map((claim) => (
              <p key={claim.sourceSeconds} className="mb-3 text-base leading-7 last:mb-0">
                {claim.text}{' '}
                <Citation seconds={claim.sourceSeconds} segments={segments} onOpen={onCite} />
              </p>
            ))
          )}
        </Panel>
      )}
      <p className="mt-5 text-xs text-secondary">
        Answers come from the sample model until the AI service is connected.
      </p>
    </div>
  );
}
