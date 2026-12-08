/* Premier Mix — moteur audio : bibliothèque, analyse, plans de transition, aperçus, platines, studio, sons d'exercice. */
window.PM_AUDIO = (() => {
'use strict';
let ctx = null, master = null;
function ac(){
  if (!ctx){
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.9;
    const comp = ctx.createDynamicsCompressor(); comp.threshold.value = -6; comp.ratio.value = 4;
    master.connect(comp); comp.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume().catch(()=>{});
  return ctx;
}
const out = () => (ac(), master);

/* ---------- bibliothèque ---------- */
const buffers = new Map();      // id -> AudioBuffer (session uniquement)
let lib = {};                    // id -> {id,name,size,added,a:analyse}
try { lib = JSON.parse(localStorage.getItem('pm_lib') || '{}') || {}; } catch(e){ lib = {}; }
const saveLib = () => { try { localStorage.setItem('pm_lib', JSON.stringify(lib)); } catch(e){} };
const idOf = f => (f.name + '_' + f.size).replace(/[^\w.-]+/g, '_');

let worker = null; const pending = new Map();
function getWorker(){
  if (!worker){
    worker = new Worker('js/worker.js');
    worker.onmessage = ev => { const m = ev.data, p = pending.get(m.id); if (!p) return;
      if (m.type === 'progress') p.prog && p.prog(m.v);
      else if (m.type === 'done'){ pending.delete(m.id); p.res(m.result); }
      else if (m.type === 'error'){ pending.delete(m.id); p.rej(new Error(m.message)); } };
  }
  return worker;
}
async function render(buf, sr, lowpass){
  const len = Math.ceil(buf.duration * sr);
  const oc = new OfflineAudioContext(1, len, sr);
  const s = oc.createBufferSource(); s.buffer = buf;
  if (lowpass){ const f = oc.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 150; f.Q.value = 0.7; const f2 = oc.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 150; f2.Q.value = 0.7; s.connect(f); f.connect(f2); f2.connect(oc.destination); }
  else s.connect(oc.destination);
  s.start(0);
  const r = await oc.startRendering();
  return r.getChannelData(0);
}
async function addFile(file, prog){
  const id = idOf(file);
  prog && prog(0.02);
  const data = await file.arrayBuffer();
  const buf = await ac().decodeAudioData(data);
  buffers.set(id, buf);
  if (lib[id] && lib[id].a && lib[id].v === 3){ prog && prog(1); return lib[id]; }
  prog && prog(0.08);
  const sr = 22050;
  const full = await render(buf, sr, false), low = await render(buf, sr, true);
  const a = await new Promise((res, rej) => { pending.set(id, {res, rej, prog: v => prog && prog(0.1 + v*0.9)}); getWorker().postMessage({id, full, low, sr}, [full.buffer, low.buffer]); });
  lib[id] = {id, name: file.name.replace(/\.[^.]+$/, ''), size: file.size, added: Date.now(), v: 3, a, ...(lib[id] ? {bpmFix: lib[id].bpmFix, keyFix: lib[id].keyFix} : {})};
  saveLib();
  return lib[id];
}
/* morceau sans fichier (Spotify, Apple Music…) : plan type estimé */
function makeManual(o, save=true){
  const bpm = +o.bpm, barSec = 240/bpm, dur = o.dur > 30 ? o.dur : 240, bars = Math.max(32, Math.floor(dur/barSec/8)*8);
  const e = o.energy ?? 0.65, phrases = [];
  for (let b = 0; b < bars; b += 8){
    const lvl = b < 16 || b >= bars - 16 ? 'calme' : (b >= Math.round(bars*0.45/8)*8 && b < Math.round(bars*0.45/8)*8 + 8) ? 'calme' : b >= Math.round(bars*0.55/8)*8 ? 'fort' : 'groove';
    phrases.push({bar:b, len:8, e: lvl === 'fort' ? 0.9 : lvl === 'groove' ? 0.65 : 0.4, low: lvl === 'calme' ? 0.4 : 0.9, lvl});
  }
  const brk = Math.round(bars*0.45/8)*8, drop = Math.round(bars*0.55/8)*8;
  const wf = [], wl = []; for (let i = 0; i < 400; i++){ const bar = Math.floor(i/400*bars); const p = phrases[Math.min(phrases.length-1, Math.floor(bar/8))]; wf.push(Math.round(p.e*90)); wl.push(Math.round(p.low*p.e*90)); }
  const id = 'm_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2,6);
  const t = {id, name: String(o.name).slice(0, 120), manual: true, src: o.src || 'manuel', added: Date.now(), v: 3,
    a: {bpm, beat: 0, down0: 0, dur, bars, key: {name:'', camelot: o.cam || '', conf: o.cam ? 1 : 0}, energy: e, phrases, introEnd: 16, outro: bars - 16, drop, brk, wf, wl, barE: [], generic: true}};
  if (!save) return t;
  lib[id] = t; saveLib(); return t;
}
const addManual = o => makeManual(o, true);
/* valeurs utilisées partout : corrections de l'utilisateur prioritaires */
function A(t){ if (!t) return null; const a = t.a; const bpm = t.bpmFix || a.bpm; const ratio = a.bpm / bpm;
  const shift = (t.gridBeats || 0)*60/bpm + (t.gridMs || 0)/1000;
  return {...a, bpm, cam: t.keyFix || (a.key && a.key.camelot) || '', keyConf: t.keyFix ? 1 : (a.key ? a.key.conf : 0),
    down0: a.down0 + shift, beat: a.beat + shift, barSec: 240/bpm, scale: ratio}; }
function removeTrack(id){ delete lib[id]; buffers.delete(id); saveLib(); }
function setFix(id, k, v){ if (!lib[id]) return; if (v === '' || v == null) delete lib[id][k]; else lib[id][k] = v; saveLib(); }

/* ---------- compatibilité ---------- */
const parseCam = c => { const m = /^(\d{1,2})([AB])$/.exec(c || ''); return m ? {n:+m[1], l:m[2]} : null; };
function keyRel(a, b){
  const x = parseCam(a), y = parseCam(b); if (!x || !y) return {r:'inconnue', s:0.6, txt:'Clé inconnue'};
  const d = Math.min((x.n - y.n + 12) % 12, (y.n - x.n + 12) % 12);
  if (x.n === y.n && x.l === y.l) return {r:'same', s:1, txt:'Même clé'};
  if (x.l === y.l && d === 1) return {r:'voisin', s:0.9, txt:'Clé voisine'};
  if (x.n === y.n) return {r:'relatif', s:0.85, txt:'Même numéro, autre ambiance'};
  if (x.l === y.l && d === 2) return {r:'boost', s:0.6, txt:'Saut d\'énergie (+2)'};
  return {r:'clash', s:0.2, txt:'Risque de fausse note'};
}
function tempoRel(bA, bB){
  const c = [[bB/bA,'x1'],[bB*2/bA,'x2'],[bB/2/bA,'/2']].map(([r,m]) => ({r, m, d:Math.abs(r-1)*100}));
  c.sort((p,q) => p.d - q.d); const best = c[0];
  const direct = Math.abs(bB/bA - 1)*100;
  return {d: Math.round(direct*10)/10, half: best.m !== 'x1' && best.d < 3 ? best.m : null, ok: direct <= 6, easy: direct <= 3};
}
function score(ta, tb){
  const a = A(ta), b = A(tb), t = tempoRel(a.bpm, b.bpm), k = keyRel(a.cam, b.cam);
  const ts = t.d <= 2 ? 1 : t.d <= 4 ? 0.8 : t.d <= 6 ? 0.55 : t.half ? 0.4 : 0.1;
  const de = b.energy - a.energy; const es = de >= -0.05 && de <= 0.15 ? 1 : de > 0.15 ? 0.7 : 0.6;
  const kw = 0.35 * (0.5 + 0.5*Math.min(a.keyConf, b.keyConf));
  const s = (0.5*ts + kw*k.s + 0.15*es) / (0.65 + kw);
  return {s: Math.round(s*100), t, k, de: Math.round(de*100)};
}

/* ---------- plans de transition ---------- */
const fmt = s => { s = Math.max(0, s); const m = Math.floor(s/60), r = Math.floor(s%60); return m + ':' + String(r).padStart(2,'0'); };
const barT = (a, bar) => a.down0 + bar*a.barSec;
const fl8 = v => Math.max(0, Math.floor(v/8)*8);
function plans(ta, tb){
  const a = A(ta), b = A(tb), t = tempoRel(a.bpm, b.bpm), k = keyRel(a.cam, b.cam), keyOk = k.s >= 0.85 || k.r === 'inconnue';
  const nA = a.bars, oA = Math.min(a.outro, nA), iB = Math.max(0, Math.min(b.introEnd, 32));
  const S = Math.max(8, fl8(Math.min(nA - Math.max(iB, 16), oA)));
  const bStart = 0, bDrop = b.drop || iB || 0;
  const tA = bar => fmt(barT(a, bar)), tB = bar => fmt(barT(b, bar));
  const P = [];
  const rate = (rec, pos, why) => rec ? {r:'Idéal', c:'ok', why} : pos ? {r:'Possible', c:'mid', why} : {r:'Déconseillé', c:'no', why};
  const tempoWhy = t.ok ? (t.easy ? 'Tempos très proches' : 'Tempos proches (' + t.d + ' %)') : 'Tempos trop éloignés (' + t.d + ' %)';
  // 1 échange des basses
  P.push({id:'bass', ...rate(t.easy && keyOk, t.ok, tempoWhy + ' · ' + k.txt), match:true, S, bStart, len:16,
    steps:[`Charge B, LOW B coupée, fader B en bas, SYNC.`,
      `Quand A arrive à <b>${tA(S)}</b> (mesure ${S+1}, début de phrase) : lance B depuis <b>${tB(bStart)}</b>.`,
      `Mesures ${S+1} à ${S+8} : monte le fader B doucement.`,
      `À <b>${tA(S+8)}</b> : échange des basses (LOW A fermée, LOW B ouverte).`,
      `Jusqu'à <b>${tA(S+16)}</b> : descends le fader A.`],
    auto:[['fB',0,0],['fB',8,1,'r'],['lowB',0,-40],['lowB',8,-40],['lowB',8.02,0],['lowA',8,0],['lowA',8.02,-40],['fA',8,1],['fA',16,0,'r']]});
  // 2 filtre
  P.push({id:'filter', ...rate(t.easy, t.ok, tempoWhy), match:true, S, bStart, len:16,
    steps:[`Même départ : B lancé à <b>${tA(S)}</b> depuis <b>${tB(bStart)}</b>, LOW B coupée.`,
      `Pendant 12 mesures, tourne le CFX de A lentement vers la droite.`,
      `À <b>${tA(S+8)}</b> : ouvre LOW B. À <b>${tA(S+14)}</b> : fader A en bas, CFX A au milieu.`],
    auto:[['fB',0,0],['fB',6,1,'r'],['lowB',0,-40],['lowB',8,-40],['lowB',8.02,0],['fltA',0,0],['fltA',12,0.95,'r'],['fA',12,1],['fA',14,0,'r'],['lowA',8,0],['lowA',8.02,-30]]});
  // 3 écho
  const E = Math.min(nA, Math.max(8, fl8(oA) + 8));
  P.push({id:'echo', ...rate(!t.ok, true, t.ok ? 'Marche toujours, même si un mix long serait possible' : 'La meilleure option quand les tempos sont éloignés'), match:t.ok, S:E-4, bStart:bDrop, len:4,
    steps:[`BEAT FX sur ECHO, voie A. Charge B sur son hot cue <b>${tB(bDrop)}</b> (${bDrop ? 'son drop' : 'son début'}), fader B en haut, B en pause.`,
      `Sur le dernier temps juste avant <b>${tA(E)}</b> (fin de la mesure ${E}) : écho ON et fader A en bas d'un coup.`,
      `À <b>${tA(E)}</b> : PLAY sur B.`],
    auto:[['fB',0,0],['fB',3.99,0],['fB',4,1],['echoA',3.7,0],['echoA',3.75,1],['echoA',4,0],['fA',3.74,1],['fA',3.76,0]], bAt:4});
  // 4 coupure
  P.push({id:'cut', ...rate(!t.ok, true, 'Rapide et net, idéal en rap ou pour changer de style'), match:t.ok, S:E-4, bStart:bDrop, len:4,
    steps:[`B posé sur son hot cue <b>${tB(bDrop)}</b>, fader B en haut, crossfader côté A.`,
      `Pile à <b>${tA(E)}</b> : PLAY sur B et crossfader d'un coup vers B.`],
    auto:[['fB',0,0],['fB',3.99,0],['fB',4,1],['fA',3.99,1],['fA',4,0]], bAt:4});
  // 5 boucle
  const shortOut = nA - oA < 16;
  const L0 = Math.max(0, Math.min(nA - 4, oA));
  P.push({id:'loop', ...rate(t.ok && shortOut, t.ok, shortOut ? 'La fin de A est courte : la boucle te donne du temps' : 'Pas indispensable, la fin de A est assez longue'), match:true, S:L0, bStart, len:16, loopA:[L0, L0+4],
    steps:[`À <b>${tA(L0)}</b> : boucle de 4 mesures sur A (IN/4BEAT, puis allonge).`,
      `Lance B depuis <b>${tB(bStart)}</b> sur le début de la boucle, LOW B coupée.`,
      `Monte B pendant 8 mesures, échange des basses, puis sors A et quitte la boucle.`],
    auto:[['fB',0,0],['fB',8,1,'r'],['lowB',0,-40],['lowB',8,-40],['lowB',8.02,0],['lowA',8,0],['lowA',8.02,-40],['fA',8,1],['fA',14,0,'r']]});
  // 6 médiums
  P.push({id:'mids', ...rate(t.easy && keyOk, t.ok && keyOk, t.ok ? (keyOk ? 'Utile si les deux morceaux ont des voix' : 'Clés peu compatibles : les mélodies vont frotter') : tempoWhy), match:true, S, bStart, len:16,
    steps:[`B lancé à <b>${tA(S)}</b>, LOW B et MID B coupés.`,
      `À <b>${tA(S+4)}</b> : échange des basses.`, `À <b>${tA(S+8)}</b> : coupe MID A, ouvre MID B.`, `Fader A en bas vers <b>${tA(S+14)}</b>.`],
    auto:[['fB',0,0],['fB',4,1,'r'],['lowB',0,-40],['lowB',4,-40],['lowB',4.02,0],['lowA',4,0],['lowA',4.02,-40],['midB',0,-30],['midB',8,-30],['midB',8.02,0],['midA',8,0],['midA',8.02,-30],['fA',10,1],['fA',14,0,'r']]});
  // 7 filtres croisés
  P.push({id:'xfilter', ...rate(t.easy && a.energy < 0.7, t.ok, t.ok ? 'Douce, parfaite pour de longues fins percussives' : tempoWhy), match:true, S, bStart, len:16,
    steps:[`B lancé à <b>${tA(S)}</b> avec son CFX tourné à gauche (étouffé), fader B en haut, LOW A coupée.`,
      `Sur 16 mesures : ouvre CFX B petit à petit pendant que CFX A part vers la droite.`, `Fader A en bas à <b>${tA(S+16)}</b>.`],
    auto:[['fB',0,1],['fltB',0,-0.9],['fltB',12,0,'r'],['lowA',0,0],['lowA',0.02,-30],['fltA',4,0],['fltA',16,0.9,'r'],['fA',14,1],['fA',16,0,'r']]});
  // 8 double drop
  let lastF = -1; for (let i = a.phrases.length - 1; i >= 0; i--){ if (a.phrases[i].lvl === 'fort'){ lastF = a.phrases[i].bar; break; } }
  const S2 = lastF - bDrop;
  const dOk = t.easy && keyOk && lastF > 0 && S2 >= 0 && bDrop >= 8;
  P.push({id:'double', ...rate(dOk && k.s >= 0.9, dOk, !t.easy ? 'Il faut des tempos très proches' : !keyOk ? 'Il faut des clés compatibles' : !(S2 >= 0 && bDrop >= 8) ? 'Les drops ne se croisent pas bien' : 'Les drops peuvent tomber ensemble'), match:true, S: Math.max(0, S2), bStart:0, len: bDrop + 8,
    steps: S2 >= 0 ? [`Lance B depuis son début quand A est à <b>${tA(Math.max(0,S2))}</b>, fader B bas, LOW B coupée.`,
      `Monte B pendant la montée. À <b>${tA(lastF)}</b>, les deux drops tombent ensemble : LOW A fermée, LOW B ouverte, MID A baissé.`, `Après 8 mesures, sors A.`] : ['Les structures ne permettent pas d\'aligner les drops.'],
    auto:[['fB',0,0],['fB',Math.max(1,bDrop-1),0.85,'r'],['lowB',0,-40],['lowB',bDrop,-40],['lowB',bDrop+0.02,0],['lowA',bDrop,0],['lowA',bDrop+0.02,-40],['midA',bDrop,0],['midA',bDrop+0.02,-8],['fA',bDrop+6,1],['fA',bDrop+8,0,'r']]});
  const order = {ok:0, mid:1, no:2};
  return {t, k, list: P.sort((p,q) => order[p.c] - order[q.c])};
}

/* ---------- chaîne de voie (EQ, filtre, fader, écho) ---------- */
function chain(c, dest){
  const n = {};
  n.in = c.createGain();
  n.low = c.createBiquadFilter(); n.low.type = 'lowshelf'; n.low.frequency.value = 200;
  n.mid = c.createBiquadFilter(); n.mid.type = 'peaking'; n.mid.frequency.value = 1000; n.mid.Q.value = 0.7;
  n.hi = c.createBiquadFilter(); n.hi.type = 'highshelf'; n.hi.frequency.value = 3000;
  n.lp = c.createBiquadFilter(); n.lp.type = 'lowpass'; n.lp.frequency.value = 20000; n.lp.Q.value = 0.8;
  n.hp = c.createBiquadFilter(); n.hp.type = 'highpass'; n.hp.frequency.value = 20; n.hp.Q.value = 0.8;
  n.fader = c.createGain(); n.x = c.createGain();
  n.send = c.createGain(); n.send.gain.value = 0;
  n.dly = c.createDelay(4); n.fb = c.createGain(); n.fb.gain.value = 0.5; n.wet = c.createGain(); n.wet.gain.value = 0.7;
  n.in.connect(n.low); n.low.connect(n.mid); n.mid.connect(n.hi); n.hi.connect(n.lp); n.lp.connect(n.hp); n.hp.connect(n.fader); n.fader.connect(n.x); n.x.connect(dest);
  n.hp.connect(n.send); n.send.connect(n.dly); n.dly.connect(n.fb); n.fb.connect(n.dly); n.dly.connect(n.wet); n.wet.connect(dest);
  return n;
}
const fltFreq = v => v < 0 ? [20000*Math.pow(150/20000, -v), 20] : [20000, 20*Math.pow(4000/20, v)];

/* ---------- aperçu de transition ---------- */
let prev = null;
function stopPreview(){ if (prev){ prev.srcs.forEach(s => { try { s.stop(); } catch(e){} }); prev.nodes.forEach(n => { try { n.disconnect(); } catch(e){} }); prev = null; } }
function preview(ta, tb, p){
  stopPreview();
  const bufA = buffers.get(ta.id), bufB = buffers.get(tb.id);
  if (!bufA || !bufB) throw new Error('missing');
  const c = ac(), a = A(ta), b = A(tb);
  const pre = 4, post = 6, barA = a.barSec;
  const rateB = p.match ? a.bpm / b.bpm : 1;
  const cA = chain(c, master), cB = chain(c, master);
  cA.dly.delayTime.value = barA/4*0.75; cB.dly.delayTime.value = barA/4*0.75;
  const t0 = c.currentTime + 0.15, T = bar => t0 + (pre + bar)*barA;
  const sA = c.createBufferSource(); sA.buffer = bufA; sA.connect(cA.in);
  const offA = barT(a, p.S - pre);
  if (p.loopA){ sA.loop = true; sA.loopStart = barT(a, p.loopA[0]); sA.loopEnd = barT(a, p.loopA[1]); }
  sA.start(t0, Math.max(0, offA));
  const sB = c.createBufferSource(); sB.buffer = bufB; sB.playbackRate.value = rateB; sB.connect(cB.in);
  const bAt = p.bAt || 0;
  sB.start(T(bAt), Math.max(0, barT(b, p.bStart)));
  const total = pre + p.len + post;
  // valeurs de départ
  const init = {fA:1, fB:0, lowA:0, lowB:0, midA:0, midB:0, fltA:0, fltB:0, echoA:0};
  const cur = {...init};
  const setters = {
    fA:(v,t,r) => ramp(cA.fader.gain, v, t, r), fB:(v,t,r) => ramp(cB.fader.gain, v, t, r),
    lowA:(v,t,r) => ramp(cA.low.gain, v, t, r), lowB:(v,t,r) => ramp(cB.low.gain, v, t, r),
    midA:(v,t,r) => ramp(cA.mid.gain, v, t, r), midB:(v,t,r) => ramp(cB.mid.gain, v, t, r),
    echoA:(v,t) => { cA.send.gain.setValueAtTime(v, t); },
    fltA:(v,t,r,from) => fltRamp(cA, from, v, t, r), fltB:(v,t,r,from) => fltRamp(cB, from, v, t, r)
  };
  function ramp(param, v, t, r){ if (r) param.linearRampToValueAtTime(v, t); else param.setValueAtTime(v, t); }
  function fltRamp(ch, from, v, t, r){
    const steps = r ? 24 : 1, tStart = r ? r : t;
    for (let i = 1; i <= steps; i++){ const x = from + (v - from)*i/steps, tt = r ? tStart + (t - tStart)*i/steps : t; const [lp, hp] = fltFreq(x); ch.lp.frequency.setValueAtTime(lp, tt); ch.hp.frequency.setValueAtTime(hp, tt); }
  }
  Object.keys(init).forEach(k => { if (setters[k] && !k.startsWith('flt')) setters[k](init[k], c.currentTime); });
  const lastT = {};
  const evs = [...p.auto].sort((x,y) => x[1] - y[1]);
  evs.forEach(([k, bar, v, r]) => {
    const t = T(bar);
    if (k.startsWith('flt')) { setters[k](v, t, r ? (lastT[k] || T(0)) : 0, cur[k]); }
    else { if (r && lastT[k] == null) setters[k](cur[k], T(0)); setters[k](v, t, r); }
    cur[k] = v; lastT[k] = t;
  });
  const end = t0 + total*barA;
  [cA.fader.gain, cB.fader.gain].forEach(g => { g.setValueAtTime(g.value, end - 0.5); });
  cA.x.gain.setValueAtTime(1, end - 1.5); cA.x.gain.linearRampToValueAtTime(0, end);
  cB.x.gain.setValueAtTime(1, end - 1.5); cB.x.gain.linearRampToValueAtTime(0, end);
  sA.stop(end + 0.05); sB.stop(end + 0.05);
  prev = {srcs:[sA, sB], nodes:[cA.x, cB.x, cA.wet, cB.wet], t0, end, pre, total, barA};
  return prev;
}
const previewState = () => prev && ctx ? {pos: (ctx.currentTime - prev.t0) / prev.barA, ...prev} : null;

/* ---------- platines virtuelles ---------- */
class Deck {
  constructor(name){ this.name = name; this.t = null; this.buf = null; this.pos = 0; this.playing = false; this.rate = 1; this.pitch = 0; this.cue = 0; this.hot = []; this.loop = null; this.src = null; this.ch = null; }
  ensure(){ if (!this.ch){ this.ch = chain(ac(), master); } return this.ch; }
  load(t){ this.stop(); this.t = t; this.buf = buffers.get(t.id) || null; const a = A(t); this.pos = Math.max(0, a.down0); this.cue = this.pos; this.hot = []; this.loop = null; this.setPitch(0); }
  get a(){ return this.t ? A(this.t) : null; }
  get bpm(){ return this.a ? this.a.bpm * this.rate : 0; }
  now(){ if (!this.playing) return this.pos; const c = ac(); let p = this.anchorPos + (c.currentTime - this.anchorT)*this.rate;
    if (this.loop && p >= this.loop[1]) { const L = this.loop[1] - this.loop[0]; p = this.loop[0] + ((p - this.loop[0]) % L); } return p; }
  start(at){ const c = ac(); this.ensure(); if (!this.buf) return; this.kill();
    const s = c.createBufferSource(); s.buffer = this.buf; s.playbackRate.value = this.rate; s.connect(this.ch.in);
    if (this.loop){ s.loop = true; s.loopStart = this.loop[0]; s.loopEnd = this.loop[1]; }
    const p = Math.max(0, Math.min(this.buf.duration - 0.01, at)); s.start(c.currentTime + 0.01, p);
    this.src = s; this.anchorPos = p; this.anchorT = c.currentTime + 0.01; this.playing = true;
    s.onended = () => { if (this.src === s){ this.playing = false; this.pos = this.buf.duration; } }; }
  kill(){ if (this.src){ const s = this.src; this.src = null; try { s.stop(); } catch(e){} } }
  play(){ if (this.playing){ this.pos = this.now(); this.kill(); this.playing = false; } else this.start(this.pos); }
  stop(){ this.pos = this.now(); this.kill(); this.playing = false; }
  seek(p){ if (this.playing) this.start(p); else this.pos = p; }
  cuePress(){ if (this.playing){ this.stop(); this.pos = this.cue; } else { this.cue = this.snap(this.pos); this.pos = this.cue; } }
  snap(p){ const a = this.a; if (!a) return p; const bs = 60/a.bpm; return a.beat + Math.round((p - a.beat)/bs)*bs; }
  setPitch(pct){ this.pitch = pct; const r = 1 + pct/100; if (this.playing){ const p = this.now(); this.rate = r; this.anchorPos = p; this.anchorT = ac().currentTime; if (this.src) this.src.playbackRate.setValueAtTime(r, ac().currentTime); } else this.rate = r; }
  nudge(sec){ if (this.playing) this.start(this.now() + sec); else this.pos += sec; }
  phase(){ const a = this.a; if (!a) return 0; const bs = 60/a.bpm; return (((this.now() - a.beat)/bs) % 1 + 1) % 1; }
  syncTo(o){ if (!o.t || !this.t) return; const target = o.bpm; let pct = (target/this.a.bpm - 1)*100; if (Math.abs(pct) > 16) return false;
    this.setPitch(Math.round(pct*100)/100);
    if (this.playing && o.playing){ let d = o.phase() - this.phase(); if (d > 0.5) d -= 1; if (d < -0.5) d += 1; this.start(this.now() + d*60/this.a.bpm); }
    return true; }
  setHot(i){ if (this.hot[i] != null){ this.seek(this.hot[i]); if (!this.playing) this.pos = this.hot[i]; } else this.hot[i] = this.snap(this.now()); }
  toggleLoop(beats=4){ if (this.loop){ const p = this.now(); this.loop = null; if (this.playing) this.start(p); return; }
    const a = this.a; if (!a) return; const s = this.snap(this.now()); this.loop = [s, s + beats*60/a.bpm]; if (this.playing) this.start(s); }
  eq(band, v){ const ch = this.ensure(); const db = v <= -0.98 ? -40 : v < 0 ? v*26 : v*6; ch[band].gain.setTargetAtTime(db, ac().currentTime, 0.02); }
  filter(v){ const ch = this.ensure(); const [lp, hp] = fltFreq(Math.abs(v) < 0.04 ? 0 : v); ch.lp.frequency.setTargetAtTime(lp, ac().currentTime, 0.03); ch.hp.frequency.setTargetAtTime(hp, ac().currentTime, 0.03); }
  fader(v){ this.ensure().fader.gain.setTargetAtTime(v*v, ac().currentTime, 0.02); }
  xf(v){ this.ensure().x.gain.setTargetAtTime(v, ac().currentTime, 0.02); }
  echo(on){ const ch = this.ensure(), a = this.a; if (a) ch.dly.delayTime.value = 60/this.bpm*0.75; ch.send.gain.setTargetAtTime(on ? 1 : 0, ac().currentTime, 0.01); }
}

/* ---------- étirement temporel sans changer la hauteur (WSOLA) ---------- */
function wsola(chs, speed){
  const N = 2048, Hs = 1024, Ha = Hs*speed, tol = 512, inLen = chs[0].length, outLen = Math.max(N, Math.floor(inLen/speed));
  const nch = chs.length, out = chs.map(() => new Float32Array(outLen + N)), norm = new Float32Array(outLen + N);
  const mono = new Float32Array(inLen); for (let c = 0; c < nch; c++){ const x = chs[c]; for (let i = 0; i < inLen; i++) mono[i] += x[i]/nch; }
  const win = new Float32Array(N); for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/N);
  let prev = 0;
  for (let k = 0; k*Hs < outLen; k++){
    const nominal = Math.round(k*Ha); let pos = nominal;
    if (k > 0){ const ref = prev + Hs; let best = -Infinity;
      for (let d = -tol; d <= tol; d += 4){ const p = nominal + d; if (p < 0 || p + N > inLen || ref + N > inLen) continue; let c = 0; for (let i = 0; i < N; i += 8) c += mono[ref + i]*mono[p + i]; if (c > best){ best = c; pos = p; } } }
    if (pos + N > inLen) pos = Math.max(0, inLen - N);
    const o = k*Hs; for (let c = 0; c < nch; c++){ const x = chs[c], y = out[c]; for (let i = 0; i < N; i++) y[o + i] += x[pos + i]*win[i]; }
    for (let i = 0; i < N; i++) norm[o + i] += win[i];
    prev = pos;
  }
  for (let c = 0; c < nch; c++){ const y = out[c]; for (let i = 0; i < outLen; i++) if (norm[i] > 1e-3) y[i] /= norm[i]; }
  return out.map(y => y.subarray(0, outLen));
}
const PAD = 0.08, stretchCache = new Map();
/* Découpe un passage (en mesures) et le met au tempo du projet, hauteur conservée. */
function clipBuffer(id, srcBar, lenBars, projBpm){
  const t = lib[id], buf = buffers.get(id); if (!t || !buf) return null;
  const a = A(t), key = id + '|' + srcBar + '|' + lenBars + '|' + projBpm + '|' + a.down0.toFixed(4) + '|' + a.bpm;
  if (stretchCache.has(key)) return stretchCache.get(key);
  const sr = buf.sampleRate, start = barT(a, srcBar) - PAD, dur = lenBars*a.barSec + 2*PAD;
  const i0 = Math.round(start*sr), n = Math.round(dur*sr), chs = [];
  for (let c = 0; c < buf.numberOfChannels; c++){ const src = buf.getChannelData(c), seg = new Float32Array(n); for (let i = 0; i < n; i++){ const j = i0 + i; seg[i] = j >= 0 && j < src.length ? src[j] : 0; } chs.push(seg); }
  const speed = projBpm / a.bpm;
  const res = Math.abs(speed - 1) < 0.002 ? chs : wsola(chs, speed);
  const ob = new AudioBuffer({length: res[0].length, numberOfChannels: res.length, sampleRate: sr});
  res.forEach((d, c) => ob.copyToChannel(d, c));
  const r = {buf: ob, pad: PAD/speed}; stretchCache.set(key, r); if (stretchCache.size > 120) stretchCache.delete(stretchCache.keys().next().value);
  return r;
}
async function prepareProject(proj, onProg){
  const list = proj.clips.filter(c => buffers.has(c.track)); let i = 0;
  for (const cl of list){ clipBuffer(cl.track, cl.src, cl.len, proj.bpm); i++; onProg && onProg(i/list.length); await new Promise(r => setTimeout(r, 0)); }
}
/* ---------- studio ---------- */
function schedule(c, dest, proj, t0){
  const barP = 240/proj.bpm, srcs = [];
  const lanes = [0,1,2,3].map(i => { const g = c.createGain(); g.gain.value = proj.lanes ? (proj.lanes[i] ?? 0.85) : 0.85; g.connect(dest); return g; });
  proj.clips.forEach(cl => {
    const cb = clipBuffer(cl.track, cl.src, cl.len, proj.bpm); if (!cb) return;
    const reps = cl.reps || 1;
    for (let r = 0; r < reps; r++){
      const s = c.createBufferSource(); s.buffer = cb.buf;
      const g = c.createGain(); let node = s;
      const st = t0 + (cl.at + r*cl.len)*barP, len = cl.len*barP, v = cl.vol ?? 1;
      if (cl.mode === 'nobass' || cl.mode === 'bassonly'){ const f = c.createBiquadFilter(); f.type = cl.mode === 'nobass' ? 'lowshelf' : 'lowpass'; f.frequency.value = cl.mode === 'nobass' ? 220 : 180; if (cl.mode === 'nobass') f.gain.value = -40; f.Q.value = 0.7; s.connect(f); node = f; }
      node.connect(g); g.connect(lanes[cl.lane] || lanes[0]);
      const fin = r === 0 ? (cl.fin || 0)*barP : 0, fout = r === reps - 1 ? (cl.fout || 0)*barP : 0, x = 0.006;
      g.gain.setValueAtTime(0, st);
      if (fin > 0) g.gain.linearRampToValueAtTime(v, st + fin); else g.gain.linearRampToValueAtTime(v, st + x);
      if (fout > 0){ g.gain.setValueAtTime(v, st + len - fout); g.gain.linearRampToValueAtTime(0, st + len); }
      else { g.gain.setValueAtTime(v, st + len - x); g.gain.linearRampToValueAtTime(0, st + len + x); }
      s.start(st, Math.max(0, cb.pad), len + x*2); srcs.push(s);
    }
  });
  return srcs;
}
const projLen = proj => proj.clips.reduce((m, c) => Math.max(m, c.at + c.len*(c.reps||1)), 0);
let studioSrcs = [], studioT0 = 0, studioBus = null;
function bus(c){ const comp = c.createDynamicsCompressor(); comp.threshold.value = -10; comp.knee.value = 6; comp.ratio.value = 8; comp.attack.value = 0.003; comp.release.value = 0.15; const g = c.createGain(); g.gain.value = 0.9; comp.connect(g); return {in: comp, out: g}; }
function playProject(proj){ stopProject(); const c = ac(); studioBus = bus(c); studioBus.out.connect(master);
  studioT0 = c.currentTime + 0.12; studioSrcs = schedule(c, studioBus.in, proj, studioT0); return studioT0; }
function stopProject(){ studioSrcs.forEach(s => { try { s.stop(); } catch(e){} }); studioSrcs = []; if (studioBus){ try { studioBus.out.disconnect(); } catch(e){} studioBus = null; } }
async function renderProject(proj){
  const bars = projLen(proj), sr = buffers.size ? [...buffers.values()][0].sampleRate : 44100, dur = bars*240/proj.bpm + 0.6;
  const oc = new OfflineAudioContext(2, Math.ceil(dur*sr), sr);
  const b = bus(oc); b.out.connect(oc.destination);
  schedule(oc, b.in, proj, 0.05);
  return oc.startRendering();
}
/* ---------- vérification de la grille : le morceau + un clic sur chaque temps ---------- */
let gridSrcs = [];
function gridCheck(t, fromBar, bars = 8){
  gridStop(); const c = ac(), buf = buffers.get(t.id); if (!buf) return null; const a = A(t);
  const g = c.createGain(); g.gain.value = 0.8; g.connect(master);
  const s = c.createBufferSource(); s.buffer = buf; s.connect(g);
  const off = Math.max(0, barT(a, fromBar)), t0 = c.currentTime + 0.1; s.start(t0, off, bars*a.barSec + 0.1); gridSrcs.push(s);
  const bs = 60/a.bpm;
  for (let k = 0; k < bars*4; k++){
    const tt = t0 + k*bs, o = c.createOscillator(), v = c.createGain(); o.frequency.value = k % 4 === 0 ? 1760 : 1100;
    v.gain.setValueAtTime(0, tt); v.gain.linearRampToValueAtTime(k % 4 === 0 ? 0.5 : 0.28, tt + 0.002); v.gain.exponentialRampToValueAtTime(0.001, tt + 0.05);
    o.connect(v); v.connect(master); o.start(tt); o.stop(tt + 0.06); gridSrcs.push(o);
  }
  return {t0, bs, bars};
}
function gridStop(){ gridSrcs.forEach(x => { try { x.stop(); } catch(e){} }); gridSrcs = []; }
function wav(buf){
  const nch = buf.numberOfChannels, len = buf.length, sr = buf.sampleRate, bytes = 44 + len*nch*2;
  const ab = new ArrayBuffer(bytes), v = new DataView(ab); let o = 0;
  const w = s => { for (let i=0;i<s.length;i++) v.setUint8(o++, s.charCodeAt(i)); };
  w('RIFF'); v.setUint32(o, bytes-8, true); o+=4; w('WAVE'); w('fmt '); v.setUint32(o,16,true); o+=4; v.setUint16(o,1,true); o+=2; v.setUint16(o,nch,true); o+=2;
  v.setUint32(o,sr,true); o+=4; v.setUint32(o,sr*nch*2,true); o+=4; v.setUint16(o,nch*2,true); o+=2; v.setUint16(o,16,true); o+=2; w('data'); v.setUint32(o,len*nch*2,true); o+=4;
  const chs = []; for (let c=0;c<nch;c++) chs.push(buf.getChannelData(c));
  for (let i=0;i<len;i++) for (let c=0;c<nch;c++){ const x = Math.max(-1, Math.min(1, chs[c][i])); v.setInt16(o, x < 0 ? x*0x8000 : x*0x7fff, true); o+=2; }
  return new Blob([ab], {type:'audio/wav'});
}
/* Encodage : le navigateur enregistre le rendu en temps réel (webm/opus ou m4a selon le navigateur). */
function recordBuffer(buf, onProg){
  return new Promise((res, rej) => {
    const c = ac(); const types = [['audio/webm;codecs=opus','webm'],['audio/webm','webm'],['audio/mp4','m4a']];
    const t = types.find(x => window.MediaRecorder && MediaRecorder.isTypeSupported(x[0]));
    if (!t) return rej(new Error('norec'));
    const dest = c.createMediaStreamDestination(); const s = c.createBufferSource(); s.buffer = buf; s.connect(dest);
    const rec = new MediaRecorder(dest.stream, {mimeType: t[0], audioBitsPerSecond: 192000}); const chunks = [];
    rec.ondataavailable = e => { if (e.data && e.data.size) chunks.push(e.data); };
    rec.onstop = () => { clearInterval(iv); res({blob: new Blob(chunks, {type: t[0]}), ext: t[1]}); };
    rec.start(250); const t0 = c.currentTime; s.start();
    const iv = setInterval(() => onProg && onProg(Math.min(1, (c.currentTime - t0)/buf.duration)), 250);
    s.onended = () => setTimeout(() => rec.stop(), 300);
  });
}
/* ---------- sons synthétiques (exercices d'oreille) ---------- */
let noise = null;
function nbuf(){ const c = ac(); if (!noise){ noise = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = noise.getChannelData(0); for (let i=0;i<d.length;i++) d[i] = Math.random()*2-1; } return noise; }
const synth = {
  kick(t, g=1, dest=master){ const c = ac(), o = c.createOscillator(), v = c.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(45, t+0.12); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t+0.35); o.connect(v); v.connect(dest); o.start(t); o.stop(t+0.4); },
  hat(t, g=0.2, dest=master){ const c = ac(), s = c.createBufferSource(); s.buffer = nbuf(); const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 8000; const v = c.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t+0.05); s.connect(f); f.connect(v); v.connect(dest); s.start(t, Math.random()*0.5); s.stop(t+0.07); },
  clap(t, g=0.4, dest=master){ const c = ac(), s = c.createBufferSource(); s.buffer = nbuf(); const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1600; const v = c.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t+0.15); s.connect(f); f.connect(v); v.connect(dest); s.start(t, Math.random()*0.5); s.stop(t+0.17); },
  crash(t, g=0.35, dest=master){ const c = ac(), s = c.createBufferSource(); s.buffer = nbuf(); const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 4000; const v = c.createGain(); v.gain.setValueAtTime(g, t); v.gain.exponentialRampToValueAtTime(0.001, t+1.2); s.connect(f); f.connect(v); v.connect(dest); s.start(t); s.stop(t+1.25); },
  bass(t, f, d, g=0.25, dest=master){ const c = ac(), o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 400; const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t+0.01); v.gain.exponentialRampToValueAtTime(0.001, t+d); o.connect(lp); lp.connect(v); v.connect(dest); o.start(t); o.stop(t+d+0.05); },
  stab(t, f, g=0.12, dest=master){ const c = ac(), o = c.createOscillator(); o.type = 'triangle'; o.frequency.value = f; const v = c.createGain(); v.gain.setValueAtTime(0, t); v.gain.linearRampToValueAtTime(g, t+0.01); v.gain.exponentialRampToValueAtTime(0.001, t+0.3); o.connect(v); v.connect(dest); o.start(t); o.stop(t+0.35); }
};
let exGain = null;
function exBus(){ const c = ac(); if (exGain){ try { exGain.disconnect(); } catch(e){} } exGain = c.createGain(); exGain.connect(master); return exGain; }
function exStop(){ if (exGain){ exGain.gain.setValueAtTime(0, ac().currentTime); try { exGain.disconnect(); } catch(e){} exGain = null; } }

return {ac, out, lib:()=>lib, buffers, addFile, addManual, makeManual, A, removeTrack, setFix, keyRel, tempoRel, score, plans, fmt, barT,
  preview, stopPreview, previewState, Deck, playProject, stopProject, renderProject, prepareProject, recordBuffer, wav, gridCheck, gridStop, projLen, studioT0:()=>studioT0, synth, exBus, exStop, parseCam};
})();
