import { Form } from '@/views/Contribute';

export const metadata = {
  title: 'Contribute',
  description: 'Suggest an open textbook or video course for EduVault.',
};

export default function UploadRoute() {
  return <Form report={false} />;
}
