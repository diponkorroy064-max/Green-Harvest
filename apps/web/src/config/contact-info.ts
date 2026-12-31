export interface ContactSocialPlaceholder {
  id: 'facebook' | 'instagram' | 'youtube';
  labelKey: 'socialFacebook' | 'socialInstagram' | 'socialYoutube';
  href: string | null;
  isPlaceholder: true;
}

export interface ContactInfoConfig {
  isDemoPlaceholder: true;
  email: string;
  phonePlaceholderKey: 'phonePlaceholder';
  addressPlaceholderKey: 'addressPlaceholder';
  hoursPlaceholderKey: 'hoursPlaceholder';
  socialLinks: readonly ContactSocialPlaceholder[];
}

/**
 * Single source of truth for contact information displayed on /[locale]/contact.
 * All phone, address, and social entries are intentionally marked as placeholders
 * for this portfolio demo project.
 */
export const CONTACT_INFO: ContactInfoConfig = {
  isDemoPlaceholder: true,
  email: 'support@greenharvest.local',
  phonePlaceholderKey: 'phonePlaceholder',
  addressPlaceholderKey: 'addressPlaceholder',
  hoursPlaceholderKey: 'hoursPlaceholder',
  socialLinks: [
    {
      id: 'facebook',
      labelKey: 'socialFacebook',
      href: null,
      isPlaceholder: true,
    },
    {
      id: 'instagram',
      labelKey: 'socialInstagram',
      href: null,
      isPlaceholder: true,
    },
    {
      id: 'youtube',
      labelKey: 'socialYoutube',
      href: null,
      isPlaceholder: true,
    },
  ],
} as const;
