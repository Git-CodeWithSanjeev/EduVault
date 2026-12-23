import { StaticInfoPage } from '@/views/InfoPage';

export const metadata = {
  title: 'Contact',
  description: 'Contact the EduVault team with questions, feedback, or open resource suggestions.',
};

export default function ContactPage() {
  return <StaticInfoPage page="/contact" />;
}
