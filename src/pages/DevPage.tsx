import { useT } from '@/i18n/i18n-context';
import { AiRequestScreen } from './ai/AiRequestScreen';

// A piece of code of about 1,100 characters: it goes to the advanced model, and the short example to the economic one.
const LONG_REPEATS = 16;

// Órbita Dev: a review of a piece of code, with the model the Gateway picks. The suggestions are never applied here.
export function DevPage() {
  const t = useT();

  return (
    <AiRequestScreen
      title={t('dev.title')}
      description={t('dev.description')}
      inputLabel={t('dev.input')}
      inputPlaceholder={t('dev.inputPlaceholder')}
      tasks={[{ id: 'review-code', label: t('dev.task.review-code') }]}
      examples={[
        { label: t('ai.example.short'), text: t('dev.example.short') },
        { label: t('ai.example.long'), text: t('dev.example.line').repeat(LONG_REPEATS).trim() },
      ]}
      resultNote={t('dev.notApplied')}
    />
  );
}
