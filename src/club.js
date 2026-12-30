import faPoster from './fa.svg';
import cupPoster from './coppa.svg';
import './club.css';

import poster from './cortina.svg';

const tournaments = [{
  name: 'Oltre la cortina di ferro',
  path: '/oltre-la-cortina-di-ferro',
  poster,
  start: '2027-01-11',
  end: '2027-04-19',
  dates: '11 gennaio – 19 aprile',
  players: 14, divisions: 2, matches: 84,
  series: ['/serie-a', '/serie-b']
}, {
  name: 'Coppa Italia 1982',
  path: '/coppa-italia-1982',
  poster: cupPoster,
  status: 'In corso',
  dates: 'Fase a gironi · Partite libere',
  summary: '40 squadre · 8 gironi · 80 incontri nei gironi',
  series: []
}, {
  name: 'FA Cup 1982',
  path: '/fa-cup-1982',
  poster: faPoster,
  status: 'In programma',
  dates: '1981–82 · Third Round Proper',
  summary: '64 squadre · 32 incontri',
  series: []
}];

const today = new Intl.DateTimeFormat('sv-SE', {timeZone: 'Europe/Rome'}).format(new Date());
function tournamentCard(t) {
  const status = t.status ?? (today < t.start ? 'In programma' : today > t.end ? 'Concluso' : 'In corso');
  return `<article>
    <a class="poster" href="${t.path}" aria-label="Apri ${t.name}"><img src="${t.poster}" alt=""></a>
    <div class="info">
      <div class="status">${status}</div>
      <h2>${t.name}</h2>
      <p class="dates"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 11h18"/></svg>${t.dates}</p>
      <p class="stats">${t.summary ?? [t.players+" giocatori",t.divisions+" serie",t.matches+" incontri"].join(" · ")}</p>
      <div class="actions"><a class="enter" href="${t.path}">Entra nel torneo <span aria-hidden="true">→</span></a>
        ${t.series.map((url,i)=>`<a href="${url}">Serie ${String.fromCharCode(65+i)}</a>`).join('')}
      </div>
    </div>
  </article>`;
}

document.title = 'Subbuteo Club Brescia · Tornei';
document.querySelector('meta[name="theme-color"]').content = '#104892';
document.querySelector('meta[name="description"]').content = 'I tornei del Subbuteo Club Brescia. Partecipanti, calendari, risultati e classifiche.';
document.querySelector('#app').innerHTML = `
  <header><span class="crest" aria-hidden="true"></span><span>Subbuteo Club Brescia</span><strong>1982</strong></header>
  <main><h1>Tornei del club</h1>${tournaments.map(tournamentCard).join('')}</main>
  <footer>Subbuteo Club Brescia <span>1982</span></footer>`;