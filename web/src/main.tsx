import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import appleTouchIcon from '@lumina-w/w-ui/brands/lumina-w/apple-touch-icon.png';
import favicon from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import './styles/app.css';

document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = favicon;
document.querySelector<HTMLLinkElement>('link[rel=apple-touch-icon]')!.href = appleTouchIcon;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
