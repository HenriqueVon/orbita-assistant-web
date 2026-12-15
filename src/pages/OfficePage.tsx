import { useT } from '@/i18n/i18n-context';
import { AiRequestScreen } from './ai/AiRequestScreen';

// A long text of more than 2,000 characters: with it every task of Office goes to the advanced model, and the short example
// goes to the economic one.
const LONG_REPEATS = 18;

// Órbita Office: summarize, draft and classify text, with the model the Gateway picks for each request.
export function OfficePage() {
  const t = useT();

  return (
    <AiRequestScreen
      title={t('office.title')}
      description={t('office.description')}
      inputLabel={t('office.input')}
      inputPlaceholder={t('office.inputPlaceholder')}
      tasks={[
        { id: 'summarize', label: t('office.task.summarize') },
        { id: 'draft', label: t('office.task.draft') },
        { id: 'classify', label: t('office.task.classify') },
      ]}
      examples={[
        { label: t('ai.example.short'), text: t('office.example.short') },
        { label: t('ai.example.long'), text: t('office.example.sentence').repeat(LONG_REPEATS).trim() },
      ]}
    />
  );
}
