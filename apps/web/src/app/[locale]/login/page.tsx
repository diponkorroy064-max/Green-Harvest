import { setRequestLocale } from 'next-intl/server';
import { use } from 'react';
import { OtpAuthForm } from '@/components/auth/otp-auth-form';

interface LoginPageProps {
  params: Promise<{ locale: string }>;
}

export default function LoginPage({ params }: LoginPageProps) {
  const { locale } = use(params);
  setRequestLocale(locale);

  return <OtpAuthForm mode="login" />;
}
