import { ResetPassword } from '@/views/ResetPassword';
import { pageMeta } from '@/lib/seo';

export const metadata = pageMeta({
  title: 'Forgot password',
  description: 'Reset your EduVault account password.',
  path: '/forgot-password',
  noIndex: true,
});

export default function ForgotPasswordRoute() {
  return <ResetPassword />;
}
