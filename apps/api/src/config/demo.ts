export const DEMO_FARMER_EMAIL = 'farmer1@greenharvest.demo';
export const DEMO_CONSUMER_EMAIL = 'consumer@greenharvest.demo';
export const DEMO_ADMIN_EMAIL = 'demo-admin@greenharvest.demo';

const DEMO_ACCOUNT_EMAILS = new Set<string>([
  DEMO_FARMER_EMAIL,
  DEMO_CONSUMER_EMAIL,
  DEMO_ADMIN_EMAIL,
]);

export function isDemoAccountEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const realAdminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (realAdminEmail && normalized === realAdminEmail) {
    return false;
  }
  return DEMO_ACCOUNT_EMAILS.has(normalized);
}

export function isDemoAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const realAdminEmail = process.env.SEED_ADMIN_EMAIL?.trim().toLowerCase();
  if (realAdminEmail && normalized === realAdminEmail) {
    return false;
  }
  return normalized === DEMO_ADMIN_EMAIL;
}
