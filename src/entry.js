import {startAccess} from './club-bar.js';
import './crest.css';

// Keep each dynamic import in its own function so Vite preloads only its CSS.
const club = () => import('./club.js');
const coppa = () => import('./coppa.js');
const fa = () => import('./fa.js');
const campionato = () => import('./main.js');

startAccess().then(() => {
  const path = location.pathname.replace(/\/+$/, '') || '/';
  const loadPage = path === '/' || path === '/index.html' ? club
    : path === '/coppa-italia-1982' ? coppa
    : path === '/fa-cup-1982' ? fa
    : campionato;
  return loadPage();
});
