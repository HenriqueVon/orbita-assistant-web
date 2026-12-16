import { useT } from '@/i18n/i18n-context';
import { AiRequestScreen } from './ai/AiRequestScreen';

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
        { label: t('ai.example.long'), text: t('dev.example.long') },
      ]}
      resultNote={t('dev.notApplied')}
    />
  );
}
