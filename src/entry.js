import {startAccess} from './club-bar.js';
import './crest.css';
startAccess().then(()=>{
const path = location.pathname.replace(/\/+$/, '') || '/';
if (path === '/' || path === '/index.html') {
  import('./club.js');
} else if (path === '/coppa-italia-1982') {
  import('./coppa.js');
} else if (path === '/fa-cup-1982') {
  import('./fa.js');
} else {
  import('./main.js');
}
});
