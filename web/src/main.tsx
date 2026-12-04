import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import favicon from '@lumina-w/w-ui/brands/lumina-w/icon-192.png';
import './styles/app.css';

document.querySelector<HTMLLinkElement>('link[rel=icon]')!.href = favicon;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
