import { StaticInfoPage } from '@/views/InfoPage';

export const metadata = {
  title: 'About',
  description: 'Learn about EduVault, a free open educational resource library.',
};

export default function AboutPage() {
  return <StaticInfoPage page="/about" />;
}
