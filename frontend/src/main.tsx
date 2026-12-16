const url = new URL(window.location.href);

if (url.searchParams.has("utm_source")) {
  url.searchParams.delete("utm_source");
  window.history.replaceState(
    {},
    "",
    url.pathname + url.search + url.hash
  );
}




import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.tsx'

import { ThemeProvider } from './context/ThemeContext'

import './styles/global.css'
import './styles/themes.css'
import './styles/auth.css'
import './styles/onboarding.css'
import './styles/dashboard.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ThemeProvider>
      <App />
    </ThemeProvider>
  </StrictMode>,
)