import { Form } from '@/views/Contribute';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Contribute',
  description: 'Suggest an open textbook or video course for EduVault.',
  path: '/contribute',
});

export default function UploadRoute() {
  return <Form report={false} />;
}
