import { useState, type FormEvent } from 'react';
import { Check, Copy } from 'lucide-react';
import { MAX_INPUT_LENGTH, useCreateAiRequest, useTeamBudgets, type AiRequestResult, type TaskType } from '@/api/ai';
import { useUser } from '@/auth/auth-context';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { SelectField, TextAreaField } from '@/components/fields';
import { PageHeader } from '@/components/PageHeader';
import { EmptyBlock } from '@/components/states';
import { useT } from '@/i18n/i18n-context';
import { useFormat } from '@/i18n/use-format';
import { errorMessage } from '@/lib/errors';
import { BudgetMeter } from './BudgetMeter';

export type Example = { label: string; text: string };

type Props = {
  title            : string;
  description      : string;
  inputLabel       : string;
  inputPlaceholder : string;
  // The tasks the screen offers, with their names; one task shows no choice.
  tasks            : { id: TaskType; label: string }[];
  // Synthetic texts the user can fill the field with: a short one and a long one send the request to different models.
  examples         : Example[];
  // A line under the result, for a screen whose result must not be applied without a look.
  resultNote?      : string;
};

// The screen of a request to the Gateway, shared by Office and Dev: the team, the task, the text, the budget before and
// after, and the answer with the model, the reason and the simulated cost. Nothing is stored here: the result stays on
// the screen until the next request, or until the team, the task or the text changes.
export function AiRequestScreen({ title, description, inputLabel, inputPlaceholder, tasks, examples, resultNote }: Props) {
  const t = useT();
  const user = useUser();
  const budgets = useTeamBudgets();
  const request = useCreateAiRequest();
  const [teamId, setTeamId] = useState(user.teams[0]?.id ?? '');
  const [task, setTask] = useState<TaskType>(tasks[0].id);
  const [input, setInput] = useState('');
  const [missing, setMissing] = useState(false);

  // The result and the error belong to the team, the task and the text that were sent. When one of them changes they no
  // longer describe the screen, so they go away. An answer still on its way is dropped with them: the reset detaches the
  // request, so it never shows up as the result of the new choice (the budgets are still read again when it settles).
  function changeContext(change: () => void) {
    request.reset();
    change();
  }

  function handleSubmit(event: FormEvent) {
    event.preventDefault();

    if (input.trim() === '') {
      setMissing(true);
      return;
    }

    setMissing(false);
    request.mutate({ teamId, taskType: task, input });
  }

  if (user.teams.length === 0) {
    return (
      <>
        <PageHeader title={title} description={description} />
        <Card><EmptyBlock title={t('ai.noTeams')} description={t('ai.noTeamsHint')} /></Card>
      </>
    );
  }

  const budget = budgets.data?.find((item) => item.teamId === teamId);

  return (
    <>
      <PageHeader title={title} description={description} />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
        <form onSubmit={handleSubmit} noValidate className="min-w-0 space-y-5">
          <Card className="space-y-5 p-6">
            <p className="text-body-md text-on-surface-variant">{t('ai.dataNotice')}</p>

            <div className="grid gap-4 md:grid-cols-2">
              <SelectField label={t('ai.team')} value={teamId} onChange={(event) => changeContext(() => setTeamId(event.target.value))}>
                {user.teams.map((team) => <option key={team.id} value={team.id}>{team.name}</option>)}
              </SelectField>

              {tasks.length > 1 && (
                <SelectField label={t('ai.task')} value={task} onChange={(event) => changeContext(() => setTask(event.target.value as TaskType))}>
                  {tasks.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
                </SelectField>
              )}
            </div>

            <TextAreaField
              label={inputLabel}
              placeholder={inputPlaceholder}
              rows={10}
              maxLength={MAX_INPUT_LENGTH}
              value={input}
              error={missing ? t('ai.inputRequired') : null}
              hint={t('ai.charCount', { count: input.length, max: MAX_INPUT_LENGTH })}
              onChange={(event) => changeContext(() => { setInput(event.target.value); setMissing(false); })}
            />

            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" disabled={request.isPending}>
                {request.isPending ? t('ai.submitting') : t('ai.submit')}
              </Button>
              {examples.map((example) => (
                <Button key={example.label} variant="secondary" onClick={() => changeContext(() => { setInput(example.text); setMissing(false); })}>
                  {example.label}
                </Button>
              ))}
            </div>
          </Card>

          {request.isError && (
            <div role="alert" className="rounded-xl border border-error/40 bg-error-container px-5 py-4 text-body-md text-on-error-container">
              {errorMessage(request.error, t)}
            </div>
          )}

          {request.data && <ResultCard result={request.data} note={resultNote} />}
        </form>

        <aside className="space-y-4">
          <BudgetMeter budget={budget} loading={budgets.isLoading} />
          {budgets.isError && (
            <p role="alert" className="text-body-md text-error">{errorMessage(budgets.error, t)}</p>
          )}
        </aside>
      </div>
    </>
  );
}

// The answer: the model that was picked and why, the complexity, the simulated cost, and the text of the answer.
function ResultCard({ result, note }: { result: AiRequestResult; note?: string }) {
  const t = useT();
  const format = useFormat();
  const [copy, setCopy] = useState<'idle' | 'copied' | 'failed'>('idle');

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(result.output);
      setCopy('copied');
    } catch {
      setCopy('failed');
    }
  }

  return (
    <Card className="space-y-4 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-headline-sm text-on-surface">{t('ai.result.title')}</h2>
        <span className="rounded-full bg-secondary-container px-3 py-1 text-label-sm text-on-secondary-container">
          {t('ai.result.simulated')}
        </span>
      </div>

      <dl className="grid gap-x-6 gap-y-3 text-body-md md:grid-cols-2">
        <div>
          <dt className="text-label-sm text-on-surface-variant">{t('ai.result.model')}</dt>
          <dd className="text-on-surface">{t(`ai.model.${result.model}`)}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">{t('ai.result.cost')}</dt>
          <dd className="text-on-surface">{format.cents(result.costCents)}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">{t('ai.result.complexity')}</dt>
          <dd className="text-on-surface">{result.complexity}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">{t('ai.result.reason')}</dt>
          <dd className="text-on-surface">{result.reason}</dd>
        </div>
        <div>
          <dt className="text-label-sm text-on-surface-variant">{t('ai.result.masked')}</dt>
          <dd className="text-on-surface">
            {result.masked.cpf + result.masked.email === 0
              ? t('ai.result.maskedNone')
              : t('ai.result.maskedCounts', { cpf: result.masked.cpf, email: result.masked.email })}
          </dd>
        </div>
      </dl>

      <p className="whitespace-pre-wrap [overflow-wrap:anywhere] rounded-lg bg-surface-container px-4 py-3 text-body-md text-on-surface">{result.output}</p>

      <p className="text-label-sm text-on-surface-variant">{t('ai.result.simulatedHint')}</p>
      {note && <p className="text-body-md text-on-surface">{note}</p>}

      <div className="flex items-center gap-3">
        <Button variant="secondary" onClick={() => void handleCopy()}>
          {copy === 'copied' ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
          {copy === 'copied' ? t('ai.result.copied') : t('ai.result.copy')}
        </Button>
        {copy === 'failed' && <span role="alert" className="text-label-sm text-error">{t('ai.result.copyFailed')}</span>}
      </div>
    </Card>
  );
}
