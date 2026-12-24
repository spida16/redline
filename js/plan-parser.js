// Turns the rows of an Excel file into days, parts and exercises. Does not touch the page.
export function cleanRows(rows) {
  // drop fully empty rows and trailing empty columns
  rows = rows.map(r => r.map(c => c == null ? '' : String(c).trim())).filter(r => r.some(c => c !== ''));
  let w = 0; rows.forEach(r => { for (let i = r.length - 1; i >= 0; i--) if (r[i] !== '') { w = Math.max(w, i + 1); break; } });
  return rows.map(r => { const o = r.slice(0, w); while (o.length < w) o.push(''); return o; });
}
/* ---------- Excel plan reader ----------
   Walks each sheet top to bottom and picks out:
   - exercise tables (a header row with an exercise column plus sets or reps), split into parts by title rows
   - other tables (weekly schedule, progression, exercise guide)
   Then a weekly schedule, if there is one, turns the parts into days. */
const COLS = {
  name: /exerc|cvi[cč]|movement|^\s*drill/i,
  sets: /^\s*(sets?|s[eé]rie)\b/i,
  reps: /^\s*(reps?|repetitions?|opak)/i,
  load: /load|intens|weight|v[aá]ha|z[aá]t[eě][žz]/i,
  rest: /^\s*(rest|pauza|odpoč)/i,
  easier: /easier|regress|lehč/i,
  harder: /harder|progression\b|těžš/i,
  cue: /coach|cue|explan|instruct|tip|note|pozn|vysv[eě]tl|techni/i,
  code: /^\s*(block|blok|#|no\.?)\s*$/i
};
const tidy = t => String(t || '').replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').replace(/\s+/g, ' ').trim();
const filled = r => r.filter(c => c !== '');
function headerMap(r) {
  const ni = r.findIndex(c => c.length < 30 && COLS.name.test(c));
  if (ni < 0) return null;
  const map = { name: ni };
  for (const k of ['sets', 'reps', 'load', 'rest', 'easier', 'harder', 'cue', 'code']) {
    const j = r.findIndex((c, x) => c && !Object.values(map).includes(x) && COLS[k].test(c));
    if (j >= 0) map[k] = j;
  }
  return map.sets != null || map.reps != null ? map : null;
}
function scanSheet(name, rows) {
  const out = { name, title: '', desc: '', sections: [], tables: [], notes: [] };
  let mode = null, map = null, sec = null, tbl = null, pending = '';
  const newSec = t => { sec = { name: tidy(t), items: [] }; out.sections.push(sec); };
  for (const r of rows) {
    const cells = filled(r), first = cells[0] || '';
    if (mode === 'notes') { out.notes.push(first.replace(/^[•\-*]\s*/, '')); continue; }
    const hm = headerMap(r);
    if (hm) {
      map = hm; mode = 'ex';
      if (pending) { newSec(pending); pending = ''; }
      continue;
    }
    if (mode === 'ex') {
      const g = k => map[k] != null ? (r[map[k]] || '') : '';
      const nm = g('name');
      if (nm && (g('sets') || g('reps') || g('load')) && !COLS.sets.test(g('sets')) && !COLS.reps.test(g('reps'))) {
        if (!sec) newSec('');
        const cc = map.code ?? (map.name > 0 && !Object.values(map).includes(0) ? 0 : null);
        const code = cc != null && r[cc].length <= 4 ? r[cc] : '';
        const it = { code, name: tidy(nm) };
        for (const k of ['sets', 'reps', 'load', 'rest', 'cue', 'easier', 'harder']) { const v = g(k); if (v && v !== '–' && v !== '-') it[k] = v; }
        sec.items.push(it);
        continue;
      }
      if (/^(notes?|pozn)/i.test(first) && cells.length === 1) { mode = 'notes'; continue; }
      if (/total|celkem/i.test(first)) continue;
      if (cells.length >= 2 && (COLS.sets.test(g('sets')) || COLS.reps.test(g('reps')) || (nm && !g('sets') && !g('reps') && cells.length >= 3))) {
        // header of some other table (e.g. a progression table) ends the exercise table
        const t = sec && !sec.items.length ? (out.sections.pop(), sec.name) : '';
        sec = null; mode = 'tbl'; tbl = { title: t, head: r, rows: [] }; out.tables.push(tbl);
        continue;
      }
      if (first) newSec(first); // a part title such as "WARM-UP" or "Strength A – Lower body"
      continue;
    }
    // outside exercise tables
    if (cells.length === 1) {
      if (!out.title) out.title = tidy(first);
      else if (!out.desc && !out.tables.length && first.length > 30) out.desc = tidy(first);
      else pending = first;
      mode = null;
      continue;
    }
    if (mode === 'tbl') { tbl.rows.push(r); continue; }
    tbl = { title: tidy(pending), head: r, rows: [] }; pending = ''; out.tables.push(tbl); mode = 'tbl';
  }
  out.sections = out.sections.filter(s => s.items.length);
  return out;
}
const colOf = (head, re) => head.findIndex(c => re.test(c));
const words = s => tidy(s).toLowerCase().replace(/[^\p{L}\p{N} ]/gu, ' ').split(' ').filter(w => w.length > 3);
function scheduleDays(sched, sections) {
  const h = sched.head, dc = colOf(h, /^\s*(day|den)\b/i), sc = colOf(h, /session|workout|training|trénink|plan|program/i);
  const durc = colOf(h, /duration|time|min|délka|čas/i), fc = colOf(h, /focus|note|goal|cíl|zaměř|pozn/i);
  const warm = sections.filter(s => /warm|zahř|rozcv/i.test(s.name));
  const cool = sections.filter(s => /cool|stretch|protaž/i.test(s.name) && !warm.includes(s));
  const days = [];
  for (const r of sched.rows) {
    const day = tidy(r[dc]), ses = tidy(r[sc]); if (!day) continue;
    const info = [durc >= 0 ? r[durc] : '', fc >= 0 ? r[fc] : ''].map(tidy).filter(x => x && x !== '–' && x !== '-').join(' · ');
    if (!ses || /^(rest|volno|odpoč)/i.test(ses)) { days.push({ name: day, title: ses || 'Rest', info, rest: true, sections: [], notes: [] }); continue; }
    // "Strength A or B" -> ["Strength A", "Strength B"]
    let opts = ses.replace(/\s*\/\s*(\S{1,2})$/, ' or $1').split(/\s+(?:or|nebo)\s+/i);
    opts = opts.map((o, i) => i && !/\s/.test(o) && /\s/.test(opts[0]) ? opts[0].replace(/\S+$/, o) : o);
    for (const o of opts) {
      const on = o.toLowerCase();
      let hit = sections.filter(s => s.name.toLowerCase().includes(on));
      if (!hit.length) {
        const ow = words(o), dn = day.toLowerCase();
        hit = sections.filter(s => s.name.toLowerCase().includes(dn) || words(s.name).some(w => ow.includes(w)));
      }
      const main = hit.filter(s => !warm.includes(s) && !cool.includes(s));
      const coolHit = hit.filter(s => cool.includes(s));
      let secs;
      if (main.length) secs = [...warm, ...main, ...cool];
      else if (coolHit.length) secs = [...warm, ...coolHit];
      else secs = [{ name: o, items: [{ code: '', name: o, sets: '1', reps: tidy(durc >= 0 ? r[durc] : ''), cue: fc >= 0 ? tidy(r[fc]) : '' }] }];
      days.push({ name: day, title: o, info, rest: false, sections: secs.map(s => ({ name: s.name, items: s.items.map(x => ({ ...x })) })), notes: [] });
    }
  }
  return days;
}
function tableNotes(t) {
  const h = t.head;
  return { title: t.title || 'Notes', lines: t.rows.map(r => {
    const parts = r.map((c, i) => c ? (i === r.findIndex(Boolean) ? (h[i] ? h[i] + ' ' : '') + c : (h[i] ? h[i] + ': ' : '') + c) : '').filter(Boolean);
    return tidy(parts.join(' · '));
  }).filter(Boolean) };
}
export function parsePlan(sheets) {
  const scans = sheets.map(s => scanSheet(s.name, s.rows));
  // exercise guide: a table with an exercise column and a how-to column, matched to exercises by name
  const guide = {};
  scans.forEach(sc => sc.tables.forEach(t => {
    const nc = colOf(t.head, COLS.name), hc = colOf(t.head, /how to|instruction|steps|postup|jak/i), ac = colOf(t.head, /mistake|avoid|chyb/i);
    if (nc < 0 || hc < 0) return;
    t.guide = true;
    t.rows.forEach(r => { if (r[nc]) guide[tidy(r[nc]).toLowerCase()] = { how: r[hc] || '', avoid: ac >= 0 ? r[ac] || '' : '' }; });
  }));
  const main = scans.filter(sc => sc.sections.length);
  if (!main.length) return null;
  let days = [], planNotes = [];
  for (const sc of main) {
    const sched = sc.tables.find(t => colOf(t.head, /^\s*(day|den)\b/i) >= 0 && colOf(t.head, /session|workout|training|trénink|plan|program/i) >= 0);
    if (sched && sc.sections.length > 1) {
      days.push(...scheduleDays(sched, sc.sections));
      sc.tables.filter(t => t !== sched && !t.guide && t.rows.length).forEach(t => planNotes.push(tableNotes(t)));
    } else {
      days.push({ name: sc.name, title: sc.title, info: '', rest: false, sections: sc.sections, notes: sc.notes });
    }
    if (sc.notes.length && sched) planNotes.push({ title: 'Notes', lines: sc.notes });
  }
  days.forEach(d => d.sections.forEach(s => s.items.forEach(it => { const g = guide[it.name.toLowerCase()]; if (g) { if (g.how) it.how = g.how; if (g.avoid) it.avoid = g.avoid; } })));
  return { days, planNotes, title: main[0].title, desc: main[0].desc };
}
