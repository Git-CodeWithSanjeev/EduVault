import { StaticInfoPage } from '@/views/InfoPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Disclaimer',
  description: 'EduVault disclaimer for open educational resources.',
  path: '/disclaimer',
});

export default function DisclaimerPage() {
  return <StaticInfoPage page="/disclaimer" />;
}
