import { Form } from '@/views/Contribute';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Copyright',
  description: 'Report a copyright or takedown request to EduVault.',
  path: '/copyright',
});

export default function CopyrightRoute() {
  return <Form report={true} />;
}
