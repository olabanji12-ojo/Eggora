import '@fontsource/plus-jakarta-sans/400.css';
import '@fontsource/plus-jakarta-sans/500.css';
import '@fontsource/plus-jakarta-sans/600.css';
import '@fontsource/plus-jakarta-sans/700.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { AdminPage } from './admin/AdminPage';
import './styles.css';

const pathname = window.location.pathname.toLowerCase();
const hash = window.location.hash.toLowerCase();
const isAdminRoute =
  pathname === '/admin' || pathname.startsWith('/admin/') || hash === '#/admin';

createRoot(document.getElementById('root')!).render(
  <StrictMode>{isAdminRoute ? <AdminPage /> : <App />}</StrictMode>,
);
