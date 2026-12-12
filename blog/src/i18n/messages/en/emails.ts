import type { emails as es } from '@/i18n/messages/es/emails';

export const emails: typeof es = {
  layout: {
    blog: 'Blog',
    fallback: 'If the button does not work, copy this link into your browser:',
  },
  verify: {
    subject: 'Verify your email · Blog W',
    title: 'Confirm your email',
    body: 'Thanks for creating your account on the Lúmina W blog. Confirm this email is yours so you can sign in. The link expires in 24 hours.',
    cta: 'Verify email',
  },
  reset: {
    subject: 'Reset your password · Blog W',
    title: 'Reset your password',
    body: 'Someone asked to reset your account password. If it was you, use the button. The link expires in 1 hour. If it was not you, ignore this email: your password does not change.',
    cta: 'Choose a new password',
  },
  code: {
    subject: 'Your code to create a password · Blog W',
    title: 'Your verification code',
    intro: 'Use this code to create your account password. It expires in 10 minutes.',
    outro: 'If you did not ask for it, ignore this email: your account stays the same.',
  },
  reply: {
    subject: '{name} replied on the blog',
    title: 'You have a new reply',
    body: '{name} commented on “{post}”.',
    cta: 'View comment',
  },
  follow: {
    subject: '{name} started following you',
    title: 'You have a new follower',
    body: '{name} started following you on the blog.',
    cta: 'View profile',
  },
  favorite: {
    subject: '{name} saved your post',
    title: 'Someone saved your post',
    body: '{name} saved “{post}”.',
    cta: 'View post',
  },
  newsletter: {
    testPrefix: '[Test]',
    cta: 'Read the post',
    footer: 'You are receiving this email because you subscribed to the {brand} blog. {brand} · {location}.',
    unsubscribe: 'Unsubscribe',
    campaignName: 'Blog W · {title}',
  },
  api: {
    invalidEmail: 'Enter a valid email.',
    newsletterUnavailable: 'The newsletter is not available yet.',
    subscribeFailed: 'We could not subscribe you. Try again.',
  },
};
