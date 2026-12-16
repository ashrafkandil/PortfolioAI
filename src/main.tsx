import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App';
import Entrance from './components/Entrance';

// The page itself never scrolls, so there is nothing meaningful for the browser
// to restore — and left on its own it re-applies the old offset to the inner
// scroll region after the app has already reset it to the top of the view.
if ('scrollRestoration' in history) {
  history.scrollRestoration = 'manual';
}

const isEntrance = window.location.pathname === '/' || window.location.pathname === '/index.html';
document.body.classList.toggle('entrance-mode', isEntrance);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isEntrance ? <Entrance /> : <App />}
  </StrictMode>
);
