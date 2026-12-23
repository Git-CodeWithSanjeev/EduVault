import { StaticInfoPage } from '@/views/InfoPage';

export const metadata = {
  title: 'Privacy Policy',
  description: 'How EduVault handles your account and reading information.',
};

export default function PrivacyPage() {
  return <StaticInfoPage page="/privacy" />;
}
