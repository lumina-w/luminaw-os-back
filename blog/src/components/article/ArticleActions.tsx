'use client';

import { useState } from 'react';

import {
  IconBookmark,
  IconBookmarkFill,
  IconCopy,
  IconFacebook,
  IconHeart,
  IconHeartFill,
  IconInstagram,
  IconLinkedin,
  IconShare,
  IconWhatsapp,
  IconXLogo,
} from '@/components/icons';
import { copyLink, nativeShare } from '@/components/article/share';
import { useToast } from '@/components/article/Toast';
import { useMenu } from '@/components/useMenu';
import { useViewer } from '@/components/ViewerProvider';
import { useT } from '@/i18n/client';

type Props = { postId: string; likes: number; title: string; url: string };

export function ArticleActions({ postId, likes, title, url }: Props) {
  const viewer = useViewer();
  const all = useT();
  const t = all.post.actions;
  const newTab = all.common.newTab;
  const { show, toast } = useToast();
  const isLiked = viewer.likes.has(postId);
  const isBookmarked = viewer.bookmarks.has(postId);
  // `likes` viene del server e incluye el like propio si ya existía.
  const [initiallyLiked] = useState(() => viewer.likes.has(postId));
  const share = useMenu();
  const likeCount = likes - (initiallyLiked ? 1 : 0) + (isLiked ? 1 : 0);

  const encodedTitle = encodeURIComponent(title);
  const encodedUrl = encodeURIComponent(url);
  const shareLinks = [
    { label: 'WhatsApp', Icon: IconWhatsapp, href: `https://wa.me/?text=${encodedTitle}%20${encodedUrl}` },
    { label: 'Facebook', Icon: IconFacebook, href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}` },
    { label: 'X', Icon: IconXLogo, href: `https://x.com/intent/post?text=${encodedTitle}&url=${encodedUrl}` },
    { label: 'LinkedIn', Icon: IconLinkedin, href: `https://www.linkedin.com/sharing/share-offsite/?url=${encodedUrl}` },
  ];

  async function shareInstagram() {
    const result = await nativeShare({ title, url });
    if (result === 'unsupported') {
      show((await copyLink(url)) ? t.linkCopiedInstagram : t.copyFailed);
    }
    share.close();
  }

  async function copy() {
    show((await copyLink(url)) ? t.linkCopied : t.copyFailed);
    share.close();
  }

  return (
    <div className="article__actions">
      <button
        className={`icon-btn ${isLiked ? 'active' : ''}`}
        onClick={() => viewer.toggleLike(postId)}
        aria-label={t.like}
        aria-pressed={isLiked}
      >
        {isLiked ? <IconHeartFill size={14} /> : <IconHeart size={14} />}
        <span className="icon-btn__count">{likeCount}</span>
      </button>
      <button
        className={`icon-btn ${isBookmarked ? 'active' : ''}`}
        onClick={() => viewer.toggleBookmark(postId)}
        aria-label={isBookmarked ? t.unsave : t.save}
        aria-pressed={isBookmarked}
      >
        {isBookmarked ? <IconBookmarkFill size={14} /> : <IconBookmark size={14} />}
      </button>
      <div className="article__share" ref={share.rootRef} onKeyDown={share.onKeyDown}>
        <button
          ref={share.triggerRef}
          className="icon-btn"
          onClick={() => share.setOpen((open) => !open)}
          aria-label={t.share}
          aria-expanded={share.open}
          aria-haspopup="menu"
          aria-controls="article-share-menu"
        >
          <IconShare size={14} />
        </button>
        {share.open && (
          <div className="article__share-menu" id="article-share-menu" role="menu" aria-label={t.shareMenu}>
            {shareLinks.map(({ label, Icon, href }) => (
              <a key={label} href={href} target="_blank" rel="noopener noreferrer" role="menuitem" onClick={() => share.close()}>
                <Icon size={15} /> {label}
                <span className="sr-only"> ({newTab})</span>
              </a>
            ))}
            <button type="button" role="menuitem" onClick={shareInstagram}>
              <IconInstagram size={15} /> Instagram
            </button>
            <button type="button" role="menuitem" onClick={copy}>
              <IconCopy size={15} /> {t.copyLink}
            </button>
          </div>
        )}
      </div>
      {toast}
    </div>
  );
}
