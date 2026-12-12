import type { notifications as es } from '@/i18n/messages/es/notifications';

export const notifications: typeof es = {
  postPending: '{name} submitted “{title}” for review.',
  postApproved: 'Your post “{title}” was approved and is now published.',
  postRejected: 'Your post “{title}” was sent back.',
  postRejectedNote: ' Note: {note}',
  commentPending: 'A comment by {name} on “{title}” is waiting for review.',
  commentApproved: 'Your comment on “{title}” was approved and is now published.',
  commentRejected: 'Your comment on “{title}” was not published.',
  reply: '{name} replied to your comment on “{title}”.',
  comment: '{name} commented on “{title}”.',
  follow: '{name} started following you.',
  like: '{name} liked “{title}”.',
  favorite: '{name} saved “{title}”.',
};
