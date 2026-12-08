/* Premier Mix — interface. */
{
'use strict';
const D = window.PM_DATA, AU = window.PM_AUDIO;
const $ = s => document.querySelector(s), $$ = s => Array.from(document.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = AU.fmt;
let app = $('#app');
let cleanup = [];
function toast(t){ const e = $('#toast'); e.textContent = t; e.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => e.classList.remove('on'), 2600); }
function modal(html){ $('#mbody').innerHTML = html; $('#modal').hidden = false; const f = $('#mbody').querySelector('button,input,select'); f && f.focus(); }
function closeModal(){ $('#modal').hidden = true; $('#mbody').innerHTML = ''; }
$('#modal').addEventListener('click', e => { if (e.target.id === 'modal' && !$('#mbody [data-lock]')) closeModal(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('#modal').hidden && !$('#mbody [data-lock]')) closeModal(); });
const STANDALONE = !(window.claude && window.claude.use);
function saveLocal(filename, data){ const blob = data instanceof Blob ? data : new Blob([data], {type: filename.endsWith('.html') ? 'text/html' : 'application/octet-stream'}); const u = URL.createObjectURL(blob); const a = document.createElement('a'); a.href = u; a.download = filename; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); }
const cap = name => (window.claude && window.claude.use) ? window.claude.use(name).catch(() => null) : Promise.resolve(null);

/* ================= état ================= */
const DEF = {v:1, name:'', setup:null, lv:0, step:{0:0,1:0,2:0,3:0,4:0}, done:{0:[],1:[],2:[],3:[],4:[]}, tests:{}, passed:{}, badges:{}, stats:{ear:0, earOk:0, previews:0, deckSec:0, sets:0, exports:0}, defis:{}, sel:{a:null,b:null}, project:null, upd:0};
let S = JSON.parse(JSON.stringify(DEF));
try { const raw = JSON.parse(localStorage.getItem('pm_state') || 'null'); if (raw && raw.v === 1) S = {...S, ...raw, stats:{...DEF.stats, ...(raw.stats||{})}}; } catch(e){}
let DB = null, UID = null, dbTimer = null, dbBusy = false;
function save(){ S.upd = Date.now(); try { localStorage.setItem('pm_state', JSON.stringify(S)); } catch(e){} clearTimeout(dbTimer); dbTimer = setTimeout(pushDb, 1500); }
async function pushDb(){ if (!DB || !UID || dbBusy) return; dbBusy = true; try { const {project, ...rest} = S; await DB.doc('data/users/' + UID + '/progress').set(JSON.parse(JSON.stringify(rest))); } catch(e){} dbBusy = false; }
(async () => {
  const [db, user] = await Promise.all([cap('db'), cap('user')]);
  if (!db || !user) return;
  try { UID = await user.id(); } catch(e){ UID = null; }
  if (!UID) return; DB = db;
  try { const snap = await db.doc('data/users/' + UID + '/progress').get();
    if (snap.exists){ const r = snap.data(); if (r && r.v === 1 && (r.upd||0) > (S.upd||0)){ S = {...S, ...r, project: S.project}; try { localStorage.setItem('pm_state', JSON.stringify(S)); } catch(e){} route(); } }
    else pushDb();
  } catch(e){}
})();
function badge(id){ if (S.badges[id]) return; S.badges[id] = Date.now(); save(); const b = D.BADGES.find(x => x[0] === id); if (b) toast('Badge débloqué : ' + b[1]); }
const lib = () => AU.lib();
const tracks = () => Object.values(lib()).sort((a,b) => (A(a).bpm - A(b).bpm));
const A = t => AU.A(t);
const hasBuf = id => AU.buffers.has(id);
const isMan = id => !!(lib()[id] && lib()[id].manual);
const needsReload = () => Object.values(lib()).some(t => !t.manual && !hasBuf(t.id));
const CLASSIC = {'C':'8B','G':'9B','D':'10B','A':'11B','E':'12B','B':'1B','F#':'2B','GB':'2B','DB':'3B','C#':'3B','AB':'4B','G#':'4B','EB':'5B','D#':'5B','BB':'6B','A#':'6B','F':'7B',
 'AM':'8A','EM':'9A','BM':'10A','F#M':'11A','GBM':'11A','C#M':'12A','DBM':'12A','G#M':'1A','ABM':'1A','D#M':'2A','EBM':'2A','BBM':'3A','A#M':'3A','FM':'4A','CM':'5A','GM':'6A','DM':'7A'};
function toCam(k){ if (!k) return ''; k = String(k).trim().replace(/♯/g,'#').replace(/♭/g,'b'); let m = /^(\d{1,2})\s*([ABab])$/.exec(k); if (m && +m[1] >= 1 && +m[1] <= 12) return +m[1] + m[2].toUpperCase();
  m = /^([A-Ga-g])([#b]?)\s*(m|min|minor|mineur)?$/i.exec(k); if (!m) return ''; return CLASSIC[(m[1] + m[2]).toUpperCase() + (m[3] ? 'M' : '')] || ''; }
function parseLine(line){
  const parts = line.split(/\t|;|\|/).map(x => x.trim()).filter(Boolean); let bpm = null, cam = '', dur = 0, rest = [];
  (parts.length > 1 ? parts : line.split(/\s+-\s+|,/).map(x => x.trim())).forEach(p => {
    const c = toCam(p); if (!cam && c){ cam = c; return; }
    const d = /^(\d{1,2}):(\d{2})$/.exec(p); if (d && !dur){ dur = +d[1]*60 + +d[2]; return; }
    const n = parseFloat(p.replace(',', '.')); if (!bpm && /^\d{2,3}([.,]\d+)?(\s*bpm)?$/i.test(p) && n >= 60 && n <= 200){ bpm = n; return; }
    rest.push(p); });
  return {name: rest.join(' - '), bpm, cam, dur};
}

/* ================= routes ================= */
const SEC = {
  learn:[['parcours','Parcours'],['oreille','Oreille'],['defi','Défi de la semaine']],
  tools:[['compatibles','Trouve la suite'],['bibliotheque','Bibliothèque'],['mixer','Mixer 2 sons'],['set','Préparer un set']],
  create:[['platines','Platines virtuelles'],['studio','Studio']],
  help:[['depannage','Dépannage'],['glossaire','Glossaire'],['fiches','Fiches de révision'],['apropos','À propos']],
  me:[['profil','Profil']]
};
const SEC_OF = {}; Object.entries(SEC).forEach(([s, l]) => l.forEach(([r]) => SEC_OF[r] = s));
const VIEWS = {};
function route(){
  cleanup.forEach(f => { try { f(); } catch(e){} }); cleanup = [];
  AU.stopPreview && AU.stopPreview();
  let r = location.hash.slice(1); if (!VIEWS[r]) r = 'parcours';
  const sec = SEC_OF[r];
  $$('#mainnav a').forEach(a => a.classList.toggle('on', a.dataset.sec === sec));
  $('#subnav').innerHTML = sec === 'me' ? '' : SEC[sec].map(([id, n]) => `<a href="#${id}" class="${id === r ? 'on' : ''}">${n}</a>`).join('');
  $('#bar').hidden = r !== 'parcours';
  const fresh = app.cloneNode(false); app.replaceWith(fresh); app = fresh; window.scrollTo(0, 0);
  VIEWS[r]();
  if (!S.setup) onboarding();
}
addEventListener('hashchange', route);

/* ================= dessin du FLX4 ================= */
function flxSVG(){
  const knob = (c,x,y,r=15) => `<g data-c="${c}"><circle class="ring" cx="${x}" cy="${y}" r="${r+9}"/><circle class="s" cx="${x}" cy="${y}" r="${r}" fill="#2a2e36" stroke="#4a505c" stroke-width="2"/><line class="f" x1="${x}" y1="${y}" x2="${x}" y2="${y-r+3}" stroke="#cfd3da" stroke-width="3"/></g>`;
  const btn = (c,x,y,w,h,col='#454a55') => `<g data-c="${c}"><rect class="ring" x="${x-7}" y="${y-7}" width="${w+14}" height="${h+14}" rx="9"/><rect class="s" x="${x}" y="${y}" width="${w}" height="${h}" rx="5" fill="#2a2d35" stroke="${col}" stroke-width="2"/></g>`;
  let g = `<rect x="8" y="8" width="984" height="454" rx="30" fill="#121317" stroke="#3a3f49" stroke-width="2"/><rect x="405" y="22" width="190" height="430" rx="14" fill="#16181d" stroke="#2c3038"/>`;
  [[1,215,'#3cc4ff',372,58],[2,785,'#ff8a3d',942,628]].forEach(([n,cx,col,tx,px]) => {
    g += `<g data-c="jog${n}"><circle class="ring" cx="${cx}" cy="205" r="128"/><circle class="s" cx="${cx}" cy="205" r="118" fill="#1b1d22" stroke="#3a3f49" stroke-width="3"/><circle cx="${cx}" cy="205" r="92" fill="#23262d"/><circle cx="${cx}" cy="205" r="30" fill="#15161a" stroke="${col}" stroke-width="2"/></g>`;
    g += `<g data-c="pads${n}"><rect class="ring" x="${cx-86}" y="322" width="182" height="92" rx="9"/>`; for (let i=0;i<8;i++){ const x = cx-78+(i%4)*42, y = 330+Math.floor(i/4)*42; g += `<rect class="s" x="${x}" y="${y}" width="36" height="34" rx="5" fill="#2a2d35" stroke="#454a55" stroke-width="2"/>`; } g += '</g>';
    g += `<g data-c="tempo${n}"><rect class="ring" x="${tx-17}" y="112" width="34" height="231" rx="12"/><rect class="s" x="${tx-9}" y="120" width="18" height="215" rx="9" fill="#0b0c0f" stroke="#3a3f49" stroke-width="2"/><rect class="f" x="${tx-17}" y="215" width="34" height="18" rx="4" fill="#cfd3da"/></g>`;
    g += btn('sync'+n, tx-22, 70, 44, 24);
    g += `<g data-c="cue${n}"><circle class="ring" cx="${px}" cy="362" r="31"/><circle class="s" cx="${px}" cy="362" r="22" fill="#26292f" stroke="#e8a33d" stroke-width="3"/><text x="${px}" y="367" fill="#e8a33d" font-size="13" font-weight="700" text-anchor="middle" font-family="Inter">CUE</text></g>`;
    g += `<g data-c="play${n}"><circle class="ring" cx="${px}" cy="418" r="31"/><circle class="s" cx="${px}" cy="418" r="22" fill="#26292f" stroke="#4fdc7c" stroke-width="3"/><path d="M${px-6} 408l14 10-14 10z" fill="#4fdc7c"/></g>`;
    g += btn('loop'+n, cx-150, 40, 86, 24);
    g += `<text x="${cx}" y="447" fill="${col}" font-size="18" font-weight="700" text-anchor="middle" font-family="Inter">${n===1?'GAUCHE':'DROITE'}</text>`;
  });
  g += btn('fx',720,34,190,34);
  g += knob('browse',500,52,18) + btn('load1',426,40,34,22) + btn('load2',540,40,34,22) + btn('smart',470,88,60,20,'#e6ff3a');
  [[1,455],[2,545]].forEach(([n,x]) => { g += knob('trim'+n,x,128)+knob('hi'+n,x,168)+knob('mid'+n,x,208)+knob('low'+n,x,248)+knob('cfx'+n,x,290)+btn('hp'+n,x-16,315,32,18)+`<g data-c="fader${n}"><rect class="ring" x="${x-20}" y="338" width="40" height="78" rx="8"/><rect class="s" x="${x-4}" y="344" width="8" height="66" rx="4" fill="#0b0c0f" stroke="#3a3f49"/><rect class="f" x="${x-14}" y="354" width="28" height="14" rx="3" fill="#cfd3da"/></g>`; });
  g += knob('master',500,140,12) + knob('hpmix',500,200,12);
  g += `<g data-c="xf"><rect class="ring" x="438" y="424" width="124" height="32" rx="8"/><rect class="s" x="445" y="436" width="110" height="8" rx="4" fill="#0b0c0f" stroke="#3a3f49"/><rect class="f" x="491" y="428" width="18" height="24" rx="3" fill="#cfd3da"/></g>`;
  return `<svg viewBox="0 0 1000 470" role="img" aria-label="Le DDJ-FLX4 vu de dessus. Les commandes à utiliser sont allumées en jaune.">${g}</svg>`;
}
function mountFLX(el, lit, infoEl){
  el.innerHTML = flxSVG(); const svg = el.querySelector('svg');
  const light = list => { svg.classList.toggle('focus', list.length > 0); svg.querySelectorAll('g[data-c]').forEach(e => e.classList.toggle('on', list.includes(e.dataset.c))); };
  light(lit || []);
  svg.addEventListener('click', e => { const g = e.target.closest('g[data-c]'); if (!g || !infoEl) return; const c = g.dataset.c; const k = c.replace(/\d$/, ''); infoEl.innerHTML = `<b class="y">${esc(D.NAMES[c] || c)}</b> : ${esc(D.CONTROL_INFO[k] || '')}`; });
  return light;
}

/* ================= schémas ================= */
const X = {
  blocks: () => `<div class="blocks">${'<div><i></i><i></i><i></i><i></i></div>'.repeat(8)}</div><p class="cap">8 cases de 4 temps = 32 temps. La case jaune = le début du bloc : c'est là qu'on agit.</p>`,
  wheel: () => `<div class="keys"><span class="ok">7A</span><span class="me">8A</span><span class="ok">9A</span><span class="ok">8B</span><span>3A</span></div><p class="cap">Ton morceau est en 8A : les cases claires vont avec. 3A non.</p>`,
  wave: () => `<svg viewBox="0 0 320 90" style="width:100%;height:auto;display:block;background:#23262d;border-radius:8px"><g fill="#3cc4ff">${Array.from({length:32},(_,i)=>`<rect x="${8+i*9.6}" y="${i%4===0?14:30}" width="5" height="${i%4===0?24:10}" rx="2"/>`).join('')}</g><g fill="#ff8a3d">${Array.from({length:32},(_,i)=>`<rect x="${8+i*9.6}" y="${i%4===0?50:58}" width="5" height="${i%4===0?24:10}" rx="2"/>`).join('')}</g><line x1="160" y1="4" x2="160" y2="86" stroke="#e6ff3a" stroke-width="2"/></svg><p class="cap">Deux formes d'onde l'une sur l'autre : les gros pics (les « boum ») tombent en face.</p>`,
  struct: () => { const p = [['Intro',16,'#3a3f4a'],['Groove',32,'#3cc4ff'],['Break',16,'#6a5fd8'],['Montée',8,'#ff8a3d'],['Drop',32,'#e6ff3a'],['Outro',16,'#3a3f4a']]; return `<div class="struct">${p.map(([n,b,c]) => `<div style="flex:${b}"><i style="background:${c}"></i><span>${n}</span></div>`).join('')}</div><p class="cap">Plan typique d'une house en version extended, en mesures.</p>`; },
  phrase2: () => { const row = (lab, cls, from, n, c1, c2, l1, l2) => `<div style="display:grid;grid-template-columns:70px repeat(24,minmax(0,1fr));gap:2px;margin-bottom:3px"><span class="${cls}" style="font-size:13px">${lab}</span>${Array.from({length:24},(_,i) => i < from || i >= from + n ? '<i style="height:22px;background:#22252c;border-radius:2px;display:block"></i>' : `<i style="height:22px;border-radius:2px;display:block;background:${i < from + n/2 ? c1 : c2}"></i>`).join('')}</div>`;
    return `<div class="scroll"><div style="min-width:420px">${row('A','ka',0,24,'#3cc4ff','#1f5d78')}${row('B','kb',8,16,'#7a4a2a','#ff8a3d')}</div></div><p class="cap">L'outro de A (foncé) dure 16 mesures, l'intro de B aussi : B part au début de l'outro de A, son drop (orange vif) tombe quand A finit.</p>`; }
};

/* ================= onboarding ================= */
function onboarding(){
  let o = {name: S.name || '', setup: 'casque', lv: 0};
  const draw = () => modal(`<div data-lock>
   <h2 id="mtitle">Bienvenue dans Premier Mix</h2>
   <p class="mute" style="margin-top:6px">Trois questions et on démarre. Tu pourras tout changer dans Profil.</p>
   <label class="f" style="margin-top:14px">Ton prénom (facultatif)<input id="obName" value="${esc(o.name)}" autocomplete="given-name"></label>
   <h3 style="margin-top:16px">Comment entends-tu la musique ?</h3>
   <div class="opts">
    <button data-s="casque" class="${o.setup==='casque'?'on':''}"><b>Enceintes derrière + casque devant</b><small>Je peux pré-écouter le morceau suivant au casque.</small></button>
    <button data-s="nocasque" class="${o.setup==='nocasque'?'on':''}"><b>Une enceinte branchée dans la prise casque</b><small>Pas de pré-écoute : tout ce que je fais s'entend.</small></button>
   </div>
   <h3>Où en es-tu ?</h3>
   <div class="opts">
    ${[[0,'Je n\'ai jamais touché un contrôleur','On commence au niveau 0, le premier jour.'],[1,'J\'ai branché et joué des morceaux','Niveau 1 : la première transition.'],[2,'Je fais déjà des transitions simples','Niveau 2 : hot cues, filtre, écho.'],[3,'Je mixe régulièrement','Niveau 3 : sans SYNC, drops, sets.']].map(([v,t,s]) => `<button data-l="${v}" class="${o.lv===v?'on':''}"><b>${t}</b><small>${s}</small></button>`).join('')}
   </div>
   <button class="pri" id="obGo" style="width:100%">C'est parti</button></div>`);
  draw();
  $('#mbody').addEventListener('click', function h(e){
    const b = e.target.closest('button'); if (!b) return;
    o.name = ($('#obName') || {}).value || o.name;
    if (b.dataset.s){ o.setup = b.dataset.s; draw(); }
    else if (b.dataset.l){ o.lv = +b.dataset.l; draw(); }
    else if (b.id === 'obGo'){ S.name = o.name.trim().slice(0, 40); S.setup = o.setup; S.lv = o.lv; for (let i = 0; i < o.lv; i++){ S.passed[i] = true; } save(); $('#mbody').removeEventListener('click', h); closeModal(); location.hash = '#parcours'; route(); }
  });
}

/* ================= PARCOURS ================= */
VIEWS.parcours = () => {
  const L = D.LEVELS;
  app.innerHTML = `<section class="view">
   <div class="vhead"><div><h1>${S.name ? 'Salut ' + esc(S.name) + ', on' : 'On'} avance pas à pas</h1><p>Un geste par écran. Le bouton à toucher s'allume en jaune. Clique n'importe quelle commande du dessin pour savoir à quoi elle sert.</p></div></div>
   <div class="lvls" id="lvls"></div>
   <div class="dots" id="dots"></div>
   <div id="lessonBox"></div>
  </section>`;
  const render = () => {
    const lv = S.lv, Lv = L[lv], i = S.step[lv] ?? 0, isTest = i >= Lv.steps.length;
    $('#lvls').innerHTML = L.map(l => `<button data-lv="${l.id}" class="${l.id===lv?'on':''}"><small>${l.short}</small>${l.name}${S.passed[l.id] ? '<span class="tick">Validé</span>' : `<small>${(S.done[l.id]||[]).length}/${l.steps.length}</small>`}</button>`).join('');
    $('#dots').innerHTML = Lv.steps.map((_,k) => `<button data-k="${k}" class="${k===i?'cur':''} ${(S.done[lv]||[]).includes(k)?'done':''}" aria-label="Étape ${k+1}">${k+1}</button>`).join('') + `<button class="test ${isTest?'cur':''}" data-k="${Lv.steps.length}">Test</button>`;
    if (isTest){
      const t = S.tests[lv] || [];
      $('#lessonBox').innerHTML = `<div class="lesson"><div class="ctl" id="flx"></div><div>
        <div class="count">${esc(Lv.name)} · test de passage</div><h1 style="margin:6px 0 12px">Valide le niveau ${lv}</h1>
        <p class="do">${esc(Lv.goal)}</p>
        <div class="testbox">${Lv.test.map((x,k) => `<label><input type="checkbox" data-t="${k}" ${t[k]?'checked':''}><span>${esc(x)}</span></label>`).join('')}
        <button class="pri" id="valid" style="margin-top:10px" ${Lv.test.every((_,k)=>t[k]) ? '' : 'disabled'}>${S.passed[lv] ? 'Niveau validé' : 'Valider le niveau'}</button></div>
        <p class="why">Sois honnête : coche seulement ce que tu as vraiment réussi, sur ton FLX4.</p></div></div>`;
      mountFLX($('#flx'), []);
      $('#valid').addEventListener('click', () => { S.passed[lv] = true; badge('niv' + lv); if (lv < 4){ S.lv = lv + 1; } save(); render(); });
    } else {
      const st = Lv.steps[i]; const lines = (S.setup === 'nocasque' && st.dn) ? st.dn : st.d;
      $('#lessonBox').innerHTML = `<div class="lesson"><div><div class="ctl" id="flx"></div><div class="pills">${st.c.map(c => `<span>${esc(D.NAMES[c]||c)}</span>`).join('')}</div><div class="ctlinfo" id="cinfo"></div></div>
       <div><div class="count">${esc(Lv.name)} · étape ${i+1} sur ${Lv.steps.length}</div>
       <h1 style="margin:6px 0 14px">${esc(st.t)}</h1>
       ${S.setup === 'nocasque' && st.dn ? '<div class="setupnote">Adapté à ton installation : enceinte sur la prise casque.</div>' : ''}
       ${lines.map(p => `<p class="do">${p}</p>`).join('')}
       ${st.x ? `<div style="margin-top:14px">${X[st.x]()}</div>` : ''}
       <p class="why">${esc(st.w)}</p></div></div>`;
      mountFLX($('#flx'), st.c, $('#cinfo'));
    }
    $('#prev').disabled = lv === 0 && i === 0;
    $('#next').textContent = isTest ? (lv < 4 ? 'Niveau suivant →' : 'Terminé') : (st_fin(Lv, i) ? 'Passer le test →' : 'C\'est fait, suivant →');
  };
  const st_fin = (Lv, i) => i === Lv.steps.length - 1;
  const go = d => { const lv = S.lv, Lv = L[lv]; let i = S.step[lv] ?? 0;
    if (d > 0){ if (i < Lv.steps.length){ if (!S.done[lv].includes(i)) S.done[lv].push(i); i++; if (lv === 0 && i === Lv.steps.length) {} } else if (lv < 4){ S.lv = lv + 1; save(); render(); scrollTo({top:0,behavior:'smooth'}); return; } }
    else { if (i > 0) i--; else if (lv > 0){ S.lv = lv - 1; save(); render(); return; } }
    S.step[lv] = i; save(); render(); scrollTo({top:0,behavior:'smooth'}); };
  $('#lessonBox').addEventListener('change', e => { const k = e.target.dataset.t; if (k == null) return; const lv = S.lv; S.tests[lv] = S.tests[lv] || []; S.tests[lv][k] = e.target.checked; save(); render(); });
  $('#lvls').addEventListener('click', e => { const b = e.target.closest('button'); if (b){ S.lv = +b.dataset.lv; save(); render(); } });
  $('#dots').addEventListener('click', e => { const b = e.target.closest('button'); if (b){ S.step[S.lv] = +b.dataset.k; save(); render(); } });
  const n = () => go(1), p = () => go(-1);
  $('#next').onclick = n; $('#prev').onclick = p;
  const key = e => { if (e.target.closest('input,select,textarea') || !$('#modal').hidden) return; if (e.key === 'ArrowRight') go(1); if (e.key === 'ArrowLeft') go(-1); };
  document.addEventListener('keydown', key); cleanup.push(() => document.removeEventListener('keydown', key));
  render();
};

/* ================= OREILLE ================= */
VIEWS.oreille = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Entraîne ton oreille</h1><p>Quatre exercices courts, avec ou sans FLX4. Mets un casque ou monte un peu le son.</p></div><div class="chip hot">${S.stats.earOk} réussis</div></div>
  <div class="grid2">
   <div class="card ex"><h2>Tape le tempo</h2><p class="mute">Un rythme démarre. Tape sur le bouton (ou la barre espace) sur chaque « boum ». Au bout de 8 tapes, on compare.</p><button class="pri" id="e1go">Lancer</button><button class="tap" id="e1tap" disabled>Tape</button><div class="res" id="e1res"></div></div>
   <div class="card ex"><h2>Anticipe le bloc</h2><p class="mute">La musique démarre au milieu d'un bloc de 8 mesures. Compte, et clique pile quand le nouveau bloc commence (gros changement).</p><div class="lights" id="e2l">${'<i></i>'.repeat(8)}</div><button class="pri" id="e2go">Lancer</button><button class="tap" id="e2tap" disabled>Maintenant !</button><div class="res" id="e2res"></div></div>
   <div class="card ex"><h2>Calés ou pas ?</h2><p class="mute">Deux grosses caisses jouent ensemble : une grave (A), une plus aiguë (B). Sont-elles calées ?</p><button class="pri" id="e3go">Écouter</button><div class="row"><button data-a="0" disabled>Calées</button><button data-a="-1" disabled>B en avance</button><button data-a="1" disabled>B en retard</button></div><div class="res" id="e3res"></div></div>
   <div class="card ex"><h2>Une ou deux basses ?</h2><p class="mute">Écoute la boucle. Y a-t-il une seule ligne de basse, ou deux qui se marchent dessus ?</p><button class="pri" id="e4go">Écouter</button><div class="row"><button data-b="1" disabled>Une seule</button><button data-b="2" disabled>Deux basses</button></div><div class="res" id="e4res"></div></div>
  </div></section>`;
  const syn = AU.synth; const win = ok => { S.stats.ear++; if (ok) S.stats.earOk++; if (S.stats.earOk >= 10) badge('ear10'); save(); };
  cleanup.push(() => AU.exStop());
  // 1 tempo
  let taps = [], e1bpm = 0, e1on = false;
  $('#e1go').onclick = () => { const c = AU.ac(), bus = AU.exBus(); e1bpm = 92 + Math.round(Math.random()*38); const b = 60/e1bpm, t0 = c.currentTime + 0.2;
    for (let i = 0; i < 28; i++){ syn.kick(t0 + i*b, 0.9, bus); syn.hat(t0 + i*b + b/2, 0.15, bus); if (i % 4 === 1 || i % 4 === 3) syn.clap(t0 + i*b, 0.3, bus); }
    taps = []; e1on = true; $('#e1tap').disabled = false; $('#e1res').textContent = 'Tape sur chaque « boum »…'; };
  const tap1 = () => { if (!e1on) return; taps.push(performance.now()); $('#e1tap').textContent = 'Tape (' + taps.length + '/8)';
    if (taps.length >= 8){ e1on = false; $('#e1tap').disabled = true; $('#e1tap').textContent = 'Tape'; const iv = taps.slice(1).map((t,i) => t - taps[i]).sort((a,b)=>a-b); const med = iv[Math.floor(iv.length/2)]; const got = 60000/med; const ok = Math.abs(got - e1bpm) <= 3;
      $('#e1res').innerHTML = `Tu as tapé à <b>${got.toFixed(0)} BPM</b>, le rythme était à <b>${e1bpm} BPM</b>. ${ok ? '<span class="y">Bravo, c\'est juste.</span>' : 'Écart de ' + Math.abs(got-e1bpm).toFixed(0) + ' BPM : réessaie en écoutant la grosse caisse.'}`; win(ok); setTimeout(() => AU.exStop(), 300); } };
  $('#e1tap').onclick = tap1;
  const key = e => { if (e.code === 'Space' && e1on){ e.preventDefault(); tap1(); } }; document.addEventListener('keydown', key); cleanup.push(() => document.removeEventListener('keydown', key));
  // 2 bloc
  let e2target = 0, e2on = false, e2iv = null;
  $('#e2go').onclick = () => { const c = AU.ac(), bus = AU.exBus(); const bpm = 122, b = 60/bpm, bar = 4*b; const k = 2 + Math.floor(Math.random()*5); const t0 = c.currentTime + 0.2;
    const nBars = (9 - k) + 2;
    for (let n = 0; n < nBars; n++){ const pb = ((k - 1 + n) % 8) + 1, tb = t0 + n*bar, newP = n >= 9 - k;
      for (let q = 0; q < 4; q++){ const t = tb + q*b; syn.kick(t, 0.9, bus); syn.hat(t + b/2, newP ? 0.22 : 0.12, bus); if (newP) syn.bass(t + b/2, 55, b*0.45, 0.25, bus); if (pb === 8 && q >= 2){ syn.clap(t, 0.35, bus); syn.clap(t + b/2, 0.35, bus); } }
      if (pb === 1) { syn.crash(tb, 0.3, bus); syn.stab(tb, newP ? 523 : 440, 0.12, bus); }
      if (pb === 5) syn.stab(tb, 392, 0.1, bus);
    }
    e2target = t0 + (9 - k)*bar; e2on = true; $('#e2tap').disabled = false; $('#e2res').textContent = 'Compte les mesures… (on démarre à la mesure ' + k + ' sur 8, à toi de le sentir)';
    clearInterval(e2iv); e2iv = setInterval(() => { const pos = (c.currentTime - t0)/bar; const pb = Math.floor(pos) + k - 1; $$('#e2l i').forEach((l,i) => l.classList.toggle('on', pos >= 0 && i === (pb % 8))); if (pos > nBars) clearInterval(e2iv); }, 60); cleanup.push(() => clearInterval(e2iv)); };
  $('#e2tap').onclick = () => { if (!e2on) return; e2on = false; $('#e2tap').disabled = true; const err = (AU.ac().currentTime - e2target)*1000; const ok = Math.abs(err) < 160;
    $('#e2res').innerHTML = Math.abs(err) < 80 ? '<span class="y">Pile dessus !</span> (' + Math.round(err) + ' ms)' : ok ? 'Bien joué, presque pile (' + (err > 0 ? 'un peu en retard, ' : 'un peu en avance, ') + Math.round(Math.abs(err)) + ' ms).' : (err > 0 ? 'Trop tard' : 'Trop tôt') + ' de ' + (Math.abs(err)/1000).toFixed(1) + ' s. Astuce : la case qui s\'allume montre la mesure, le bloc change après la 8e.'; win(ok); };
  // 3 calé
  let e3o = 0;
  $('#e3go').onclick = () => { const c = AU.ac(), bus = AU.exBus(); const opts = [-45,-28,0,0,28,45]; e3o = opts[Math.floor(Math.random()*opts.length)]/1000; const b = 60/124, t0 = c.currentTime + 0.2;
    for (let i = 0; i < 16; i++){ syn.kick(t0 + i*b, 0.8, bus); const tb = t0 + i*b + e3o; const o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(320, tb); o.frequency.exponentialRampToValueAtTime(120, tb + 0.08); v.gain.setValueAtTime(0.5, tb); v.gain.exponentialRampToValueAtTime(0.001, tb + 0.15); o.connect(v); v.connect(bus); o.start(tb); o.stop(tb + 0.2); }
    $$('[data-a]').forEach(b => b.disabled = false); $('#e3res').textContent = 'Écoute bien les deux « boum »…'; };
  app.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (!b) return; const ans = +b.dataset.a, truth = e3o === 0 ? 0 : e3o < 0 ? -1 : 1, ok = ans === truth; $$('[data-a]').forEach(x => x.disabled = true);
    $('#e3res').innerHTML = (ok ? '<span class="y">Exact.</span> ' : 'Raté. ') + (truth === 0 ? 'Elles étaient calées.' : 'B était ' + (truth < 0 ? 'en avance' : 'en retard') + ' de ' + Math.round(Math.abs(e3o)*1000) + ' ms.'); win(ok); });
  // 4 basses
  let e4n = 1;
  $('#e4go').onclick = () => { const c = AU.ac(), bus = AU.exBus(); e4n = Math.random() < 0.5 ? 1 : 2; const b = 60/124, t0 = c.currentTime + 0.2;
    for (let i = 0; i < 16; i++){ const t = t0 + i*b; syn.kick(t, 0.8, bus); syn.hat(t + b/2, 0.12, bus); syn.bass(t + b/2, 55, b*0.45, 0.22, bus); if (e4n === 2 && i % 2 === 0) syn.bass(t + b*0.25, 58.27, b*0.6, 0.2, bus); }
    $$('[data-b]').forEach(b => b.disabled = false); $('#e4res').textContent = ''; };
  app.addEventListener('click', e => { const b = e.target.closest('[data-b]'); if (!b) return; const ok = +b.dataset.b === e4n; $$('[data-b]').forEach(x => x.disabled = true);
    $('#e4res').innerHTML = (ok ? '<span class="y">Exact.</span> ' : 'Raté. ') + (e4n === 2 ? 'Il y avait deux basses : ça fait ce son brouillon qu\'on évite en coupant une LOW.' : 'Une seule basse : propre.'); win(ok); });
};

/* ================= DÉFI ================= */
function weekKey(){ const d = new Date(); const t = new Date(d.getFullYear(), d.getMonth(), d.getDate()); const day = (t.getDay() + 6) % 7; t.setDate(t.getDate() - day + 3); const y = t.getFullYear(); const w1 = new Date(y, 0, 4); const w = 1 + Math.round(((t - w1)/86400000 - 3 + ((w1.getDay() + 6) % 7))/7); return {y, w, key: y + '-' + w}; }
VIEWS.defi = () => {
  const wk = weekKey(), list = D.CHALLENGES; const ch = list[(wk.y*53 + wk.w) % list.length];
  const done = !!S.defis[wk.key];
  const past = Object.keys(S.defis).sort().reverse();
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Défi de la semaine</h1><p>Un exercice concret par semaine, pour progresser même quand on n'a pas d'idée de quoi travailler. Nouveau défi chaque lundi.</p></div></div>
   <div class="grid2"><div class="card" style="border-color:var(--hot)"><div class="chip hot">Semaine ${wk.w} · niveau ${ch.lv}</div><h2 style="margin:12px 0">${esc(ch.t)}</h2>
   <p class="mute">Fais-le sur ton FLX4, puis coche quand c'est réussi. ${ch.lv > S.lv ? 'Ce défi est d\'un niveau au-dessus du tien : bon moyen de te tester.' : ''}</p>
   <button class="${done ? '' : 'pri'}" id="dDone">${done ? 'Défi réussi cette semaine' : 'J\'ai réussi le défi'}</button></div>
   <div class="card"><h3>Tes défis réussis</h3>${past.length ? '<ul>' + past.map(k => `<li>Semaine ${esc(k.split('-')[1])} (${esc(k.split('-')[0])})</li>`).join('') + '</ul>' : '<p class="mute">Aucun pour l\'instant.</p>'}
   <h3 style="margin-top:14px">Les prochains</h3><ul>${[1,2,3].map(n => `<li class="mute">${esc(list[(wk.y*53 + wk.w + n) % list.length].t)}</li>`).join('')}</ul></div></div></section>`;
  $('#dDone').onclick = () => { S.defis[wk.key] = !S.defis[wk.key]; if (!S.defis[wk.key]) delete S.defis[wk.key]; else badge('defi'); save(); VIEWS.defi(); };
};

/* ================= BIBLIOTHÈQUE ================= */
const LVLC = {calme:'#3a4150', groove:'#2f7fa3', fort:'#e6ff3a'};
function miniStruct(t){ const a = A(t); return `<span class="mini" title="Structure par phrases de 8 mesures">${a.phrases.map(p => `<i style="background:${LVLC[p.lvl]}"></i>`).join('')}</span>`; }
function camSelect(id, cur){ const ks = []; for (let n = 1; n <= 12; n++) ks.push(n+'A', n+'B'); return `<select data-key="${esc(id)}" aria-label="Clé">${cur ? '' : '<option value="" selected>?</option>'}${ks.map(k => `<option${k===cur?' selected':''}>${k}</option>`).join('')}</select>`; }
function drawWave(cv, t, o = {}){
  const a = A(t), dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; if (!W) return;
  cv.width = W*dpr; cv.height = H*dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H);
  const dur = a.dur, from = o.from ?? 0, to = o.to ?? dur, x = s => (s - from)/(to - from)*W;
  const col = o.color || '#3cc4ff';
  // phrases
  a.phrases.forEach(p => { const s = AU.barT(a, p.bar), e = AU.barT(a, p.bar + p.len); g.fillStyle = LVLC[p.lvl]; g.globalAlpha = 0.9; g.fillRect(x(s), H - 9, Math.max(1, x(e) - x(s) - 1), 9); });
  g.globalAlpha = 1;
  const n = a.wf.length, base = H - 12;
  for (let i = 0; i < n; i++){ const s = i/n*dur; if (s < from || s > to) continue; const xx = x(s), w = Math.max(1, W/n*(dur/(to-from)) - 0.5);
    const hf = a.wf[i]/99*(base - 4), hl = a.wl[i]/99*(base - 4);
    g.fillStyle = col; g.globalAlpha = 0.35; g.fillRect(xx, base - hf, w, hf); g.globalAlpha = 1; g.fillRect(xx, base - hl, w, hl); }
  const mk = (bar, lab) => { if (bar < 0) return; const s = AU.barT(a, bar); if (s < from || s > to) return; g.fillStyle = '#fff'; g.fillRect(x(s), 0, 1.5, base); g.font = '600 11px Inter,sans-serif'; g.fillStyle = '#fff'; const tw = g.measureText(lab).width; g.fillStyle = 'rgba(15,16,19,.8)'; g.fillRect(Math.min(W - tw - 6, x(s) + 3), 2, tw + 6, 15); g.fillStyle = '#fff'; g.fillText(lab, Math.min(W - tw - 3, x(s) + 6), 13); };
  if (o.marks !== false){ mk(a.introEnd, 'fin intro'); mk(a.drop, 'drop'); if (a.brk >= 0) mk(a.brk, 'break'); if (a.outro < a.bars) mk(a.outro, 'outro'); }
  (o.extra || []).forEach(([bar, lab]) => mk(bar, lab));
  if (o.head != null){ g.fillStyle = '#e6ff3a'; g.fillRect(x(o.head) - 1, 0, 2, H); }
}
function reloadButton(){ return `<label class="btn" for="reload">Recharger mes fichiers</label><input type="file" id="reload" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg" multiple hidden>`; }
function bindReload(after){ const r = $('#reload'); if (!r) return; r.onchange = async () => { const fs = Array.from(r.files); for (const f of fs){ try { await AU.addFile(f); } catch(e){ toast('Fichier illisible : ' + f.name); } } toast(fs.length + ' fichier(s) rechargé(s)'); after && after(); }; }
VIEWS.bibliotheque = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Ta bibliothèque</h1><p>Dépose tes morceaux : l'outil trouve le BPM, la clé, l'énergie et le plan de chaque titre (intro, drop, break, outro). Tout reste sur ton appareil, rien n'est envoyé.</p></div></div>
   <label class="drop" id="drop" for="files"><input type="file" id="files" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg" multiple><b>Glisse tes fichiers ici</b> ou clique pour choisir (MP3, WAV, M4A…)<br><span class="cap">Analyse ≈ 5 à 15 secondes par morceau. Après fermeture de la page, l'analyse est gardée : il suffit de recharger les fichiers pour les écouter.</span></label>
   <div class="queue" id="queue"></div>
   <details class="card" id="manBox" style="margin-top:14px"><summary style="cursor:pointer;font-weight:700">Ajouter des morceaux sans fichier (Spotify, Apple Music…)</summary>
    <p class="mute small" style="margin-top:8px">Pour les morceaux que tu joues en streaming dans rekordbox : recopie le BPM et la clé que rekordbox affiche. Sons compatibles, Mixer 2 sons et Préparer un set marchent avec. Pas d'aperçu à écouter ni de plan précis (intro, drop) : l'outil utilise un plan type.</p>
    <div class="grid2" style="gap:10px;margin-top:10px">
     <label class="f" style="grid-column:1/-1">Titre (artiste – morceau)<input id="mName" placeholder="Ex. FISHER – Losing It"></label>
     <label class="f">BPM<input id="mBpm" type="number" inputmode="decimal" min="60" max="200" step="0.1" placeholder="125"></label>
     <label class="f">Clé (8A, Am, C#m…)<input id="mKey" placeholder="8A"></label>
     <label class="f">Durée (facultatif)<input id="mDur" placeholder="4:30"></label>
     <label class="f">Énergie<select id="mEn"><option value="0.45">Calme</option><option value="0.65" selected>Moyenne</option><option value="0.85">Forte</option></select></label></div>
    <div class="row" style="margin-top:10px"><button class="pri" id="mAdd">Ajouter ce morceau</button><span class="small mute" id="mMsg"></span></div>
    <h3 style="margin-top:16px">Ou colle une liste</h3>
    <p class="mute small">Une ligne par morceau : titre, BPM, clé, séparés par « ; ». Ex. <b>Daft Punk – One More Time ; 123 ; 4A</b></p>
    <textarea id="mList" rows="5" style="width:100%;font:15px Inter,sans-serif;color:var(--ink);background:var(--panel2);border:1px solid var(--line);border-radius:10px;padding:10px" aria-label="Liste de morceaux"></textarea>
    <div class="row" style="margin-top:8px"><button id="mPaste">Ajouter la liste</button><span class="small mute" id="mPMsg"></span></div></details>
   <div id="libBox" style="margin-top:18px"></div></section>`;
  const mdur = v => { const m = /^(\d{1,2}):(\d{2})$/.exec((v||'').trim()); return m ? +m[1]*60 + +m[2] : 0; };
  $('#mAdd').onclick = () => { const name = $('#mName').value.trim(), bpm = parseFloat(($('#mBpm').value||'').replace(',', '.')), cam = toCam($('#mKey').value);
    if (!name) return $('#mMsg').textContent = 'Indique un titre.'; if (!(bpm >= 60 && bpm <= 200)) return $('#mMsg').textContent = 'BPM entre 60 et 200.';
    if ($('#mKey').value.trim() && !cam) return $('#mMsg').textContent = 'Clé non reconnue (ex. 8A, Am, F#m).';
    AU.addManual({name, bpm, cam, dur: mdur($('#mDur').value), energy: +$('#mEn').value, src:'streaming'}); $('#mMsg').textContent = name + ' ajouté.'; ['#mName','#mBpm','#mKey','#mDur'].forEach(k => $(k).value = ''); $('#mName').focus(); list(); if (Object.keys(lib()).length >= 10) badge('lib10'); };
  $('#mPaste').onclick = () => { const lines = $('#mList').value.split(/\n/).map(l => l.trim()).filter(Boolean); let ok = 0, bad = [];
    lines.forEach(l => { const r = parseLine(l); if (r.name && r.bpm){ AU.addManual({name:r.name, bpm:r.bpm, cam:r.cam, dur:r.dur, energy:0.65, src:'streaming'}); ok++; } else bad.push(l); });
    $('#mList').value = bad.join('\n'); $('#mPMsg').textContent = ok + ' ajouté(s)' + (bad.length ? ', ' + bad.length + ' ligne(s) sans titre ou BPM restée(s) dans la case.' : '.'); list(); if (Object.keys(lib()).length >= 10) badge('lib10'); };
  const input = $('#files'), drop = $('#drop');
  const run = async fs => { const q = $('#queue');
    for (const f of fs){ const row = document.createElement('div'); row.className = 'qi'; row.innerHTML = `<span></span><span class="pbar"><i></i></span>`; row.firstChild.textContent = f.name; q.appendChild(row);
      try { await AU.addFile(f, v => row.querySelector('i').style.width = Math.round(v*100) + '%'); row.querySelector('i').style.width = '100%'; setTimeout(() => row.remove(), 1200); }
      catch(e){ row.lastChild.outerHTML = '<span class="chip no">Illisible</span>'; }
      list(); }
    if (Object.keys(lib()).length >= 10) badge('lib10'); };
  input.onchange = () => run(Array.from(input.files));
  ['dragover','dragenter'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave','drop'].forEach(ev => drop.addEventListener(ev, e => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', e => run(Array.from(e.dataTransfer.files).filter(f => /audio|\.(mp3|wav|m4a|aac|flac|ogg)$/i.test(f.type + ' ' + f.name))));
  let open = null;
  const list = () => {
    const ts = tracks();
    if (!ts.length){ $('#libBox').innerHTML = `<div class="empty">Pas encore de morceau. Ajoute 5 à 10 titres pour profiter des outils (sons compatibles, mixer 2 sons, set, studio).</div>`; return; }
    const missing = ts.filter(t => !t.manual && !hasBuf(t.id)).length;
    $('#libBox').innerHTML = `<div class="row" style="justify-content:space-between;margin-bottom:10px"><b>${ts.length} morceau${ts.length>1?'x':''}</b>${missing ? `<span class="row"><span class="mute small">${missing} à recharger pour l'écoute</span>${reloadButton()}</span>` : ''}</div>
     <div class="scroll"><table class="tl"><thead><tr><th>Titre</th><th class="n">BPM</th><th>Clé</th><th class="hide-s">Énergie</th><th class="hide-s">Plan</th><th class="n hide-s">Durée</th><th></th></tr></thead><tbody>
     ${ts.map(t => { const a = A(t); return `<tr data-id="${esc(t.id)}" class="${open===t.id?'sel':''}"><td><span class="tname">${esc(t.name)}<small>${t.manual ? 'Sans fichier · plan type estimé' : hasBuf(t.id) ? 'Prêt à écouter' : 'Analyse gardée · fichier à recharger'}${!t.manual && a.keyConf < 0.45 && !t.keyFix ? ' · clé incertaine' : ''}${t.manual && !a.cam ? ' · clé à renseigner' : ''}</small></span></td>
       <td class="n"><b>${a.bpm.toFixed(a.bpm % 1 ? 1 : 0)}</b></td><td>${camSelect(t.id, a.cam)}</td>
       <td class="hide-s"><span class="ebar"><i style="width:${Math.round(a.energy*100)}%"></i></span></td><td class="hide-s">${miniStruct(t)}</td><td class="n hide-s">${fmt(a.dur)}</td>
       <td><button class="sm" data-open="${esc(t.id)}">${open===t.id?'Fermer':'Détails'}</button></td></tr>
       ${open === t.id ? `<tr><td colspan="7"><canvas class="wave" id="wv"></canvas><div class="legend"><span><i style="background:${LVLC.calme}"></i>calme</span><span><i style="background:${LVLC.groove}"></i>groove</span><span><i style="background:${LVLC.fort}"></i>fort</span></div>
        <div class="row" style="margin-top:10px">
         ${t.manual ? '<span class="chip">Plan type (pas de fichier)</span> ' : ''}<span class="mute small">Fin d'intro ${fmt(AU.barT(a,a.introEnd))} · Drop ${fmt(AU.barT(a,a.drop))}${a.brk>=0?' · Break '+fmt(AU.barT(a,a.brk)):''} · Outro ${fmt(AU.barT(a,a.outro))} · ${a.bars} mesures</span></div>
        <div class="row" style="margin-top:10px"><span class="mute small">BPM faux ?</span><button class="sm" data-bpm="0.5">÷ 2</button><button class="sm" data-bpm="2">× 2</button><input type="number" step="0.1" min="50" max="220" value="${a.bpm}" data-bpmin style="width:100px" aria-label="BPM">${t.manual ? '' : '<button class="sm" data-bpmreset>Valeur analysée</button>'}
         <a class="btn sm" href="#compatibles" data-go="${esc(t.id)}">Trouve la suite</a><button class="sm" data-del>Retirer</button></div>
        ${t.manual ? '' : `<div class="card" style="background:var(--panel2);margin-top:10px;padding:12px"><b>Vérifier la grille</b> <span class="mute small">· écoute le morceau avec un clic sur chaque temps (clic aigu = le 1 de la mesure). Si les clics tombent à côté des « boum » ou si le clic aigu n'est pas sur le 1, corrige ici : tous les outils en tiennent compte.</span>
         <div class="row" style="margin-top:8px"><button class="sm pri" data-grid="play" ${hasBuf(t.id) ? '' : 'disabled'}>Écouter avec le clic</button><button class="sm" data-grid="stop">Stop</button>
          <span class="mute small">Le 1 :</span><button class="sm" data-grid="b-1">◀ 1 temps</button><button class="sm" data-grid="b1">1 temps ▶</button>
          <span class="mute small">Clics :</span><button class="sm" data-grid="m-10">plus tôt (10 ms)</button><button class="sm" data-grid="m10">plus tard (10 ms)</button><button class="sm" data-grid="reset">Remettre</button>
          <span class="small y">${(t.gridBeats || t.gridMs) ? 'Décalage : ' + (t.gridBeats||0) + ' temps, ' + (t.gridMs||0) + ' ms' : ''}</span></div>
         ${hasBuf(t.id) ? '' : '<p class="cap">Recharge le fichier pour écouter.</p>'}</div>`}</td></tr>` : ''}`; }).join('')}
     </tbody></table></div>
     <p class="cap">L'analyse est automatique et peut se tromper (surtout la clé). Si rekordbox affiche une autre valeur, corrige-la ici : c'est elle qui sera utilisée partout.</p>`;
    bindReload(list);
    if (open && lib()[open]){ const cv = $('#wv'); requestAnimationFrame(() => drawWave(cv, lib()[open])); }
  };
  $('#libBox').addEventListener('click', e => {
    const o = e.target.closest('[data-open]'); if (o){ open = open === o.dataset.open ? null : o.dataset.open; list(); return; }
    const row = e.target.closest('tr'); const id = open;
    if (e.target.closest('[data-bpm]')){ const t = lib()[id]; AU.setFix(id, 'bpmFix', Math.round(A(t).bpm*(+e.target.closest('[data-bpm]').dataset.bpm)*100)/100); list(); }
    else if (e.target.closest('[data-bpmreset]')){ AU.setFix(id, 'bpmFix', ''); list(); }
    else if (e.target.closest('[data-grid]')){ const g = e.target.closest('[data-grid]').dataset.grid, t = lib()[id]; if (!t) return;
      if (g === 'stop'){ AU.gridStop(); return; }
      if (g === 'play'){ const a = A(t); AU.gridCheck(t, a.drop || a.introEnd || 0, 8); return; }
      if (g === 'reset'){ AU.setFix(id, 'gridBeats', ''); AU.setFix(id, 'gridMs', ''); }
      else if (g[0] === 'b'){ AU.setFix(id, 'gridBeats', (((t.gridBeats || 0) + +g.slice(1)) % 4 + 4) % 4 || ''); }
      else { AU.setFix(id, 'gridMs', ((t.gridMs || 0) + +g.slice(1)) || ''); }
      list(); const t2 = lib()[id], a2 = A(t2); if (hasBuf(id)) AU.gridCheck(t2, a2.drop || a2.introEnd || 0, 4); }
    else if (e.target.closest('[data-del]')){ AU.removeTrack(id); open = null; list(); }
    else if (e.target.closest('[data-go]')){ S.sel.a = e.target.closest('[data-go]').dataset.go; save(); }
  });
  cleanup.push(() => AU.gridStop());
  $('#libBox').addEventListener('change', e => { const k = e.target.closest('[data-key]'); if (k){ AU.setFix(k.dataset.key, 'keyFix', k.value); list(); } const b = e.target.closest('[data-bpmin]'); if (b && open){ const v = parseFloat(b.value); if (v > 40 && v < 230){ AU.setFix(open, 'bpmFix', v); list(); } } });
  list();
};
function trackOptions(sel, filter){ return tracks().filter(t => !filter || filter(t)).map(t => { const a = A(t); return `<option value="${esc(t.id)}"${t.id===sel?' selected':''}>${esc(t.name)} · ${a.bpm.toFixed(0)} · ${esc(a.cam)}</option>`; }).join(''); }
function needTracks(n){ if (Object.keys(lib()).length >= n) return false; app.innerHTML = `<section class="view"><div class="empty"><h2>Il faut d'abord des morceaux</h2><p style="margin-top:8px">Ajoute au moins ${n} morceaux dans ta bibliothèque pour utiliser cet outil.</p><a class="btn pri" href="#bibliotheque">Aller à la bibliothèque</a></div></section>`; return true; }

/* ================= TROUVE LA SUITE ================= */
function plansHTML(ta, tb, pl, opt = {}){
  const ready = !opt.noPlay && hasBuf(ta.id) && hasBuf(tb.id);
  return `<div class="mlist" style="margin-top:10px">${pl.list.map((p, i) => `<div class="mcard ${p.c}"><div class="mhead"><div><span class="chip ${p.c}">${p.r}</span> <b style="font-size:17px;margin-left:6px">${esc(D.TECH[p.id].n)}</b> <span class="mute small">· niveau ${D.TECH[p.id].lv}</span></div>
    ${ready ? `<button class="sm ${p.c==='no'?'':'pri'}" data-sp="${i}">Écouter l'aperçu</button>` : ''}</div>
    <p class="mute small" style="margin:6px 0 0">${esc(p.why)}</p><ol>${p.steps.map(s => `<li>${s}</li>`).join('')}</ol></div>`).join('')}</div>`;
}
VIEWS.compatibles = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Trouve la suite</h1><p>Mets un son : l'outil te propose des morceaux qui vont bien avec, dans ta bibliothèque et à découvrir, et détaille toutes les transitions possibles.</p></div></div>
   <div class="card"><div class="row" id="inTabs"><button class="on" data-in="file">Déposer un son</button><button data-in="lib">Dans ma bibliothèque</button><button data-in="type">Le taper (Spotify…)</button></div>
    <div id="inBox" style="margin-top:12px"></div></div>
   <div id="sOut"></div></section>`;
  let mode = Object.keys(lib()).length && S.sel.a && lib()[S.sel.a] ? 'lib' : 'file';
  const tabs = () => { $$('#inTabs button').forEach(b => b.classList.toggle('on', b.dataset.in === mode));
    if (mode === 'file') $('#inBox').innerHTML = `<label class="drop" id="sDrop" for="sFile"><input type="file" id="sFile" accept="audio/*,.mp3,.wav,.m4a,.aac,.flac,.ogg"><b>Glisse ton morceau ici</b> ou clique pour le choisir<br><span class="cap">Il est analysé dans ton navigateur et ajouté à ta bibliothèque.</span></label><div class="queue" id="sQ"></div>`;
    else if (mode === 'lib') $('#inBox').innerHTML = Object.keys(lib()).length ? `<label class="f">Morceau<select id="sSel">${trackOptions(S.sel.a)}</select></label>` : '<p class="mute">Ta bibliothèque est vide : dépose un son ou tape-le.</p>';
    else $('#inBox').innerHTML = `<div class="grid2" style="gap:10px"><label class="f" style="grid-column:1/-1">Titre (artiste – morceau)<input id="tName" placeholder="Ex. FISHER – Losing It"></label><label class="f">BPM (affiché par rekordbox)<input id="tBpm" type="number" inputmode="decimal" min="60" max="200" step="0.1"></label><label class="f">Clé (8A, Am, F#m…)<input id="tKey"></label></div><div class="row" style="margin-top:10px"><button class="pri" id="tGo">Trouver la suite</button><span class="small mute" id="tMsg"></span></div>`;
    bindIn(); };
  const bindIn = () => {
    const f = $('#sFile'); if (f){ const go = async file => { const row = document.createElement('div'); row.className = 'qi'; row.innerHTML = '<span></span><span class="pbar"><i></i></span>'; row.firstChild.textContent = file.name; $('#sQ').innerHTML = ''; $('#sQ').appendChild(row);
        try { const t = await AU.addFile(file, v => row.querySelector('i').style.width = Math.round(v*100) + '%'); S.sel.a = t.id; save(); row.remove(); mode = 'lib'; tabs(); draw(); } catch(e){ row.lastChild.outerHTML = '<span class="chip no">Fichier illisible</span>'; } };
      f.onchange = () => f.files[0] && go(f.files[0]); const dz = $('#sDrop');
      ['dragover','dragenter'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.add('over'); })); ['dragleave','drop'].forEach(ev => dz.addEventListener(ev, e => { e.preventDefault(); dz.classList.remove('over'); }));
      dz.addEventListener('drop', e => { const x = Array.from(e.dataTransfer.files)[0]; if (x) go(x); }); }
    const sl = $('#sSel'); if (sl) sl.onchange = () => { S.sel.a = sl.value; save(); draw(); };
    const tg = $('#tGo'); if (tg) tg.onclick = () => { const name = $('#tName').value.trim(), bpm = parseFloat(($('#tBpm').value||'').replace(',', '.')), cam = toCam($('#tKey').value);
      if (!name) return $('#tMsg').textContent = 'Indique un titre.'; if (!(bpm >= 60 && bpm <= 200)) return $('#tMsg').textContent = 'BPM entre 60 et 200.';
      const t = AU.addManual({name, bpm, cam, src:'streaming'}); S.sel.a = t.id; save(); mode = 'lib'; tabs(); draw(); };
  };
  $('#inTabs').onclick = e => { const b = e.target.closest('button'); if (b){ mode = b.dataset.in; tabs(); } };
  let catTracks = [];
  const draw = () => {
    const ta = lib()[S.sel.a]; if (!ta){ $('#sOut').innerHTML = ''; return; } const a = A(ta);
    const others = tracks().filter(t => t.id !== ta.id).map(t => ({t, sc: AU.score(ta, t)})).sort((x,y) => y.sc.s - x.sc.s);
    const top = others.slice(0, 6);
    const known = new Set(Object.values(lib()).map(t => t.name.toLowerCase()));
    catTracks = D.CATALOGUE.map(c => ({c, t: AU.makeManual({name: c.a + ' – ' + c.t, bpm: c.b, cam: '', src:'catalogue'}, false)}))
      .filter(x => !known.has(x.t.name.toLowerCase())).map(x => ({...x, sc: AU.score(ta, x.t)})).filter(x => x.sc.t.ok || x.sc.t.half).sort((p, q) => q.sc.s - p.sc.s || Math.abs(p.c.b - a.bpm) - Math.abs(q.c.b - a.bpm)).slice(0, 8);
    const sug = (t, sc, key, src) => { const pl = AU.plans(ta, t), best = pl.list[0], col = sc.s >= 75 ? 'ok' : sc.s >= 50 ? 'mid' : 'no';
      return `<div class="mcard" style="border-left:4px solid var(--${col})"><div class="mhead"><div style="display:flex;gap:12px;align-items:center"><div class="sc" style="font:800 26px Archivo,sans-serif;color:var(--${col});min-width:44px;text-align:center">${sc.s}</div>
        <div><b>${esc(t.name)}</b><div class="small mute">${A(t).bpm} BPM (${sc.t.d ? (A(t).bpm > a.bpm ? '+' : '−') + sc.t.d + ' %' : 'même tempo'})${A(t).cam ? ' · ' + esc(A(t).cam) + ' : ' + esc(sc.k.txt) : ' · clé à vérifier dans rekordbox'}${src === 'cat' ? ' · BPM approximatif' : ''}</div></div></div>
        <div class="row">${src === 'cat' ? `<button class="sm" data-addcat="${esc(key)}">Ajouter à ma bibliothèque</button>` : `<a class="btn sm" href="#mixer" data-mx="${esc(t.id)}">Ouvrir dans Mixer 2 sons</a>`}</div></div>
        <p style="margin:10px 0 0">Meilleure transition : <b class="y">${esc(D.TECH[best.id].n)}</b> (${esc(best.r.toLowerCase())}). Lance-le quand ton morceau est à <b>${fmt(AU.barT(a, best.S + (best.bAt||0)))}</b>, mesure ${best.S + (best.bAt||0) + 1}.</p>
        <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Voir les ${pl.list.length} transitions possibles, étape par étape</summary><div data-plans="${esc(key)}"></div></details></div>`; };
    $('#sOut').innerHTML = `<div class="card" style="margin-top:16px;border-top:4px solid var(--a)"><div class="row" style="justify-content:space-between"><div><div class="mute small">Ton morceau</div><h2>${esc(ta.name)}</h2></div>
       <div class="row" style="gap:22px"><span><span class="mute small">BPM</span><br><b style="font-size:22px">${a.bpm}</b></span><span><span class="mute small">Clé</span><br><b style="font-size:22px">${esc(a.cam || '?')}</b></span><span><span class="mute small">Énergie</span><br><span class="ebar"><i style="width:${a.energy*100}%"></i></span></span><span><span class="mute small">Outro</span><br><b>${fmt(AU.barT(a, a.outro))}</b></span></div></div>
       ${ta.manual ? '<p class="cap">Morceau sans fichier : les minutes viennent d\'un plan type. Fie-toi aux mesures et à tes hot cues.</p>' : ''}</div>
     <h2 style="margin:22px 0 4px">Dans ta bibliothèque</h2><p class="mute small">Classés du plus compatible au moins compatible (tempo, clé, énergie).</p>
     <div class="mlist">${top.length ? top.map(({t, sc}) => sug(t, sc, 'L' + t.id, 'lib')).join('') : '<div class="empty">Ajoute d\'autres morceaux dans ta bibliothèque pour avoir des propositions ici.</div>'}</div>
     ${others.length > 6 ? `<p class="cap">${others.length - 6} autres morceaux moins compatibles non affichés.</p>` : ''}
     <h2 style="margin:26px 0 4px">À découvrir</h2><p class="mute small">Des titres connus au tempo proche, à aller chercher (Spotify dans rekordbox, ou achat). BPM approximatifs, clés à vérifier.</p>
     <div class="mlist">${catTracks.length ? catTracks.map(x => sug(x.t, x.sc, 'C' + x.t.id, 'cat')).join('') : '<div class="empty">Rien dans le catalogue intégré autour de ce tempo.</div>'}</div>
     <div class="row" style="margin-top:14px"><select id="style" aria-label="Style"><option>House</option><option>Afro house</option><option>Tech house</option><option>French touch</option><option>House commerciale</option><option>Rap FR</option><option>Tous styles</option></select><button class="pri" id="askAI" hidden>Plus d'idées avec Claude</button></div>
     <div class="mlist" id="ideas"></div>`;
    cap('sample').then(sm => { const b = $('#askAI'); if (sm && b){ b.hidden = false; b.onclick = askAI; } });
  };
  let aiTracks = [];
  const askAI = async () => {
    const ta = lib()[S.sel.a], a = A(ta), st = $('#style').value, sample = await cap('sample'); if (!sample) return;
    $('#ideas').innerHTML = '<p class="mute">Claude cherche des idées…</p>'; $('#askAI').disabled = true;
    try {
      const r = await sample.json(`Tu aides un DJ débutant (Pioneer DDJ-FLX4). Morceau de départ : "${ta.name}", environ ${a.bpm} BPM${a.cam ? ', clé Camelot ' + a.cam : ''}. Style voulu : ${st}.
Propose 6 morceaux RÉELS et connus (aucune invention) qui s'enchaîneraient bien après : tempo à ±5 % si possible, clé compatible si tu la connais.
Réponds uniquement en JSON : {"ideas":[{"artist":"","title":"","bpm":0,"camelot":"","why":"une phrase courte en français","sure":true}]}. "camelot" vide et "sure": false si tu n'es pas certain.`, {modelTier:'default'});
      const ideas = ((r && r.ideas) || []).filter(i => i.artist && i.title && +i.bpm >= 60 && +i.bpm <= 200);
      aiTracks = ideas.map(i => ({i, t: AU.makeManual({name: i.artist + ' – ' + i.title, bpm: +i.bpm, cam: toCam(i.camelot), src:'claude'}, false)}));
      $('#ideas').innerHTML = aiTracks.length ? aiTracks.map(({i, t}) => { const sc = AU.score(ta, t), pl = AU.plans(ta, t), best = pl.list[0];
        return `<div class="mcard"><div class="mhead"><div><b>${esc(t.name)}</b><div class="small mute">≈ ${esc(i.bpm)} BPM${t.a.key.camelot ? ' · ' + esc(t.a.key.camelot) : ''}${i.sure ? '' : ' · à vérifier'} · compatibilité ${sc.s}</div></div><button class="sm" data-addai="${esc(t.id)}">Ajouter à ma bibliothèque</button></div>
        <p class="small" style="margin:6px 0 0">${esc(i.why)}</p><p style="margin:8px 0 0">Meilleure transition : <b class="y">${esc(D.TECH[best.id].n)}</b>, à lancer vers <b>${fmt(AU.barT(a, best.S + (best.bAt||0)))}</b>.</p>
        <details style="margin-top:8px"><summary style="cursor:pointer;font-weight:600">Toutes les transitions</summary><div data-plans="A${esc(t.id)}"></div></details></div>`; }).join('') + '<p class="cap">Suggestions de Claude : vérifie toujours BPM et clé dans rekordbox.</p>' : '<p class="mute">Pas de résultat.</p>';
    } catch(e){ $('#ideas').innerHTML = '<p class="mute">Impossible d\'obtenir des idées pour le moment.</p>'; }
    $('#askAI').disabled = false;
  };
  const findT = key => { const k = key[0], id = key.slice(1); if (k === 'L') return lib()[id]; if (k === 'C') return (catTracks.find(x => x.t.id === id) || {}).t; return (aiTracks.find(x => x.t.id === id) || {}).t; };
  app.addEventListener('toggle', e => { const d = e.target; if (d.tagName !== 'DETAILS' || !d.open) return; const box = d.querySelector('[data-plans]'); if (!box || box.dataset.done) return;
    const ta = lib()[S.sel.a], tb = findT(box.dataset.plans); if (!ta || !tb) return; const pl = AU.plans(ta, tb); box.innerHTML = plansHTML(ta, tb, pl); box.dataset.done = 1;
    box.onclick = ev => { const b = ev.target.closest('[data-sp]'); if (!b) return; try { AU.preview(ta, tb, pl.list[+b.dataset.sp]); S.stats.previews++; if (S.stats.previews >= 5) badge('preview'); save(); toast('Aperçu en cours : 4 mesures de ton morceau, puis la transition'); } catch(err){ toast('Recharge les fichiers pour écouter'); } }; }, true);
  app.addEventListener('click', e => {
    const m = e.target.closest('[data-mx]'); if (m){ S.sel.b = m.dataset.mx; save(); return; }
    const c = e.target.closest('[data-addcat],[data-addai]'); if (c){ const t = c.dataset.addcat ? findT(c.dataset.addcat) : findT('A' + c.dataset.addai); if (!t) return;
      AU.addManual({name: t.name, bpm: t.a.bpm, cam: t.a.key.camelot, src: 'suggestion'}); c.outerHTML = '<span class="chip ok">Ajouté</span>'; toast(t.name + ' ajouté à ta bibliothèque'); } });
  tabs(); draw();
};

/* ================= MIXER 2 SONS ================= */
VIEWS.mixer = () => {
  if (needTracks(2)) return;
  const ts = tracks(); if (!S.sel.a || !lib()[S.sel.a]) S.sel.a = ts[0].id; if (!S.sel.b || !lib()[S.sel.b] || S.sel.b === S.sel.a) S.sel.b = (ts.find(t => t.id !== S.sel.a) || ts[0]).id;
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Mixer deux sons</h1><p>Toutes les façons d'enchaîner A vers B, classées de la plus adaptée à la moins adaptée, avec les minutes exactes et un aperçu à écouter.</p></div></div>
   <div class="pick"><label class="f"><span class="ka">A</span> · le morceau qui joue<select id="mA">${trackOptions(S.sel.a)}</select></label><label class="f"><span class="kb">B</span> · le morceau qui arrive<select id="mB">${trackOptions(S.sel.b)}</select></label></div>
   <div class="row" style="margin-top:8px"><button class="sm" id="swap">Inverser A et B</button><span id="bufNote"></span></div>
   <div class="vs" id="vs" style="margin-top:14px"></div>
   <div class="mlist" id="mlist"></div></section>`;
  let raf = 0;
  const draw = () => {
    const ta = lib()[S.sel.a], tb = lib()[S.sel.b], a = A(ta), b = A(tb), pl = AU.plans(ta, tb), sc = AU.score(ta, tb);
    const ready = hasBuf(ta.id) && hasBuf(tb.id);
    const man = isMan(ta.id) || isMan(tb.id);
    $('#bufNote').innerHTML = ready ? '' : man ? `<span class="mute small">Morceau sans fichier : pas d'aperçu, et les minutes viennent d'un plan type. Fie-toi aux mesures et à tes hot cues dans rekordbox.</span>` : `<span class="row"><span class="mute small">Pour écouter les aperçus, recharge les deux fichiers.</span>${reloadButton()}</span>`; bindReload(draw);
    const col = sc.s >= 75 ? 'ok' : sc.s >= 50 ? 'mid' : 'no';
    $('#vs').innerHTML = `<div class="tcard"><div class="mute small">A · ${esc(ta.name)}</div><div class="big">${a.bpm} <span class="small mute">BPM</span></div><div>Clé <b>${esc(a.cam)}</b> · outro à ${fmt(AU.barT(a, a.outro))}</div></div>
     <div class="verdict"><div class="pct" style="color:var(--${col})">${sc.s}</div><div class="small mute">compatibilité</div><span class="chip ${pl.t.ok ? (pl.t.easy ? 'ok' : 'mid') : 'no'}">Tempo ${pl.t.d} %</span><span class="chip ${pl.k.s >= 0.85 ? 'ok' : pl.k.s >= 0.6 ? 'mid' : pl.k.r === 'inconnue' ? '' : 'no'}">${esc(pl.k.txt)}</span></div>
     <div class="tcard B"><div class="mute small">B · ${esc(tb.name)}</div><div class="big">${b.bpm} <span class="small mute">BPM</span></div><div>Clé <b>${esc(b.cam)}</b> · drop à ${fmt(AU.barT(b, b.drop))}</div></div>`;
    $('#mlist').innerHTML = pl.list.map((p, i) => `<div class="mcard ${p.c}" data-i="${i}"><div class="mhead"><div><span class="chip ${p.c}">${p.r}</span> <b style="font-size:18px;margin-left:6px">${esc(D.TECH[p.id].n)}</b> <span class="mute small">· niveau ${D.TECH[p.id].lv}</span></div>
      <div class="row"><button class="sm" data-flx="${i}">Voir sur le FLX4</button>${man ? '' : `<button class="sm ${p.c==='no'?'':'pri'}" data-play="${i}" ${ready ? '' : 'disabled'}>Écouter l'aperçu</button>`}</div></div>
      <p class="mute small" style="margin:6px 0 0">${esc(p.why)}</p>
      <ol>${p.steps.map(s => `<li>${s}</li>`).join('')}</ol>
      <div class="align"><canvas data-al="${i}"></canvas></div>
      <div class="pv" data-pv="${i}"><div class="pvb"><i></i></div><div class="row small mute" style="justify-content:space-between;margin-top:4px"><span data-pvt></span><button class="sm" data-stop>Arrêter</button></div></div>
      <div class="flxbox" data-fb="${i}" hidden></div></div>`).join('');
    requestAnimationFrame(() => pl.list.forEach((p, i) => drawAlign($(`canvas[data-al="${i}"]`), a, b, p)));
    $('#mlist').onclick = e => {
      const pb = e.target.closest('[data-play]'), st = e.target.closest('[data-stop]'), fx = e.target.closest('[data-flx]');
      if (fx){ const i = +fx.dataset.flx, box = $(`[data-fb="${i}"]`); box.hidden = !box.hidden; if (!box.hidden) { box.innerHTML = '<div class="ctl" style="margin-top:10px"></div>'; mountFLX(box.firstChild, D.TECH[pl.list[i].id].ctl); } }
      if (st){ AU.stopPreview(); cancelAnimationFrame(raf); $$('.pv').forEach(x => x.classList.remove('on')); }
      if (pb){ const i = +pb.dataset.play, p = pl.list[i]; try { AU.preview(ta, tb, p); } catch(err){ toast('Recharge les fichiers pour écouter'); return; }
        S.stats.previews++; if (S.stats.previews >= 5) badge('preview'); save();
        $$('.pv').forEach(x => x.classList.remove('on')); const box = $(`[data-pv="${i}"]`); box.classList.add('on');
        cancelAnimationFrame(raf); const tick = () => { const s = AU.previewState(); if (!s){ box.classList.remove('on'); return; } const f = Math.min(1, s.pos/s.total); box.querySelector('i').style.width = (f*100) + '%';
          const barRel = Math.floor(s.pos - s.pre); box.querySelector('[data-pvt]').textContent = s.pos < s.pre ? `A seul… la transition commence dans ${Math.ceil(s.pre - s.pos)} mesure(s)` : barRel < p.len ? `Transition : mesure ${barRel + 1} sur ${p.len}` : 'B seul';
          if (f < 1) raf = requestAnimationFrame(tick); else box.classList.remove('on'); }; tick(); }
    };
  };
  function drawAlign(cv, a, b, p){
    if (!cv) return; const dpr = devicePixelRatio || 1, W = cv.clientWidth, H = cv.clientHeight; cv.width = W*dpr; cv.height = H*dpr; const g = cv.getContext('2d'); g.scale(dpr, dpr);
    const bAt = p.bAt || 0, from = p.S - 8, to = p.S + Math.max(p.len, 8) + 16, x = bar => (bar - from)/(to - from)*W;
    const lane = (an, offset, y, col, label, startBar) => { g.fillStyle = col; g.font = '700 12px Inter,sans-serif'; g.fillText(label, 4, y - 4);
      an.phrases.forEach(ph => { for (let k = 0; k < ph.len; k++){ const bar = ph.bar + k; if (bar < startBar) continue; const gb = bar - startBar + offset; if (gb < from || gb >= to) continue; g.fillStyle = LVLC[ph.lvl]; g.globalAlpha = ph.lvl === 'fort' ? 0.95 : 0.85; g.fillRect(x(gb) + 0.5, y, Math.max(1, x(gb + 1) - x(gb) - 1), 26); } }); g.globalAlpha = 1; };
    g.clearRect(0, 0, W, H);
    lane(a, 0, 22, '#3cc4ff', 'A', 0);
    lane(b, p.S + bAt, 76, '#ff8a3d', 'B', p.bStart);
    const endA = a.bars; if (endA >= from && endA <= to){ g.fillStyle = '#ff5a6e'; g.fillRect(x(endA), 18, 2, 34); }
    g.fillStyle = '#e6ff3a'; g.fillRect(x(p.S + bAt), 14, 2, 92); g.font = '600 11px Inter,sans-serif'; g.fillText('B démarre · ' + fmt(AU.barT(a, p.S + bAt)), Math.min(W - 150, x(p.S + bAt) + 4), 66);
  }
  $('#mA').onchange = e => { S.sel.a = e.target.value; save(); draw(); };
  $('#mB').onchange = e => { S.sel.b = e.target.value; save(); draw(); };
  $('#swap').onclick = () => { [S.sel.a, S.sel.b] = [S.sel.b, S.sel.a]; save(); VIEWS.mixer(); };
  cleanup.push(() => cancelAnimationFrame(raf));
  draw();
  let lastW = innerWidth; const onR = () => { if (Math.abs(innerWidth - lastW) < 40) return; lastW = innerWidth; const ta = lib()[S.sel.a], tb = lib()[S.sel.b]; const pl = AU.plans(ta, tb); pl.list.forEach((p, i) => drawAlign($(`canvas[data-al="${i}"]`), A(ta), A(tb), p)); };
  addEventListener('resize', onR); cleanup.push(() => removeEventListener('resize', onR));
};

/* ================= SET ================= */
VIEWS.set = () => {
  if (needTracks(3)) return;
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Préparer un set</h1><p>L'outil choisit l'ordre de tes morceaux pour suivre une courbe d'énergie, avec des enchaînements compatibles et le moment de chaque transition.</p></div></div>
   <div class="row"><label class="f">Durée<select id="sDur"><option value="20">20 min</option><option value="30" selected>30 min</option><option value="60">1 h</option><option value="90">1 h 30</option></select></label>
   <label class="f">Courbe<select id="sCurve"><option value="up">Montée progressive</option><option value="party">Soirée complète (monte, respire, explose)</option><option value="chill">Ambiance (reste calme)</option></select></label>
   <button class="pri" id="sGo" style="align-self:flex-end">Construire le set</button></div>
   <div id="sOut" style="margin-top:18px"></div></section>`;
  const curve = (k, x) => k === 'up' ? 0.35 + 0.6*x : k === 'chill' ? 0.4 + 0.15*Math.sin(x*Math.PI) : (x < 0.55 ? 0.35 + 0.6*x/0.55 : x < 0.68 ? 0.62 : 0.75 + 0.25*Math.sin((x - 0.68)/0.32*Math.PI*0.8));
  $('#sGo').onclick = () => {
    const dur = +$('#sDur').value*60, k = $('#sCurve').value, pool = tracks();
    const play = t => Math.max(120, Math.min(300, A(t).dur - 60));
    const near = t => pool.filter(u => u !== t && Math.abs(A(u).bpm/A(t).bpm - 1) <= 0.06).length;
    let cur = pool.slice().sort((x, y) => (near(y) - near(x)) || (A(x).energy - A(y).energy) || (A(x).bpm - A(y).bpm))[0];
    const used = new Set([cur.id]), out = [cur]; let tsum = play(cur);
    while (tsum < dur && used.size < pool.length){
      const target = curve(k, Math.min(1, tsum/dur)); let best = null, bs = -1;
      for (const t of pool){ if (used.has(t.id)) continue; const sc = AU.score(cur, t).s/100, e = 1 - Math.abs(A(t).energy - target), up = A(t).bpm >= A(cur).bpm - 0.5 ? 1 : 0.5; const s = 0.45*sc + 0.35*e + 0.2*up; if (s > bs){ bs = s; best = t; } }
      if (!best) break; used.add(best.id); out.push(best); cur = best; tsum += play(best);
    }
    let clock = 0, startPos = A(out[0]).down0; const rows = [];
    out.forEach((t, i) => { const a = A(t); let tr = null; if (i < out.length - 1){ const pl = AU.plans(t, out[i+1]); tr = pl.list[0]; }
      rows.push({t, a, clock, tr, next: out[i+1], sp: startPos});
      if (tr){ const at = AU.barT(a, tr.S + (tr.bAt||0)); clock += Math.max(60, at - startPos); startPos = AU.barT(A(out[i+1]), tr.bStart); } });
    S.stats.sets++; badge('set'); save();
    $('#sOut').innerHTML = `<div class="card"><div class="row" style="justify-content:space-between"><h2>${out.length} morceaux · ≈ ${Math.round((clock + 240)/60)} min</h2><span class="mute small">${out.length < pool.length ? (pool.length - out.length) + ' morceaux gardés en réserve' : 'Toute ta bibliothèque est utilisée'}</span></div>
      ${clock + 240 < dur*0.8 ? `<p class="setupnote" style="margin-top:10px">Pas assez de morceaux pour ${dur/60} min : ajoute-en dans la bibliothèque (compte 1 morceau pour 3 à 4 minutes).</p>` : ''}
      <div class="curve">${rows.map(r => `<i style="height:${Math.round(20 + r.a.energy*80)}%" title="${esc(r.t.name)}"></i>`).join('')}</div><p class="cap">Énergie de chaque morceau, dans l'ordre du set.</p>
      <div class="setl" style="margin-top:10px">${rows.map((r, i) => `<div class="si"><div class="tm">${fmt(r.clock)}</div><div><b>${i+1}. ${esc(r.t.name)}</b><div class="mute small">${r.a.bpm} BPM · ${esc(r.a.cam)} · énergie ${Math.round(r.a.energy*100)}</div>
        ${r.tr ? transBlock(r, i) : ''}</div>
        <div>${r.next ? `<a class="btn sm" href="#mixer" data-pair="${esc(r.t.id)}|${esc(r.next.id)}">Mixer 2 sons</a>` : ''}</div></div>`).join('')}</div>
      <div class="row" style="margin-top:14px"><button id="sCopy">Copier la feuille de set</button><span class="small mute">À coller dans tes notes, pour l'avoir à côté du FLX4.</span></div></div>`;
    setRows = rows;
  };
  let setRows = [];
  function transBlock(r, i){
    const a = r.a, b = A(r.next), tr = r.tr, sc = AU.score(r.t, r.next), pct = Math.round((a.bpm/b.bpm - 1)*1000)/10;
    const at = AU.barT(a, tr.S + (tr.bAt||0)), next = r.clock + Math.max(0, at - r.sp);
    const tempo = !tr.match ? 'Tempo : pas besoin de caler, les deux morceaux ne jouent pas ensemble.' : Math.abs(pct) < 0.1 ? 'Tempo : identique, rien à régler.' : `Tempo : mets le suivant à <b>${a.bpm} BPM</b> (TEMPO ${pct > 0 ? '+' : ''}${pct} %) ou appuie sur SYNC.`;
    return `<div class="trans">Vers le suivant : <b class="y">${esc(D.TECH[tr.id].n)}</b> (${esc(tr.r.toLowerCase())}), lance-le quand celui-ci est à <b>${fmt(at)}</b>, mesure ${tr.S + (tr.bAt||0) + 1}</div>
      <details style="margin-top:6px"><summary style="cursor:pointer;font-weight:600;font-size:15px">Détail de la transition</summary>
       <div class="row" style="margin-top:8px"><span class="chip ${sc.t.ok ? (sc.t.easy ? 'ok' : 'mid') : 'no'}">Tempo ${sc.t.d} %</span><span class="chip ${sc.k.s >= 0.85 ? 'ok' : sc.k.s >= 0.6 ? 'mid' : sc.k.r === 'inconnue' ? '' : 'no'}">${esc(a.cam || '?')} → ${esc(b.cam || '?')} : ${esc(sc.k.txt)}</span><span class="chip">Énergie ${sc.de >= 0 ? '+' : ''}${sc.de}</span></div>
       <ul class="small" style="margin:8px 0 0;padding-left:20px"><li>${tempo}</li><li>Prépare-le pendant que celui-ci joue : charge-le, pose un hot cue sur ${tr.bStart ? 'son drop (' + fmt(AU.barT(b, tr.bStart)) + ')' : 'son premier temps'}, LOW coupée.</li><li>Dans le set, la transition commence vers <b>${fmt(next)}</b>.</li></ul>
       <div data-plans="${i}"></div></details>`;
  }
  app.addEventListener('toggle', e => { const d = e.target; if (d.tagName !== 'DETAILS' || !d.open) return; const box = d.querySelector('[data-plans]'); if (!box || box.dataset.done) return;
    const r = setRows[+box.dataset.plans]; if (!r || !r.next) return; const pl = AU.plans(r.t, r.next);
    box.innerHTML = '<p class="small mute" style="margin:10px 0 0">Toutes les façons d\'enchaîner, de la plus adaptée à la moins adaptée :</p>' + plansHTML(r.t, r.next, pl); box.dataset.done = 1;
    box.onclick = ev => { const b = ev.target.closest('[data-sp]'); if (!b) return; try { AU.preview(r.t, r.next, pl.list[+b.dataset.sp]); S.stats.previews++; if (S.stats.previews >= 5) badge('preview'); save(); toast('Aperçu : 4 mesures du morceau, puis la transition'); } catch(err){ toast('Recharge les fichiers pour écouter'); } }; }, true);
  app.addEventListener('click', async e => { const p = e.target.closest('[data-pair]'); if (p){ const [a, b] = p.dataset.pair.split('|'); S.sel.a = a; S.sel.b = b; save(); return; }
    if (e.target.id === 'sCopy'){ const txt = setRows.map((r, i) => { let l = `${fmt(r.clock)}  ${i+1}. ${r.t.name} (${r.a.bpm} BPM, ${r.a.cam || '?'})`; if (r.tr) l += `\n        -> ${D.TECH[r.tr.id].n} : lance le suivant à ${fmt(AU.barT(r.a, r.tr.S + (r.tr.bAt||0)))} (mesure ${r.tr.S + (r.tr.bAt||0) + 1})`; return l; }).join('\n');
      try { await navigator.clipboard.writeText('Mon set Premier Mix\n\n' + txt); toast('Feuille de set copiée'); } catch(err){ toast('Copie impossible dans ce navigateur'); } } });
};

/* ================= PLATINES ================= */
VIEWS.platines = () => {
  if (needTracks(1)) return;
  const decks = [new AU.Deck('A'), new AU.Deck('B')];
  const deckHTML = (d, i) => `<div class="deck ${i ? 'B' : ''}" data-d="${i}"><div class="dhd"><select data-load aria-label="Morceau"><option value="">Choisir un morceau…</option>${trackOptions(null, t => hasBuf(t.id))}</select></div>
   <div class="dhd" style="margin-top:8px"><span class="dbpm" data-bpm>—</span><span class="mute" data-time>0:00</span></div>
   <canvas class="dwave" data-wave></canvas>
   <div class="row"><button class="pri" data-play>Play</button><button data-cue>Cue</button><button data-sync>Sync</button><button data-loop>Boucle 4</button><button data-echo>Écho</button></div>
   <div class="pads">${[1,2,3,4].map(n => `<button data-hot="${n-1}">Hot cue ${n}</button>`).join('')}</div>
   <div class="row"><button class="sm" data-nudge="-1">◀ Freiner</button><button class="sm" data-nudge="1">Accélérer ▶</button><span class="mute small" style="margin-left:auto">Tempo <b data-pv>0 %</b></span></div>
   <input type="range" min="-8" max="8" step="0.05" value="0" data-tempo aria-label="Tempo">
   <div class="knobs"><label>HI<input type="range" min="-1" max="1" step="0.01" value="0" data-eq="hi"></label><label>MID<input type="range" min="-1" max="1" step="0.01" value="0" data-eq="mid"></label><label>LOW<input type="range" min="-1" max="1" step="0.01" value="0" data-eq="low"></label><label>Filtre<input type="range" min="-1" max="1" step="0.01" value="0" data-flt></label></div>
   <label class="small mute">Fader<input type="range" min="0" max="1" step="0.01" value="${i ? 0 : 1}" data-fader></label></div>`;
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Platines virtuelles</h1><p>Entraîne-toi sans le FLX4, avec tes vrais morceaux. Double-clic sur un bouton EQ pour le remettre au milieu.</p></div><div class="row">${needsReload() ? reloadButton() : ''}</div></div>
   <div class="decks">${deckHTML(decks[0], 0)}<div class="mixc"><h3>Mélange</h3><div class="small mute">Décalage des temps</div><div class="phase"><i></i><b id="ph"></b></div><div class="small" id="phTxt">—</div>
    <label class="small mute">Crossfader<input type="range" min="0" max="1" step="0.01" value="0.5" id="xf"></label>
    <p class="cap">Raccourcis : Q / P = play gauche / droite.</p></div>${deckHTML(decks[1], 1)}</div></section>`;
  bindReload(() => VIEWS.platines());
  const el = i => $(`[data-d="${i}"]`);
  const ui = i => { const d = decks[i], e = el(i); if (!d.t) return; e.querySelector('[data-bpm]').textContent = d.bpm.toFixed(1); e.querySelector('[data-pv]').textContent = (d.pitch > 0 ? '+' : '') + d.pitch.toFixed(1) + ' %';
    e.querySelector('[data-play]').textContent = d.playing ? 'Pause' : 'Play'; e.querySelector('[data-loop]').classList.toggle('on', !!d.loop);
    e.querySelectorAll('[data-hot]').forEach(b => b.classList.toggle('set', d.hot[+b.dataset.hot] != null)); };
  decks.forEach((d, i) => d.ensure());
  const xf = v => { decks[0].xf(Math.min(1, Math.cos(v*Math.PI/2)*1.414)); decks[1].xf(Math.min(1, Math.sin(v*Math.PI/2)*1.414)); };
  xf(0.5); decks[0].fader(1); decks[1].fader(0);
  app.addEventListener('change', e => { const dd = e.target.closest('[data-d]'); if (!dd) return; const i = +dd.dataset.d, d = decks[i];
    if (e.target.matches('[data-load]') && e.target.value){ d.load(lib()[e.target.value]); dd.querySelector('[data-tempo]').value = 0; ui(i); } });
  app.addEventListener('input', e => { if (e.target.id === 'xf') return xf(+e.target.value); const dd = e.target.closest('[data-d]'); if (!dd) return; const i = +dd.dataset.d, d = decks[i], t = e.target;
    if (t.matches('[data-tempo]')){ d.setPitch(+t.value); ui(i); } else if (t.matches('[data-eq]')) d.eq(t.dataset.eq, +t.value); else if (t.matches('[data-flt]')) d.filter(+t.value); else if (t.matches('[data-fader]')) d.fader(+t.value); });
  app.addEventListener('dblclick', e => { const t = e.target.closest('[data-eq],[data-flt]'); if (t){ t.value = 0; t.dispatchEvent(new Event('input', {bubbles:true})); } });
  app.addEventListener('click', e => { const dd = e.target.closest('[data-d]'); if (!dd) return; const i = +dd.dataset.d, d = decks[i], b = e.target.closest('button,canvas'); if (!b || !d.t) return;
    if (b.matches('[data-play]')) d.play(); else if (b.matches('[data-cue]')) d.cuePress(); else if (b.matches('[data-sync]')){ if (d.syncTo(decks[1-i]) === false) toast('Tempos trop éloignés pour SYNC'); dd.querySelector('[data-tempo]').value = d.pitch; }
    else if (b.matches('[data-loop]')) d.toggleLoop(4); else if (b.matches('[data-echo]')){ b.classList.toggle('on'); d.echo(b.classList.contains('on')); }
    else if (b.matches('[data-hot]')) d.setHot(+b.dataset.hot); else if (b.matches('[data-nudge]')) d.nudge(+b.dataset.nudge*0.02);
    else if (b.matches('[data-wave]')){ const r = b.getBoundingClientRect(); d.seek(d.snap((e.clientX - r.left)/r.width*A(d.t).dur)); }
    ui(i); });
  const kk = e => { if (e.target.closest('input,select')) return; if (e.key === 'q' || e.key === 'Q'){ decks[0].t && decks[0].play(); ui(0); } if (e.key === 'p' || e.key === 'P'){ decks[1].t && decks[1].play(); ui(1); } };
  document.addEventListener('keydown', kk); cleanup.push(() => document.removeEventListener('keydown', kk));
  let raf = 0, lastT = performance.now();
  const loop = () => { const now = performance.now(); if (decks.some(d => d.playing)){ S.stats.deckSec += (now - lastT)/1000; if (S.stats.deckSec > 600) badge('decks'); } lastT = now;
    decks.forEach((d, i) => { if (!d.t) return; const e = el(i), p = d.now(); e.querySelector('[data-time]').textContent = fmt(p) + ' / ' + fmt(A(d.t).dur); drawWave(e.querySelector('[data-wave]'), d.t, {head: p, color: i ? '#ff8a3d' : '#3cc4ff', marks: false}); });
    const [a, b] = decks; if (a.t && b.t && a.playing && b.playing){ const same = Math.abs(a.bpm - b.bpm) < 0.15; let ph = b.phase() - a.phase(); if (ph > 0.5) ph -= 1; if (ph < -0.5) ph += 1; const ms = ph*60/a.bpm*1000;
      $('#ph').style.left = `calc(${50 + ph*90}% - 10px)`; $('#phTxt').textContent = !same ? `BPM différents (${(b.bpm - a.bpm).toFixed(1)}) : les temps vont dériver` : Math.abs(ms) < 15 ? 'Calé !' : `B ${ms > 0 ? 'en avance' : 'en retard'} de ${Math.abs(Math.round(ms))} ms`; }
    else { $('#phTxt').textContent = 'Lance les deux platines pour voir le décalage'; }
    raf = requestAnimationFrame(loop); };
  raf = requestAnimationFrame(loop);
  const saveIv = setInterval(save, 15000);
  cleanup.push(() => { cancelAnimationFrame(raf); clearInterval(saveIv); decks.forEach(d => d.stop()); save(); });
};

/* ================= STUDIO ================= */
VIEWS.studio = () => {
  if (needTracks(1)) return;
  const files = () => tracks().filter(t => !t.manual);
  let P = S.project && S.project.clips && S.project.v === 2 ? S.project : null;
  if (!P){ const f = files()[0]; P = S.project = {v:2, bpm: f ? Math.round(A(f).bpm) : 124, clips: [], lanes: [0.85,0.85,0.85,0.85]}; }
  let sel = null, raf = 0, t0 = 0;
  const COL = ['#3cc4ff','#ff8a3d','#e6ff3a','#5ee08a'];
  const FADES = [[0,'Directe'],[1,'Fondu 1 mesure'],[4,'Fondu 4 mesures'],[8,'Fondu 8 mesures']];
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Studio : crée ton morceau</h1><p>Assemble des passages de plusieurs morceaux. Tout est calé sur des phrases de 8 mesures et remis au même tempo <b>sans changer la hauteur du son</b>.</p></div>
   <div class="row">${needsReload() ? reloadButton() : ''}</div></div>
   <div class="card" style="border-color:var(--hot)"><h2>Assistant</h2><p class="mute small" style="margin-top:4px">Le plus simple pour un bon résultat : choisis deux morceaux et un modèle, l'assistant construit l'édit comme le ferait un DJ.</p>
    <div class="grid3" style="margin-top:10px"><label class="f">Morceau A<select id="wA">${trackOptions(null, t => !t.manual)}</select></label><label class="f">Morceau B<select id="wB">${trackOptions(null, t => !t.manual)}</select></label>
     <label class="f">Modèle<select id="wT"><option value="trans">Transition A → B (échange des basses)</option><option value="echo">Fin de A en écho puis drop de B</option><option value="ext">Version longue de A (intro DJ rallongée)</option><option value="drops">Drop de A puis drop de B</option></select></label></div>
    <div id="wInfo" class="small" style="margin-top:8px"></div>
    <div class="row" style="margin-top:10px"><button class="pri" id="wGo">Créer l'édit</button><span class="mute small">Remplace le projet en cours.</span></div></div>
   <div class="grid2" style="margin-top:16px"><div class="card"><h3>Ajouter un passage à la main</h3>
    <div class="grid2" style="gap:10px"><label class="f" style="grid-column:1/-1">Morceau<select id="cT">${trackOptions(null, t => !t.manual)}</select></label>
     <label class="f" style="grid-column:1/-1">Phrase (8 mesures)<select id="cP"></select></label>
     <label class="f">Longueur<select id="cL"><option value="4">4 mesures</option><option value="8" selected>8 mesures</option><option value="16">16 mesures</option><option value="32">32 mesures</option></select></label>
     <label class="f">Répéter<select id="cR"><option>1</option><option>2</option><option>4</option></select></label>
     <label class="f">Son<select id="cM"><option value="full">Complet</option><option value="nobass">Sans les basses</option><option value="bassonly">Que les basses</option></select></label>
     <label class="f">Piste<select id="cLn"><option value="0">Piste 1</option><option value="1">Piste 2</option><option value="2">Piste 3</option><option value="3">Piste 4</option></select></label>
     <label class="f">Entrée<select id="cFi">${FADES.map(([v,n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>
     <label class="f">Sortie<select id="cFo">${FADES.map(([v,n]) => `<option value="${v}">${n}</option>`).join('')}</select></label>
     <label class="f" style="grid-column:1/-1">Placer à la mesure<input type="number" id="cAt" min="1" step="1" value="1"></label></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="cAdd">Ajouter</button></div></div>
   <div class="card"><h3>Projet</h3><div class="row"><label class="f">Tempo du projet (BPM)<input type="number" id="pBpm" min="60" max="200" step="0.5" value="${P.bpm}" style="width:120px"></label><span class="mute small" id="pInfo"></span></div>
    <div class="row" style="margin-top:12px"><button class="pri" id="pPlay">Écouter</button><button id="pStop">Stop</button><button id="pExp">Exporter le morceau</button><button id="pClear">Tout effacer</button></div>
    <div id="expBox" class="cap"></div><div id="warn" class="small" style="margin-top:8px"></div>
    <div id="clipEd" style="margin-top:12px"></div></div></div>
   <div class="lanes" style="margin-top:16px" id="lanes"></div>
   <p class="cap">Pour un résultat propre : vérifie d'abord la grille de chaque morceau (Bibliothèque, Détails, « Vérifier la grille »). Une grille décalée d'un temps suffit à rater un édit.</p></section>`;
  const fillP = () => { const t = lib()[$('#cT').value]; if (!t) { $('#cP').innerHTML = ''; return; } const a = A(t); $('#cP').innerHTML = a.phrases.map(p => `<option value="${p.bar}">Mesure ${p.bar + 1} · ${p.lvl} · ${fmt(AU.barT(a, p.bar))}${p.bar === a.drop ? ' (drop)' : p.bar === a.brk ? ' (break)' : p.bar === 0 ? ' (début)' : p.bar === a.outro ? ' (outro)' : ''}</option>`).join(''); };
  $('#cT').onchange = fillP; fillP();
  const fl = files(); if (fl.length > 1){ let best = -1; for (const x of fl) for (const y of fl){ if (x === y) continue; const sc = AU.score(x, y).s; if (sc > best){ best = sc; $('#wA').value = x.id; $('#wB').value = y.id; } } }
  const wInfo = () => { const ta = lib()[$('#wA').value], tb = lib()[$('#wB').value]; if (!ta || !tb){ $('#wInfo').textContent = ''; return; } if (ta === tb && $('#wT').value !== 'ext'){ $('#wInfo').innerHTML = '<span class="chip mid">Choisis deux morceaux différents</span>'; return; }
    const sc = AU.score(ta, tb), m = $('#wT').value; const need = m === 'trans' || m === 'drops';
    $('#wInfo').innerHTML = m === 'ext' ? '<span class="mute">Seul le morceau A est utilisé.</span>' : `<span class="chip ${sc.t.ok ? (sc.t.easy ? 'ok' : 'mid') : 'no'}">Tempo ${sc.t.d} %</span> <span class="chip ${sc.k.s >= 0.85 ? 'ok' : sc.k.s >= 0.6 ? 'mid' : 'no'}">${esc(sc.k.txt)}</span> ${need && (sc.t.d > 8 || sc.k.s < 0.6) ? '<span class="mute"> Ces deux morceaux vont mal ensemble pour ce modèle : prends plutôt « Fin de A en écho », ou d\'autres morceaux (onglet Trouve la suite).</span>' : ''}`; };
  ['#wA','#wB','#wT'].forEach(k => $(k).onchange = wInfo); wInfo();
  const total = () => Math.max(32, AU.projLen(P) + 8);
  const warn = () => { const out = []; const ids = [...new Set(P.clips.map(c => c.track))];
    ids.forEach(id => { const t = lib()[id]; if (!t) return; const d = Math.abs(P.bpm/A(t).bpm - 1)*100; if (d > 10) out.push(`${esc(t.name)} est étiré de ${d.toFixed(0)} % : le son risque de se dégrader.`); });
    for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++){ const a = lib()[ids[i]], b = lib()[ids[j]]; if (!a || !b) continue; const over = P.clips.some(x => x.track === a.id && P.clips.some(y => y.track === b.id && y.at < x.at + x.len*(x.reps||1) && x.at < y.at + y.len*(y.reps||1) && y.mode !== 'bassonly' && x.mode !== 'bassonly')); if (over && AU.keyRel(A(a).cam, A(b).cam).s < 0.6) out.push(`${esc(a.name)} et ${esc(b.name)} se superposent avec des clés qui frottent.`); }
    $('#warn').innerHTML = out.map(x => `<div class="chip mid" style="white-space:normal;margin:2px 0">${x}</div>`).join(''); };
  const draw = () => {
    const bw = Math.max(16, Math.min(30, (($('#lanes').clientWidth || 800) - 100)/Math.min(total(), 48)));
    const N = total(), name = id => (lib()[id] || {}).name || 'Morceau absent';
    $('#pInfo').textContent = `${AU.projLen(P)} mesures · ${fmt(AU.projLen(P)*240/P.bpm)}`;
    $('#lanes').innerHTML = `<div style="min-width:${80 + N*bw}px;--bw:${bw}px" id="lanesIn">
      <div class="ruler"><span></span><div class="track">${Array.from({length: Math.ceil(N/8)}, (_, k) => `<span style="left:${k*8*bw}px">${k*8+1}</span>`).join('')}</div></div>
      ${[0,1,2,3].map(l => `<div class="lane" style="margin-top:6px"><span class="lname">Piste ${l+1}<input type="range" min="0" max="1.2" step="0.01" value="${P.lanes[l] ?? 0.85}" data-lg="${l}" aria-label="Volume piste ${l+1}"></span><div class="track" data-lane="${l}" style="background:repeating-linear-gradient(90deg,var(--panel2) 0 calc(var(--bw)*8 - 2px),#3a3f4a calc(var(--bw)*8 - 2px) calc(var(--bw)*8))">
        ${P.clips.map((c, ci) => c.lane !== l ? '' : `<div class="clip ${sel===ci?'sel':''}" data-ci="${ci}" style="left:${c.at*bw}px;width:${c.len*(c.reps||1)*bw - 2}px;background:${COL[l]};${c.fin ? `-webkit-mask-image:linear-gradient(90deg,rgba(0,0,0,.35),#000 ${Math.min(100, c.fin/(c.len*(c.reps||1))*100)}%);` : ''}${c.fout ? `mask-image:linear-gradient(270deg,rgba(0,0,0,.35),#000 ${Math.min(100, c.fout/(c.len*(c.reps||1))*100)}%);` : ''}" title="${esc(name(c.track))}">${esc(name(c.track))}${c.mode !== 'full' ? ' · ' + (c.mode === 'nobass' ? 'sans basses' : 'basses') : ''}</div>`).join('')}
      </div></div>`).join('')}<div class="head" id="head" style="left:78px;display:none"></div></div>`;
    const c = P.clips[sel];
    $('#clipEd').innerHTML = c ? `<div class="card" style="background:var(--panel2)"><b>Passage sélectionné</b> <span class="mute small">${esc(name(c.track))} · mesure ${c.src + 1} · ${c.len} mes. ×${c.reps||1}</span>
      <div class="row" style="margin-top:8px"><button class="sm" data-mv="-8">◀ 8 mesures</button><button class="sm" data-mv="-1">◀ 1</button><button class="sm" data-mv="1">1 ▶</button><button class="sm" data-mv="8">8 mesures ▶</button><button class="sm" data-ln="-1">Piste ↑</button><button class="sm" data-ln="1">Piste ↓</button><button class="sm" data-dup>Dupliquer après</button><button class="sm" data-rm>Supprimer</button></div>
      <div class="row" style="margin-top:8px"><label class="small mute">Entrée <select data-cf="fin">${FADES.map(([v,n]) => `<option value="${v}"${(c.fin||0)==v?' selected':''}>${n}</option>`).join('')}</select></label><label class="small mute">Sortie <select data-cf="fout">${FADES.map(([v,n]) => `<option value="${v}"${(c.fout||0)==v?' selected':''}>${n}</option>`).join('')}</select></label>
      <label class="small mute">Son <select data-cf="mode"><option value="full"${c.mode==='full'?' selected':''}>Complet</option><option value="nobass"${c.mode==='nobass'?' selected':''}>Sans les basses</option><option value="bassonly"${c.mode==='bassonly'?' selected':''}>Que les basses</option></select></label>
      <label class="small mute">Volume <input type="range" min="0" max="1.5" step="0.01" value="${c.vol ?? 1}" data-cv style="width:110px"></label></div></div>` : '<p class="mute small">Clique un passage sur la grille pour le déplacer ou le modifier. Clique une case vide pour y placer le prochain.</p>';
    warn(); save();
  };
  const clip = (t, src, len, o = {}) => ({track: t.id, src, len, reps: 1, mode: 'full', lane: 0, at: 0, vol: 1, fin: 0, fout: 0, ...o});
  $('#wGo').onclick = () => {
    const ta = lib()[$('#wA').value], tb = lib()[$('#wB').value], m = $('#wT').value; if (!ta || (!tb && m !== 'ext')) return;
    const a = A(ta), b = tb ? A(tb) : null; const f8 = v => Math.max(0, Math.floor(v/8)*8);
    P.bpm = Math.round(a.bpm*2)/2; $('#pBpm').value = P.bpm; P.clips = [];
    if (m === 'trans'){
      const o = Math.min(f8(a.outro), f8(a.bars - 16)), lead = Math.max(0, o - 16), iB = Math.max(16, Math.min(32, f8(b.introEnd) || 16));
      P.clips.push(clip(ta, lead, o - lead, {at:0, lane:0}));
      P.clips.push(clip(ta, o, 8, {at:o - lead, lane:0}));
      P.clips.push(clip(ta, o + 8, 8, {at:o - lead + 8, lane:0, mode:'nobass', fout:8}));
      P.clips.push(clip(tb, 0, 8, {at:o - lead, lane:1, mode:'nobass', fin:8}));
      P.clips.push(clip(tb, 8, iB - 8 + 16, {at:o - lead + 8, lane:1}));
    } else if (m === 'echo'){
      const o = Math.min(f8(a.outro), f8(a.bars - 8)), lead = Math.max(0, o - 16), d = f8(b.drop || b.introEnd || 0);
      P.clips.push(clip(ta, lead, o - lead, {at:0, lane:0}));
      P.clips.push(clip(ta, o, 8, {at:o - lead, lane:0, fout:4}));
      P.clips.push(clip(tb, Math.max(0, d - 8), 8, {at:o - lead + 4, lane:1, mode:'nobass', fin:4}));
      P.clips.push(clip(tb, d, 16, {at:o - lead + 12, lane:1}));
    } else if (m === 'ext'){
      P.clips.push(clip(ta, 0, 8, {at:0, lane:0, reps:2}));
      P.clips.push(clip(ta, 0, Math.min(a.bars, f8(a.drop) + 16), {at:16, lane:0}));
    } else {
      const dA = f8(a.drop), dB = f8(b.drop);
      P.clips.push(clip(ta, Math.max(0, dA - 8), 24, {at:0, lane:0}));
      P.clips.push(clip(ta, dA + 16, 8, {at:24, lane:0, mode:'nobass', fout:8}));
      P.clips.push(clip(tb, Math.max(0, dB - 8), 8, {at:24, lane:1, mode:'nobass', fin:8}));
      P.clips.push(clip(tb, dB, 16, {at:32, lane:1}));
    }
    sel = null; draw(); toast('Édit créé. Clique « Écouter ».');
  };
  $('#cAdd').onclick = () => { const id = $('#cT').value; if (!id) return; const c = clip(lib()[id], +$('#cP').value, +$('#cL').value, {reps:+$('#cR').value, mode:$('#cM').value, lane:+$('#cLn').value, at:Math.max(0, (+$('#cAt').value || 1) - 1), fin:+$('#cFi').value, fout:+$('#cFo').value});
    P.clips.push(c); sel = P.clips.length - 1; $('#cAt').value = c.at + c.len*c.reps + 1; draw(); };
  $('#pBpm').onchange = e => { const v = +e.target.value; if (v >= 60 && v <= 200){ P.bpm = v; draw(); } };
  $('#lanes').addEventListener('click', e => { const c = e.target.closest('[data-ci]'); if (c){ sel = +c.dataset.ci; draw(); return; } const tr = e.target.closest('[data-lane]'); if (tr && !e.target.closest('input')){ const r = tr.getBoundingClientRect(), bw = parseFloat($('#lanesIn').style.getPropertyValue('--bw')); const bar = Math.floor((e.clientX - r.left)/bw/8)*8; $('#cAt').value = bar + 1; $('#cLn').value = tr.dataset.lane; sel = null; draw(); toast('Prochain passage : piste ' + (+tr.dataset.lane + 1) + ', mesure ' + (bar + 1)); } });
  $('#lanes').addEventListener('input', e => { const g = e.target.closest('[data-lg]'); if (g){ P.lanes[+g.dataset.lg] = +g.value; save(); } });
  $('#clipEd').addEventListener('click', e => { const c = P.clips[sel]; if (!c) return; const t = e.target.closest('button'); if (!t) return;
    if (t.dataset.mv) c.at = Math.max(0, c.at + +t.dataset.mv); else if (t.dataset.ln) c.lane = Math.max(0, Math.min(3, c.lane + +t.dataset.ln)); else if (t.hasAttribute('data-dup')){ P.clips.push({...c, at: c.at + c.len*(c.reps||1)}); sel = P.clips.length - 1; } else if (t.hasAttribute('data-rm')){ P.clips.splice(sel, 1); sel = null; } draw(); });
  $('#clipEd').addEventListener('change', e => { const c = P.clips[sel]; const f = e.target.closest('[data-cf]'); if (!c || !f) return; c[f.dataset.cf] = f.dataset.cf === 'mode' ? f.value : +f.value; draw(); });
  $('#clipEd').addEventListener('input', e => { if (e.target.matches('[data-cv]')){ P.clips[sel].vol = +e.target.value; save(); } });
  const missing = () => P.clips.filter(c => !hasBuf(c.track)).length;
  const stop = () => { AU.stopProject(); cancelAnimationFrame(raf); const h = $('#head'); if (h) h.style.display = 'none'; };
  const prep = async () => { $('#expBox').textContent = 'Mise au tempo des passages…'; await AU.prepareProject(P, f => $('#expBox').textContent = 'Mise au tempo des passages : ' + Math.round(f*100) + ' %'); $('#expBox').textContent = ''; };
  $('#pPlay').onclick = async () => { if (!P.clips.length) return toast('Ajoute au moins un passage'); if (missing()) return toast('Recharge les fichiers des morceaux utilisés'); stop(); $('#pPlay').disabled = true; await prep(); $('#pPlay').disabled = false; t0 = AU.playProject(P);
    const tick = () => { const lin = $('#lanesIn'); if (!lin) return; const bw = parseFloat(lin.style.getPropertyValue('--bw')); const bar = (AU.ac().currentTime - t0)/(240/P.bpm); const h = $('#head'); if (!h) return; h.style.display = 'block'; h.style.left = (78 + bar*bw) + 'px'; if (bar > AU.projLen(P) + 0.5){ stop(); return; } raf = requestAnimationFrame(tick); }; tick(); };
  $('#pStop').onclick = stop;
  $('#pClear').onclick = () => { if ($('#pClear').dataset.sure){ P.clips = []; sel = null; stop(); draw(); $('#pClear').textContent = 'Tout effacer'; delete $('#pClear').dataset.sure; } else { $('#pClear').dataset.sure = 1; $('#pClear').textContent = 'Confirmer l\'effacement'; } };
  $('#pExp').onclick = async () => {
    if (!P.clips.length) return toast('Ajoute au moins un passage'); if (missing()) return toast('Recharge les fichiers des morceaux utilisés');
    const dl = STANDALONE ? null : await cap('downloads'); if (!dl && !STANDALONE){ $('#expBox').textContent = 'L\'export n\'est pas disponible dans cette vue.'; return; }
    stop(); $('#pExp').disabled = true; await prep();
    try { $('#expBox').textContent = 'Mixage du morceau…'; const buf = await AU.renderProject(P);
      if (STANDALONE){ saveLocal('premier-mix-edit-' + Math.round(P.bpm) + 'bpm.wav', AU.wav(buf)); $('#expBox').textContent = 'Fichier WAV téléchargé. Glisse-le dans rekordbox pour le jouer.'; }
      else { $('#expBox').textContent = 'Enregistrement (prend la durée du morceau, ' + fmt(buf.duration) + ')…'; const {blob, ext} = await AU.recordBuffer(buf, f => $('#expBox').textContent = 'Enregistrement : ' + Math.round(f*100) + ' %'); $('#expBox').textContent = 'Prêt. Confirme l\'enregistrement du fichier.'; await dl.save({filename: 'premier-mix-edit-' + Math.round(P.bpm) + 'bpm.' + ext, data: blob}); $('#expBox').textContent = 'Fichier enregistré. Glisse-le dans rekordbox pour le jouer.'; }
      S.stats.exports++; badge('studio'); save();
    } catch(e){ $('#expBox').textContent = e && e.code === 'declined' ? 'Enregistrement annulé.' : 'L\'export a échoué dans ce navigateur. Essaie avec Chrome ou Edge.'; }
    $('#pExp').disabled = false; };
  bindReload(() => VIEWS.studio());
  cleanup.push(stop);
  if (!files().length){ $('#wGo').disabled = true; $('#cAdd').disabled = true; $('#wInfo').innerHTML = '<span class="chip mid">Le Studio a besoin de vrais fichiers audio : dépose-les dans la Bibliothèque.</span>'; }
  draw();
};

/* ================= AIDE ================= */
VIEWS.depannage = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Dépannage</h1><p>Les problèmes les plus courants et quoi faire, dans l'ordre.</p></div></div>
   ${D.TROUBLE.map(([q, l]) => `<details class="q"><summary>${esc(q)}</summary><ul>${l.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>`).join('')}
   <p class="cap" style="margin-top:14px">Toujours bloqué ? Le site de Pioneer DJ propose le manuel et les mises à jour du DDJ-FLX4 et de rekordbox.</p></section>`;
};
VIEWS.glossaire = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Glossaire</h1><p>Tous les mots du DJ, expliqués simplement.</p></div><input id="gq" placeholder="Chercher un mot" aria-label="Chercher un mot"></div><div class="gl" id="gl"></div></section>`;
  const draw = q => { q = (q || '').toLowerCase(); $('#gl').innerHTML = D.GLOSSARY.filter(([w, d]) => !q || (w + ' ' + d).toLowerCase().includes(q)).map(([w, d]) => `<div><b>${esc(w)}</b>${esc(d)}</div>`).join('') || '<p class="mute">Aucun mot trouvé.</p>'; };
  $('#gq').oninput = e => draw(e.target.value); draw('');
};
function ficheHTML(l, full){
  const strip = s => s.replace(/<[^>]+>/g, '');
  const body = `<h2>Niveau ${l.id} · ${esc(l.name)}</h2><p><i>${esc(l.goal)}</i></p><ol>${l.steps.map(s => `<li><b>${esc(s.t)}</b> : ${esc(strip(((S.setup === 'nocasque' && s.dn) ? s.dn : s.d).join(' ')))}</li>`).join('')}</ol><h3>Test de passage</h3><ul>${l.test.map(t => `<li>${esc(t)}</li>`).join('')}</ul>`;
  return full ? `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>Fiche niveau ${l.id} - Premier Mix</title><style>body{font:15px/1.5 Arial,sans-serif;max-width:760px;margin:30px auto;padding:0 20px;color:#111}h2{margin-bottom:4px}li{margin-bottom:6px}</style></head><body><p style="color:#666">Premier Mix · coach DJ pour DDJ-FLX4</p>${body}</body></html>` : body;
}
VIEWS.fiches = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>Fiches de révision</h1><p>Une fiche par niveau, à garder à côté du contrôleur. Télécharge-la puis imprime-la depuis ton navigateur.</p></div></div>
   <div class="grid3">${D.LEVELS.map(l => `<div class="card"><div class="chip ${S.passed[l.id] ? 'ok' : ''}">${S.passed[l.id] ? 'Validé' : l.short}</div><h2 style="margin:10px 0 4px">${esc(l.name)}</h2><p class="mute small">${esc(l.goal)}</p><div class="row"><button class="sm" data-see="${l.id}">Voir</button><button class="sm pri" data-dl="${l.id}" hidden>Télécharger</button></div></div>`).join('')}</div></section>`;
  if (STANDALONE) $$('[data-dl]').forEach(b => b.hidden = false); else cap('downloads').then(dl => { if (dl) $$('[data-dl]').forEach(b => b.hidden = false); });
  app.addEventListener('click', async e => { const s = e.target.closest('[data-see]'), d = e.target.closest('[data-dl]');
    if (s){ const l = D.LEVELS[+s.dataset.see]; modal(`<div class="fiche">${ficheHTML(l)}</div><div class="row" style="margin-top:12px"><button id="mClose">Fermer</button></div>`); $('#mClose').onclick = closeModal; }
    if (d && STANDALONE){ const l = D.LEVELS[+d.dataset.dl]; saveLocal('fiche-niveau-' + l.id + '-premier-mix.html', ficheHTML(l, true)); return; }
    if (d){ const l = D.LEVELS[+d.dataset.dl], dl = await cap('downloads'); if (!dl) return; try { await dl.save({filename: 'fiche-niveau-' + l.id + '-premier-mix.html', data: ficheHTML(l, true)}); toast('Fiche enregistrée'); } catch(err){ if (err && err.code !== 'declined') toast('Téléchargement impossible ici'); } } });
};
VIEWS.apropos = () => {
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>À propos</h1></div></div><div class="grid2">
   <div class="card"><h3>Ce que fait Premier Mix</h3><p>Un parcours de 5 niveaux, du premier jour au premier set devant du monde, et des outils qui analysent tes propres morceaux pour te dire quoi enchaîner, quand et comment.</p>
   <h3 style="margin-top:14px">Tes morceaux restent chez toi</h3><p>L'analyse se fait dans ton navigateur. Les fichiers audio ne sont jamais envoyés.${STANDALONE ? '' : ' Seul le bouton « Demander des idées à Claude » envoie le titre, le BPM et la clé du morceau choisi.'}</p></div>
   <div class="card"><h3>Précision de l'analyse</h3><p>Le BPM est fiable sur la musique électronique et le rap. La clé et le plan du morceau (intro, drop, outro) sont des estimations : en cas de doute, rekordbox et tes oreilles ont le dernier mot. Tu peux corriger chaque valeur dans la Bibliothèque.</p>
   <h3 style="margin-top:14px">Marques</h3><p>Premier Mix est un outil indépendant, non affilié à Pioneer DJ ou AlphaTheta. DDJ-FLX4 et rekordbox sont des marques de leurs propriétaires, citées pour indiquer la compatibilité.</p></div></div></section>`;
};

/* ================= PROFIL ================= */
VIEWS.profil = () => {
  const lvs = D.LEVELS;
  app.innerHTML = `<section class="view"><div class="vhead"><div><h1>${S.name ? esc(S.name) : 'Ton profil'}</h1><p>Ta progression ${DB ? 'est enregistrée sur ton compte' : 'est enregistrée dans ce navigateur'}.</p></div></div>
   <div class="grid2"><div class="card"><h3>Réglages</h3><div class="grid2" style="gap:10px"><label class="f">Prénom<input id="pName" value="${esc(S.name)}"></label><label class="f">Installation<select id="pSetup"><option value="casque"${S.setup==='casque'?' selected':''}>Enceintes + casque</option><option value="nocasque"${S.setup==='nocasque'?' selected':''}>Enceinte sur la prise casque</option></select></label></div>
    <h3 style="margin-top:16px">Progression</h3>${lvs.map(l => { const n = (S.done[l.id]||[]).length, T = l.steps.length; return `<div class="lvprog"><span>${l.short} · ${esc(l.name)}</span><span class="pbar"><i style="width:${S.passed[l.id] ? 100 : n/T*100}%"></i></span><span class="small ${S.passed[l.id]?'y':'mute'}">${S.passed[l.id] ? 'Validé' : n + '/' + T}</span></div>`; }).join('')}</div>
   <div class="card"><h3>Statistiques</h3><div class="grid2" style="gap:10px">
    <div><div class="stat">${Object.keys(lib()).length}</div><div class="mute small">morceaux analysés</div></div><div><div class="stat">${S.stats.earOk}/${S.stats.ear}</div><div class="mute small">exercices d'oreille réussis</div></div>
    <div><div class="stat">${Math.round(S.stats.deckSec/60)}</div><div class="mute small">minutes aux platines virtuelles</div></div><div><div class="stat">${S.stats.previews}</div><div class="mute small">aperçus de transition écoutés</div></div>
    <div><div class="stat">${Object.keys(S.defis).length}</div><div class="mute small">défis réussis</div></div><div><div class="stat">${S.stats.exports}</div><div class="mute small">morceaux créés</div></div></div></div></div>
   <h2 style="margin:22px 0 10px">Badges</h2><div class="badges">${D.BADGES.map(([id, n, d]) => `<div class="badge ${S.badges[id]?'got':''}"><div class="ic">${S.badges[id] ? '✓' : '·'}</div><b>${esc(n)}</b><div class="mute small">${esc(d)}</div></div>`).join('')}</div>
   <div class="row" style="margin-top:24px"><button id="pReset">Recommencer de zéro</button><span class="mute small">Efface la progression (pas ta bibliothèque).</span></div></section>`;
  $('#pName').onchange = e => { S.name = e.target.value.trim().slice(0, 40); save(); };
  $('#pSetup').onchange = e => { S.setup = e.target.value; save(); toast('Les leçons sont adaptées à ton installation'); };
  $('#pReset').onclick = e => { const b = e.target; if (b.dataset.sure){ const keepLib = true; S = JSON.parse(JSON.stringify(DEF)); save(); route(); } else { b.dataset.sure = 1; b.textContent = 'Confirmer : tout recommencer'; } };
};

route();
}
