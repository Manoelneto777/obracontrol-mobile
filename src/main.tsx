import React from 'react';
import { createRoot } from 'react-dom/client';

import '@fontsource-variable/bricolage-grotesque';
import '@fontsource-variable/dm-sans';

import App from './App';

const container = document.getElementById('root');
const root = createRoot(container!);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
