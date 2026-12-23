import { StaticInfoPage } from '@/views/InfoPage';

export const metadata = {
  title: 'Terms of Service',
  description: 'Guidelines for using EduVault open educational resources.',
};

export default function TermsPage() {
  return <StaticInfoPage page="/terms" />;
}
