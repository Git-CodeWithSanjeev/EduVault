import { StaticInfoPage } from '@/views/InfoPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Terms of Service',
  description: 'Guidelines for using EduVault open educational resources.',
  path: '/terms',
});

export default function TermsPage() {
  return <StaticInfoPage page="/terms" />;
}
