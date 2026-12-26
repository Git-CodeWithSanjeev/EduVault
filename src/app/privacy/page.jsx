import { StaticInfoPage } from '@/views/InfoPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Privacy Policy',
  description: 'How EduVault handles your account and reading information.',
  path: '/privacy',
});

export default function PrivacyPage() {
  return <StaticInfoPage page="/privacy" />;
}
