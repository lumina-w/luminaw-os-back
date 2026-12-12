import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from '@/App';
import appleTouchIcon from '@luminaw/ui/brands/lumina-w/apple-touch-icon.png';
import favicon from '@luminaw/ui/brands/lumina-w/favicon.ico';
import '@/styles/app.css';

document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = favicon;
document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href = appleTouchIcon;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
