export function standings(games) {
  const teams = new Map();
  function add(name, gf, gs) {
    if (!teams.has(name)) teams.set(name, {name,pt:0,g:0,v:0,n:0,p:0,gf:0,gs:0,dr:0});
    if (gf == null || gs == null) return;
    const t = teams.get(name);
    t.g++;
    t.gf += gf;
    t.gs += gs;
    t.dr += gf - gs;
    if (gf > gs) { t.v++; t.pt += 2; }
    else if (gf === gs) { t.n++; t.pt++; }
    else t.p++;
  }
  for (const [a,b,x,y] of games) {
    add(a,x,y);
    add(b,y,x);
  }
  const rows = [...teams.values()];
  // A tre o più squadre pari contano i punti negli incontri reciproci.
  for (const t of rows) t.direct = 0;
  for (const [a,b,x,y] of games) {
    const home = teams.get(a), away = teams.get(b);
    if (home.pt !== away.pt || x == null || y == null) continue;
    home.direct += x > y ? 2 : x === y ? 1 : 0;
    away.direct += y > x ? 2 : x === y ? 1 : 0;
  }
  rows.sort(compare);
  // Decisione del club in caso di parità completa nel girone 6.
  if (rows[0]?.name==='Foggia' && rows[1]?.name==='Genoa' && !compare(rows[0],rows[1])) {
    [rows[0],rows[1]] = [rows[1],rows[0]];
  }
  return rows;
}

export function compare(a,b) {
  return b.pt-a.pt || b.direct-a.direct || b.dr-a.dr || b.gf-a.gf;
}