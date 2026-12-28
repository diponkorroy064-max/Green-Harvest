import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { OtpAuthForm } from '@/components/auth/otp-auth-form';

interface RegisterPageProps {
  params: Promise<{ locale: string }>;
}

export default function RegisterPage({ params }: RegisterPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <OtpAuthForm mode="register" />;
}
