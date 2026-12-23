import { Form } from '@/views/Contribute';

export const metadata = {
  title: 'Copyright',
  description: 'Report a copyright or takedown request to EduVault.',
};

export default function CopyrightRoute() {
  return <Form report={true} />;
}
