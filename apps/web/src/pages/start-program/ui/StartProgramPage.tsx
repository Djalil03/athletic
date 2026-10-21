import { useTranslation } from 'react-i18next';
import { StartProgramForm } from '@/features/start-program';
import { useGetProgram } from '@/shared/api';
import { errorText } from '@/shared/lib';
import { ErrorNote, Spinner } from '@/shared/ui';

export function StartProgramPage({ slug }: { slug: string }) {
  const { t } = useTranslation();
  const program = useGetProgram(slug);

  if (program.error) return <ErrorNote>{errorText(t, program.error)}</ErrorNote>;
  if (!program.data) return <Spinner />;
  return <StartProgramForm program={program.data} />;
}
