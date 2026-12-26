import { StaticInfoPage } from '@/views/InfoPage';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Contact',
  description: 'Contact the EduVault team with questions, feedback, or open resource suggestions.',
  path: '/contact',
});

export default function ContactPage() {
  return <StaticInfoPage page="/contact" />;
}
