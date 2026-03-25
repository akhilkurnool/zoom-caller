import React from 'react';
import { createRoot } from 'react-dom/client';
import { CallPanel } from './CallPanel';

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <CallPanel />
  </React.StrictMode>
);
