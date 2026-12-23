import { StaticInfoPage } from '@/views/InfoPage';

export const metadata = {
  title: 'Disclaimer',
  description: 'EduVault disclaimer for open educational resources.',
};

export default function DisclaimerPage() {
  return <StaticInfoPage page="/disclaimer" />;
}
