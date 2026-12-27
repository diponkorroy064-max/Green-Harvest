import {
  renderLoginOtpEmail,
  renderOrderPlacedEmail,
  renderOrderStatusChangedEmail,
  sendTemplateMail,
  type MailLocale,
} from '../src/lib/mailer/index.js';

const RECIPIENT = process.env.TEST_MAIL_TO?.trim() || 'consumer@greenharvest.local';
const LOCALES: readonly MailLocale[] = ['en', 'bn'];

async function main(): Promise<void> {
  for (const locale of LOCALES) {
    const otpEmail = renderLoginOtpEmail({
      locale,
      otp: '482913',
      expiresInMinutes: 10,
      recipientName: locale === 'bn' ? 'নুসরাত জাহান' : 'Nusrat Jahan',
    });
    await sendTemplateMail(RECIPIENT, otpEmail);

    const orderPlacedEmail = renderOrderPlacedEmail({
      locale,
      orderNumber: 'GH-2026-0001',
      recipientName: locale === 'bn' ? 'নুসরাত জাহান' : 'Nusrat Jahan',
      cityName: locale === 'bn' ? 'ঢাকা' : 'Dhaka',
      totalAmount: '620.00',
      itemCount: 3,
    });
    await sendTemplateMail(RECIPIENT, orderPlacedEmail);

    const statusChangedEmail = renderOrderStatusChangedEmail({
      locale,
      orderNumber: 'GH-2026-0001',
      recipientName: locale === 'bn' ? 'নুসরাত জাহান' : 'Nusrat Jahan',
      previousStatus: 'PENDING',
      newStatus: 'CONFIRMED',
      note:
        locale === 'bn'
          ? 'আগামীকাল সকালে কৃষকের কাছ থেকে পণ্য সংগ্রহ করা হবে।'
          : 'Produce will be collected from the farmer tomorrow morning.',
    });
    await sendTemplateMail(RECIPIENT, statusChangedEmail);
  }

  console.log(`Sent 6 test emails (3 templates x en/bn) to ${RECIPIENT}.`);
  console.log('Inspect them in Mailpit at http://localhost:8025');
}

main().catch((err: unknown) => {
  console.error('Failed to send test emails:', err);
  process.exit(1);
});
