/* Premier Mix — analyse audio (Web Worker).
   Reçoit {id, full, low, sr} : signal mono rééchantillonné (sr ≈ 22050) et sa version passe-bas.
   Renvoie BPM, grille, clé (Camelot), énergie par mesure, phrases, intro/outro/drop, forme d'onde. */
'use strict';
const HOP = 256;

function frameEnergy(x){
  const n = Math.floor(x.length / HOP), e = new Float32Array(n);
  for (let i = 0; i < n; i++){ let s = 0; const o = i*HOP; for (let j = 0; j < HOP; j++){ const v = x[o+j]; s += v*v; } e[i] = Math.sqrt(s/HOP); }
  return e;
}
function onsetEnv(eFull, eLow){
  const n = eFull.length, env = new Float32Array(n);
  for (let i = 1; i < n; i++){
    const a = Math.log(1e-4 + eFull[i]) - Math.log(1e-4 + eFull[i-1]);
    const b = Math.log(1e-4 + eLow[i]) - Math.log(1e-4 + eLow[i-1]);
    env[i] = Math.max(0, a)*0.5 + Math.max(0, b)*1.0;
  }
  // retire la moyenne locale (≈ 0,5 s)
  const w = 43, out = new Float32Array(n); let acc = 0;
  for (let i = 0; i < n; i++){ acc += env[i]; if (i >= w) acc -= env[i-w]; const m = acc / Math.min(i+1, w); out[i] = Math.max(0, env[i] - m); }
  return out;
}
function autocorr(env, minLag, maxLag){
  const ac = new Float32Array(maxLag + 2), n = env.length;
  for (let l = minLag; l <= maxLag + 1; l++){ let s = 0; for (let i = l; i < n; i++) s += env[i]*env[i-l]; ac[l] = s / (n - l); }
  return ac;
}
function acAt(ac, lag){ const i = Math.floor(lag), f = lag - i; return (ac[i]||0)*(1-f) + (ac[i+1]||0)*f; }

function tempo(env, fps){
  const minB = 60, maxB = 200;
  const minLag = Math.floor(fps*60/maxB), maxLag = Math.ceil(fps*60/minB)*4;
  const ac = autocorr(env, minLag, Math.min(maxLag, env.length - 2));
  let best = 0, bestB = 120;
  for (let b = 70; b <= 180; b += 0.25){
    const lag = fps*60/b; let s = 0;
    for (let k = 1; k <= 4; k++){ if (lag*k < ac.length - 1) s += acAt(ac, lag*k) / k; }
    // préférence douce pour 85-150 BPM
    const pref = Math.exp(-0.5*((Math.log2(b/118))/0.9)**2);
    s *= 0.6 + 0.4*pref;
    if (s > best){ best = s; bestB = b; }
  }
  if (bestB < 80) bestB *= 2;
  if (bestB > 165 && bestB/2 >= 80) { /* garde la valeur rapide seulement si très nette */ }
  return bestB;
}
function phaseScore(env, period, phase){
  let s = 0, c = 0;
  for (let p = phase; p < env.length; p += period){ const i = Math.round(p); s += env[i] + 0.5*((env[i-1]||0) + (env[i+1]||0)); c++; }
  return c ? s/c : 0;
}
function refine(env, fps, b0){
  let best = -1, bb = b0, bp = 0;
  for (let b = b0 - 1.5; b <= b0 + 1.5; b += 0.02){
    const period = fps*60/b;
    for (let ph = 0; ph < period; ph += 1){ const s = phaseScore(env, period, ph); if (s > best){ best = s; bb = b; bp = ph; } }
  }
  const r = Math.round(bb);
  if (Math.abs(bb - r) < 0.2){
    // re-cherche la phase au BPM entier
    const period = fps*60/r; let b2 = -1;
    for (let ph = 0; ph < period; ph += 0.5){ const s = phaseScore(env, period, ph); if (s > b2){ b2 = s; bp = ph; } }
    bb = r;
  }
  return {bpm: Math.round(bb*100)/100, phase: bp};
}

/* ---- clé ---- */
function fft(re, im){
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++){ let bit = n >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j){ [re[i],re[j]] = [re[j],re[i]]; [im[i],im[j]] = [im[j],im[i]]; } }
  for (let len = 2; len <= n; len <<= 1){
    const ang = -2*Math.PI/len, wr = Math.cos(ang), wi = Math.sin(ang);
    for (let i = 0; i < n; i += len){ let cr = 1, ci = 0;
      for (let j = 0; j < len/2; j++){ const a = i+j, b = a+len/2; const tr = re[b]*cr - im[b]*ci, ti = re[b]*ci + im[b]*cr; re[b] = re[a]-tr; im[b] = im[a]-ti; re[a] += tr; im[a] += ti; const nr = cr*wr - ci*wi; ci = cr*wi + ci*wr; cr = nr; } }
  }
}
const MAJ = [6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88];
const MIN = [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17];
const NOTE = ['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const CAM_MAJ = {0:'8B',7:'9B',2:'10B',9:'11B',4:'12B',11:'1B',6:'2B',1:'3B',8:'4B',3:'5B',10:'6B',5:'7B'};
const CAM_MIN = {9:'8A',4:'9A',11:'10A',6:'11A',1:'12A',8:'1A',3:'2A',10:'3A',5:'4A',0:'5A',7:'6A',2:'7A'};
function corr(a, b){ const ma = a.reduce((s,v)=>s+v,0)/12, mb = b.reduce((s,v)=>s+v,0)/12; let n=0,da=0,db=0; for (let i=0;i<12;i++){ const x=a[i]-ma,y=b[i]-mb; n+=x*y; da+=x*x; db+=y*y; } return n/Math.sqrt(da*db+1e-12); }
function key(x, sr){
  const N = 8192, chroma = new Float64Array(12), frames = 90;
  const start = Math.floor(x.length*0.1), span = Math.floor(x.length*0.8) - N;
  if (span <= 0) return null;
  const win = new Float32Array(N); for (let i=0;i<N;i++) win[i] = 0.5 - 0.5*Math.cos(2*Math.PI*i/(N-1));
  const kLo = Math.ceil(60*N/sr), kHi = Math.floor(2100*N/sr);
  const pc = new Int8Array(kHi+1); for (let k=kLo;k<=kHi;k++){ const f = k*sr/N; pc[k] = ((Math.round(12*Math.log2(f/440)) + 69) % 12 + 12) % 12; }
  const re = new Float32Array(N), im = new Float32Array(N);
  for (let fI = 0; fI < frames; fI++){
    const o = start + Math.floor(span*fI/(frames-1));
    for (let i=0;i<N;i++){ re[i] = x[o+i]*win[i]; im[i] = 0; }
    fft(re, im);
    const c = new Float64Array(12); let tot = 0;
    for (let k=kLo;k<=kHi;k++){ const m = Math.sqrt(re[k]*re[k]+im[k]*im[k]); c[pc[k]] += m; tot += m; }
    if (tot > 0) for (let i=0;i<12;i++) chroma[i] += c[i]/tot;
  }
  const res = [];
  for (let r=0;r<12;r++){
    const maj = [], min = [];
    for (let i=0;i<12;i++){ maj.push(MAJ[(i - r + 12) % 12]); min.push(MIN[(i - r + 12) % 12]); }
    res.push({r, m:'maj', s:corr(chroma, maj)}, {r, m:'min', s:corr(chroma, min)});
  }
  res.sort((a,b)=>b.s-a.s);
  const k0 = res[0];
  return {name: NOTE[k0.r] + (k0.m==='min'?'m':''), camelot: k0.m==='min' ? CAM_MIN[k0.r] : CAM_MAJ[k0.r], conf: Math.max(0, Math.min(1, (k0.s - res[1].s)*6 + 0.3)), alt: res[1].m==='min' ? CAM_MIN[res[1].r] : CAM_MAJ[res[1].r]};
}

function pct(arr, p){ const a = Array.from(arr).sort((x,y)=>x-y); return a[Math.min(a.length-1, Math.floor(p*a.length))] || 0; }

onmessage = (ev) => {
  const {id, full, low, sr} = ev.data;
  try{
    const fps = sr / HOP;
    post(id, 'progress', 0.15);
    const eF = frameEnergy(full), eL = frameEnergy(low);
    const env = onsetEnv(eF, eL);
    post(id, 'progress', 0.3);
    const b0 = tempo(env, fps);
    const {bpm, phase} = refine(env, fps, b0);
    post(id, 'progress', 0.55);
    const period = fps*60/bpm, beatSec = 60/bpm;
    // temps forts : choisir parmi 4 décalages celui où les changements d'énergie tombent
    const beats = []; for (let p = phase; p < eF.length; p += period) beats.push(p);
    const beatE = beats.map((p,i) => { const a = Math.round(p), b = Math.round(beats[i+1] || p + period); let s = 0; for (let j=a;j<b && j<eF.length;j++) s += eF[j] + eL[j]; return s / Math.max(1, b-a); });
    let bestJ = 0, bestS = -1;
    const lg = v => Math.log(v + 1e-4);
    for (let j = 0; j < 4; j++){
      let s = 0;
      for (let i = j + 4; i + 4 < beatE.length; i += 4){
        const one = lg(beatE[i]) - lg(beatE[i-1]);
        let before = 0, after = 0; for (let k=0;k<4;k++){ before += beatE[i-4+k]; after += beatE[i+k]; }
        const four = lg(after) - lg(before);
        s += one*one + 0.5*four*four;
      }
      if (s > bestS){ bestS = s; bestJ = j; }
    }
    const firstDown = (phase + bestJ*period) / fps; // s
    // ajoute les mesures avant le premier temps fort trouvé (on recule tant que ≥ 0)
    let down0 = firstDown; while (down0 - 4*beatSec >= -0.05) down0 -= 4*beatSec;
    const barSec = 4*beatSec, dur = full.length / sr;
    const nBars = Math.max(1, Math.floor((dur - down0) / barSec));
    const barE = new Float32Array(nBars), barL = new Float32Array(nBars);
    for (let b = 0; b < nBars; b++){
      const a = Math.max(0, Math.floor((down0 + b*barSec)*fps)), z = Math.min(eF.length, Math.floor((down0 + (b+1)*barSec)*fps));
      let s = 0, l = 0; for (let j=a;j<z;j++){ s += eF[j]; l += eL[j]; } const n = Math.max(1, z-a); barE[b] = s/n; barL[b] = l/n;
    }
    const p90 = pct(barE, 0.9) || 1e-6, p90L = pct(barL, 0.9) || 1e-6;
    const norm = Array.from(barE, v => Math.min(1, v/p90));
    const normL = Array.from(barL, v => Math.min(1, v/p90L));
    // phrases de 8 mesures
    const phrases = [];
    for (let b = 0; b < nBars; b += 8){
      const end = Math.min(nBars, b+8); let e = 0, l = 0; for (let k=b;k<end;k++){ e += norm[k]; l += normL[k]; } e /= (end-b); l /= (end-b);
      phrases.push({bar:b, len:end-b, e:Math.round(e*100)/100, low:Math.round(l*100)/100, lvl: e >= 0.78 ? 'fort' : e >= 0.5 ? 'groove' : 'calme'});
    }
    // intro / outro / drop
    let introEnd = 0; while (introEnd < phrases.length && phrases[introEnd].e < 0.72) introEnd++;
    if (introEnd >= phrases.length - 1) introEnd = Math.min(2, phrases.length);
    let outroStart = phrases.length; while (outroStart > 0 && phrases[outroStart-1].e < 0.72) outroStart--;
    if (outroStart <= introEnd) outroStart = Math.max(introEnd, phrases.length - 2);
    let drop = -1; for (let i = 1; i < phrases.length; i++){ if (phrases[i].lvl === 'fort' && phrases[i].e - phrases[i-1].e > 0.18){ drop = i; break; } }
    if (drop < 0) drop = introEnd < phrases.length ? introEnd : 0;
    let brk = -1; for (let i = introEnd + 1; i < outroStart; i++){ if ((phrases[i].e < 0.62 || phrases[i].low < 0.45) && phrases[i-1].e >= 0.62){ brk = i; break; } }
    post(id, 'progress', 0.7);
    const k = key(full, sr);
    post(id, 'progress', 0.95);
    // forme d'onde réduite (400 points)
    const W = 400, wf = [], wl = [], step = eF.length / W;
    const mF = pct(eF, 0.98) || 1e-6, mL = pct(eL, 0.98) || 1e-6;
    for (let i = 0; i < W; i++){ let s = 0, l = 0; const a = Math.floor(i*step), z = Math.max(a+1, Math.floor((i+1)*step)); for (let j=a;j<z;j++){ s = Math.max(s, eF[j]); l = Math.max(l, eL[j]); } wf.push(Math.min(99, Math.round(s/mF*99))); wl.push(Math.min(99, Math.round(l/mL*99))); }
    const energy = Math.round(norm.reduce((s,v)=>s+v,0)/nBars*100)/100;
    postMessage({id, type:'done', result:{
      bpm, beat:Math.round(firstDown*1000)/1000, down0:Math.round(down0*1000)/1000, dur:Math.round(dur*100)/100, bars:nBars,
      key:k, energy, phrases, introEnd: phrases[introEnd] ? phrases[introEnd].bar : 0,
      outro: phrases[outroStart] ? phrases[outroStart].bar : nBars, drop: phrases[drop] ? phrases[drop].bar : 0,
      brk: brk >= 0 ? phrases[brk].bar : -1, wf, wl, barE: norm.map(v => Math.round(v*100))
    }});
  } catch (e){ postMessage({id, type:'error', message: String(e && e.message || e)}); }
};
function post(id, type, v){ postMessage({id, type, v}); }
