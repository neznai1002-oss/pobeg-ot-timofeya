'use strict';
// =====================================================
//  ПОБЕГ ОТ ТИМОФЕЯ — v0.2
//  Интро -> улица (уворот) -> школа (поиск ключа / банька Коча) -> побег
// =====================================================
const C = document.getElementById('c'), X = C.getContext('2d');
const W = 960, H = 540, G = 440;
let portrait = false;
let RS = 1;
function fit(){ const s = Math.min(innerWidth / W, innerHeight / H); const dpr = Math.min(window.devicePixelRatio || 1, 2); RS = Math.max(1, Math.min(s*dpr, 1920/W)); C.width = Math.round(W*RS); C.height = Math.round(H*RS); C.style.width = W*s + 'px'; C.style.height = H*s + 'px'; portrait = innerHeight > innerWidth * 1.1; }
addEventListener('resize', fit); fit();

const cl = (v,a,b) => Math.max(a, Math.min(b, v));
const seg = (t,a,b) => cl((t-a)/(b-a), 0, 1);
const lerp = (a,b,k) => a + (b-a)*k;
const ease = k => k < .5 ? 2*k*k : 1 - Math.pow(-2*k+2, 2)/2;
const rand = (a,b) => a + Math.random()*(b-a);
const ri = n => Math.floor(Math.random()*n);
const pick = a => a[ri(a.length)];
const fmtTime = s => { s = Math.floor(s); return Math.floor(s/60) + ':' + String(s%60).padStart(2,'0'); };

// ---------------- ЗВУК ----------------
let AC = null, master = null, drone = null;
function initAudio(){
  if (AC){ if (AC.state === 'suspended') AC.resume(); return; }
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = .6; master.connect(AC.destination); } catch(e){ AC = null; }
}
function tone(f, d, type='sine', v=.3, f2){
  if (!AC) return; const o = AC.createOscillator(), g = AC.createGain(), n = AC.currentTime;
  o.type = type; o.frequency.setValueAtTime(f, n); if (f2) o.frequency.exponentialRampToValueAtTime(f2, n+d);
  g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n+d);
  o.connect(g); g.connect(master); o.start(n); o.stop(n+d+.05);
}
function noise(d, v=.3, freq=800){
  if (!AC || v <= 0.001) return; const b = AC.createBuffer(1, Math.max(1, Math.floor(AC.sampleRate*d)), AC.sampleRate), a = b.getChannelData(0);
  for (let i=0;i<a.length;i++) a[i] = Math.random()*2-1;
  const s = AC.createBufferSource(); s.buffer = b; const f = AC.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
  const g = AC.createGain(), n = AC.currentTime; g.gain.setValueAtTime(v, n); g.gain.exponentialRampToValueAtTime(.001, n+d);
  s.connect(f); f.connect(g); g.connect(master); s.start();
}
function startDrone(){
  if (!AC || drone) return; const o = AC.createOscillator(), o2 = AC.createOscillator(), g = AC.createGain();
  o.type = 'sawtooth'; o.frequency.value = 55; o2.type = 'sine'; o2.frequency.value = 58.5; g.gain.value = .045;
  o.connect(g); o2.connect(g); g.connect(master); o.start(); o2.start(); drone = {o, o2};
}
function stopDrone(){ if (drone){ try { drone.o.stop(); drone.o2.stop(); } catch(e){} drone = null; } }
const later = (ms, fn) => setTimeout(fn, ms);
const SFX = {
  step: v => noise(.05, .14*v, 350),
  door: () => { noise(.25, .3, 500); tone(260, .45, 'sawtooth', .04, 170); },
  slam: () => { noise(.35, .8, 160); tone(70, .3, 'square', .2, 40); },
  knock: () => { noise(.12, .9, 120); tone(60, .15, 'square', .25, 40); },
  lock: () => { tone(1300, .05, 'square', .15); later(130, () => tone(900, .07, 'square', .15)); },
  search: () => noise(.6, .12, 2600),
  key: () => [880, 1175, 1568].forEach((f,i) => later(i*110, () => tone(f, .3, 'triangle', .2))),
  sting: () => { tone(90, 1.8, 'sawtooth', .22, 40); noise(.8, .2, 300); },
  swoosh: () => noise(.25, .5, 3000),
  heart: v => { tone(60, .12, 'sine', .5*v, 45); later(160, () => tone(55, .12, 'sine', .35*v, 40)); },
  beat: () => { tone(110, .12, 'square', .07, 55); noise(.05, .1, 5000); },
  scream: () => { tone(950, 1.8, 'sawtooth', .22, 320); noise(1.4, .35, 1600); },
  win: () => [523, 659, 784, 1047].forEach((f,i) => later(i*150, () => tone(f, .45, 'triangle', .2))),
  hiss: () => noise(1.4, .07, 4000),
  bad: () => tone(160, .25, 'square', .08, 120),
};
let voiceOn = true;
function say(text, pitch, rate){
  if (!voiceOn) return;
  try { if (!window.speechSynthesis) return; const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ru-RU'; u.pitch = pitch; u.rate = rate; u.volume = 1; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch(e){}
}
const VOICE = { T: [0.1, 0.85], P: [1.7, 0.8], K: [0.4, 0.95] };
const sayAs = (who, text) => say(text, VOICE[who][0], VOICE[who][1]);

// ---------------- ВВОД ----------------
const keys = {};
let pressAction = false, tapped = false, uiButtons = [], paused = false;
addEventListener('keydown', e => {
  keys[e.code] = true; initAudio();
  if (['KeyE','Space','Enter','KeyW','ArrowUp'].includes(e.code)) pressAction = true;
  if (e.code === 'Escape' || e.code === 'KeyP') togglePause();
  if (e.code === 'Space') e.preventDefault();
});
addEventListener('keyup', e => { keys[e.code] = false; });
const touches = new Map();
function toCanvas(e){ const r = C.getBoundingClientRect(); return { x: (e.clientX - r.left) * W / r.width, y: (e.clientY - r.top) * H / r.height }; }
const BTN = { left:{x:88,y:458,r:54}, right:{x:212,y:458,r:54}, run:{x:735,y:466,r:46}, act:{x:862,y:438,r:64}, pause:{x:922,y:36,r:26} };
function controlsOn(){ return !paused && ((scene === 'game' && !S.dialog) || (scene === 'street' && ST.phase === 'run')); }
function hitBtn(p){
  if (scene === 'game' && !S.dialog && Math.hypot(p.x-BTN.pause.x, p.y-BTN.pause.y) < BTN.pause.r + 10) return 'pause';
  if (!controlsOn()) return null;
  for (const k of ['left','right','run','act']){ const b = BTN[k]; if (Math.hypot(p.x-b.x, p.y-b.y) < b.r + 14) return k; }
  return null;
}
C.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); tryFullscreen();
  const p = toCanvas(e), b = hitBtn(p);
  if (b){ if (b === 'pause') togglePause(); else { touches.set(e.pointerId, b); if (b === 'act') pressAction = true; } return; }
  for (const u of uiButtons) if (p.x >= u.x && p.x <= u.x+u.w && p.y >= u.y && p.y <= u.y+u.h){ u.cb(); uiButtons = []; return; }
  tapped = true;
});
C.addEventListener('pointermove', e => {
  if (!touches.has(e.pointerId)) return; const b = hitBtn(toCanvas(e));
  if (b === 'left' || b === 'right') touches.set(e.pointerId, b);
});
const endTouch = e => touches.delete(e.pointerId);
C.addEventListener('pointerup', endTouch); C.addEventListener('pointercancel', endTouch); C.addEventListener('pointerleave', endTouch);
C.addEventListener('contextmenu', e => e.preventDefault());
const held = name => { for (const v of touches.values()) if (v === name) return true; return false; };
const inLeft = () => keys.ArrowLeft || keys.KeyA || held('left');
const inRight = () => keys.ArrowRight || keys.KeyD || held('right');
const inRun = () => keys.ShiftLeft || keys.ShiftRight || held('run');
let fsTried = false;
function tryFullscreen(){
  if (fsTried) return; fsTried = true;
  try { const d = document.documentElement; if (d.requestFullscreen && !document.fullscreenElement)
    d.requestFullscreen().then(() => { if (screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(()=>{}); }).catch(()=>{}); } catch(e){}
}
function togglePause(){ if (scene === 'game' && !S.dialog) paused = !paused; }

// ---------------- РИСОВАНИЕ: ОБЩЕЕ ----------------
function rr(x,y,w,h,r){ r = Math.min(r, w/2, h/2); X.beginPath(); X.moveTo(x+r,y); X.arcTo(x+w,y,x+w,y+h,r); X.arcTo(x+w,y+h,x,y+h,r); X.arcTo(x,y+h,x,y,r); X.arcTo(x,y,x+w,y,r); X.closePath(); }
function txt(s, x, y, size, color, align='center', bold=true, font='Arial'){ X.font = `${bold?'bold ':''}${size}px ${font}`; X.textAlign = align; X.fillStyle = color; X.fillText(s, x, y); }
function otxt(s, x, y, size, color, stroke='#000', lw=6, font='Impact, Arial Black, Arial'){ X.font = `bold ${size}px ${font}`; X.textAlign = 'center'; X.lineJoin = 'round'; X.lineWidth = lw; X.strokeStyle = stroke; X.strokeText(s, x, y); X.fillStyle = color; X.fillText(s, x, y); }
function wrap(s, maxW, size){ X.font = `bold ${size}px Arial`; const words = s.split(' '), lines = []; let cur = '';
  for (const w of words){ const t = cur ? cur + ' ' + w : w; if (X.measureText(t).width > maxW && cur){ lines.push(cur); cur = w; } else cur = t; }
  if (cur) lines.push(cur); return lines; }
function uiBtn(x, y, w, h, label, cb, col='#d61f1f', size=26){
  X.fillStyle = 'rgba(0,0,0,.45)'; rr(x+3,y+5,w,h,14); X.fill();
  const bg = X.createLinearGradient(0,y,0,y+h); bg.addColorStop(0,'rgba(48,46,54,.96)'); bg.addColorStop(1,'rgba(16,15,20,.96)');
  X.fillStyle = bg; X.strokeStyle = col; X.lineWidth = 3; rr(x,y,w,h,14); X.fill(); X.stroke();
  X.fillStyle = 'rgba(255,255,255,.08)'; rr(x+4,y+3,w-8,h*.4,10); X.fill();
  X.save(); X.shadowColor = 'rgba(0,0,0,.8)'; X.shadowBlur = 4; txt(label, x+w/2, y+h/2+size*0.36, size, '#fff'); X.restore(); uiButtons.push({x,y,w,h,cb});
}
function bubble(x, y, text, size=24){
  const lines = wrap(text, 360, size); X.font = `bold ${size}px Arial`;
  const w = Math.max(...lines.map(l => X.measureText(l).width)) + 34, h = lines.length*(size+6) + 20;
  const bx = cl(x - w/2, 10, W - w - 10), by = cl(y - h - 18, 84, H);
  X.fillStyle = 'rgba(0,0,0,.35)'; rr(bx+4,by+5,w,h,14); X.fill();
  X.fillStyle = '#fff'; X.strokeStyle = '#000'; X.lineWidth = 3; rr(bx,by,w,h,14); X.fill(); X.stroke();
  const tx = cl(x, bx+24, bx+w-24);
  X.beginPath(); X.moveTo(tx-11, by+h-2); X.lineTo(cl(x, 10, W-10), Math.max(y, by+h+12)); X.lineTo(tx+11, by+h-2); X.fill(); X.stroke();
  X.fillRect(tx-9, by+h-5, 18, 6);
  lines.forEach((l,i) => txt(l, bx+w/2, by + 14 + size*0.85 + i*(size+6), size, '#111'));
}
function subtitle(text, alpha=1){
  X.globalAlpha = cl(alpha,0,1); X.fillStyle = 'rgba(0,0,0,.72)'; X.fillRect(0,H-150,W,46);
  txt(text, W/2, H-118, 23, '#fff'); X.globalAlpha = 1;
}
function vignette(power=.75, cx=W/2, cy=H/2, inner=150, outer=620, color='0,0,0'){
  const vg = X.createRadialGradient(cx,cy,inner,cx,cy,outer); vg.addColorStop(0,`rgba(${color},0)`); vg.addColorStop(1,`rgba(${color},${power})`);
  X.fillStyle = vg; X.fillRect(-20,-20,W+40,H+40);
}
const OUT = 'rgba(14,9,9,.85)';
function shade(hex, k){
  let h = String(hex).replace('#',''); if (h.length === 3) h = h.split('').map(c => c+c).join('');
  const n = parseInt(h, 16); if (isNaN(n)) return hex; let r = (n>>16)&255, g = (n>>8)&255, b = n&255;
  if (k > 0){ r += (255-r)*k; g += (255-g)*k; b += (255-b)*k; } else { r *= 1+k; g *= 1+k; b *= 1+k; }
  return `rgb(${r|0},${g|0},${b|0})`;
}
function fo(lw=1.8){ X.fill(); X.lineWidth = lw; X.strokeStyle = OUT; X.stroke(); }
function limb(x, y, ang, len, w, color, shoe){
  X.save(); X.translate(x,y); X.rotate(ang);
  X.fillStyle = color; rr(-w/2,0,w,len,w/2); fo();
  X.fillStyle = 'rgba(255,255,255,.12)'; rr(-w/2+2,3,Math.max(2,w*.28),len-8,2); X.fill();
  if (shoe){ X.fillStyle = shoe; rr(-w/2-1,len-7,w+10,9,4); fo(1.5); X.fillStyle = 'rgba(255,255,255,.22)'; X.fillRect(-w/2+1,len-6,w+5,2); }
  X.restore();
}
// o: flip(смотрит влево), rot, s, ph, m(идёт), run, top, pants, skin, hair, uniform, girl, knife, face, armsUp, armAng, chain, towel, hat, venik, messy, glow, hoodie
function person(x, y, o){
  X.save(); X.translate(x,y); X.rotate(o.rot||0); const s = o.s||1; X.scale(o.flip?-s:s, s);
  const amp = o.run ? 0.9 : 0.5, a = o.m ? Math.sin(o.ph)*amp : 0;
  X.fillStyle = 'rgba(0,0,0,.32)'; X.beginPath(); X.ellipse(0, 1, 25, 5.5, 0, 0, 7); X.fill();
  X.translate(0, o.m ? -Math.abs(Math.sin(o.ph))*4 : Math.sin(performance.now()/520 + x*.01)*0.9);
  const skin = o.skin || '#f0c49a', top = o.uniform ? '#1d2b5a' : o.top, sleeve = o.uniform ? '#1a2750' : shade(o.top, -.08);
  const pants = o.towel ? skin : o.pants;
  if (o.girl){ X.fillStyle = shade(o.hair,-.1); rr(-16,-121,32,48,12); fo(); }
  if (o.uniform){ X.fillStyle = '#7a3e1e'; rr(-25,-89,12,40,5); fo(); X.fillStyle = '#5e2f16'; rr(-25,-70,12,4,2); X.fill(); }
  const backArm = o.armsUp ? Math.PI-0.5 : (o.m ? a*1.1 : 0.12);
  limb(-3,-84, backArm, 34, 9, shade(sleeve,-.22), null);
  X.save(); X.translate(-3,-84); X.rotate(backArm); X.fillStyle = shade(skin,-.15); X.beginPath(); X.arc(0,37,5,0,7); fo(1.3); X.restore();
  limb(-4,-42, a, 42, 11, shade(pants,-.2), o.shoe||'#161616');
  limb(4,-42, -a, 42, 11, pants, o.shoe||'#161616');
  if (o.hoodie){ X.fillStyle = shade(top,-.15); X.beginPath(); X.ellipse(-5,-95,13,9,0,0,7); fo(); }
  const tg = X.createLinearGradient(-15,0,15,0); tg.addColorStop(0, shade(top,.2)); tg.addColorStop(1, shade(top,-.25));
  X.fillStyle = tg; rr(-15,-91,30,54,8); fo();
  if (o.uniform){
    X.fillStyle = '#f4f4f0'; X.beginPath(); X.moveTo(-6,-91); X.lineTo(11,-91); X.lineTo(3,-68); X.closePath(); fo(1.2);
    X.strokeStyle = 'rgba(0,0,0,.45)'; X.lineWidth = 1.5; X.beginPath(); X.moveTo(-7,-90); X.lineTo(2,-66); X.lineTo(12,-90); X.stroke();
    X.fillStyle = '#c4262e'; X.beginPath(); X.moveTo(1,-89); X.lineTo(5,-89); X.lineTo(6,-72); X.lineTo(3,-65); X.lineTo(0,-72); X.closePath(); fo(1);
    X.fillStyle = '#e2c25a'; for (const by of [-60,-50]){ X.beginPath(); X.arc(7,by,2.2,0,7); X.fill(); }
    X.strokeStyle = 'rgba(255,255,255,.18)'; X.lineWidth = 1.5; X.strokeRect(-11,-62,8,6);
    X.strokeStyle = '#4a2410'; X.lineWidth = 2.5; X.beginPath(); X.moveTo(-10,-90); X.lineTo(-6,-60); X.stroke();
  } else if (!o.towel){
    X.fillStyle = shade(pants,-.35); X.fillRect(-15,-44,30,4);
  }
  if (o.hoodie){ X.fillStyle = shade(top,-.12); rr(-8,-62,22,13,4); fo(1.2); X.strokeStyle = '#ddd'; X.lineWidth = 1.5; X.beginPath(); X.moveTo(6,-90); X.lineTo(5,-76); X.moveTo(10,-90); X.lineTo(11,-77); X.stroke(); }
  if (o.towel){ X.fillStyle = '#f6f3ec'; rr(-17,-51,34,25,6); fo(1.4); X.fillStyle = '#ddd6c4'; X.fillRect(-17,-45,34,2); X.fillRect(-17,-38,34,2); }
  if (o.chain){
    X.strokeStyle = '#f5c935'; X.lineWidth = 3.4; X.beginPath(); X.arc(2,-91,11,0.25,Math.PI-0.25); X.stroke();
    X.strokeStyle = '#fff3a0'; X.lineWidth = 1; X.beginPath(); X.arc(2,-91,11,0.6,1.2); X.stroke();
    X.fillStyle = '#ffd94a'; X.beginPath(); X.arc(2,-79,4,0,7); fo(1); X.fillStyle = '#fff6c0'; X.fillRect(0,-81,2,2);
  }
  X.fillStyle = shade(skin,-.18); X.fillRect(-4,-98,9,10);
  const hg = X.createRadialGradient(6,-112,2,2,-106,19); hg.addColorStop(0, shade(skin,.18)); hg.addColorStop(1, shade(skin,-.14));
  X.fillStyle = hg; X.beginPath(); X.arc(2,-106,16,0,7); fo();
  X.fillStyle = shade(skin,-.1); X.beginPath(); X.ellipse(-9,-104,4,5.5,0,0,7); fo(1.2);
  X.fillStyle = 'rgba(230,90,90,.22)'; X.beginPath(); X.arc(13,-99,3.5,0,7); X.fill();
  // волосы
  X.fillStyle = o.hair; X.beginPath(); X.arc(2,-108,17,Math.PI,Math.PI*2);
  X.lineTo(19,-105); X.lineTo(14,-113); X.lineTo(8,-109); X.lineTo(2,-114); X.lineTo(-5,-110); X.lineTo(-15,-100); X.closePath(); fo(1.5);
  X.fillStyle = 'rgba(255,255,255,.12)'; X.beginPath(); X.ellipse(-1,-119,7,2.5,-.3,0,7); X.fill();
  if (o.messy){ X.fillStyle = o.hair; X.beginPath(); for (let i=0;i<6;i++){ X.moveTo(-14+i*6,-117); X.lineTo(-12+i*6 + (i%2?3:-2),-133+(i%3)*3); X.lineTo(-8+i*6,-117); } fo(1.2); }
  if (o.hat){ X.fillStyle = '#e6d8b8'; X.beginPath(); X.moveTo(-18,-112); X.lineTo(22,-112); X.lineTo(11,-139); X.lineTo(-7,-139); X.closePath(); fo(1.5); X.fillStyle = '#cdbb94'; rr(-19,-115,42,6,3); fo(1.2); }
  const f = o.face || 'normal';
  X.lineCap = 'round';
  if (f === 'angry'){
    X.fillStyle = 'rgba(60,20,30,.25)'; X.beginPath(); X.ellipse(6,-104,4,2,0,0,7); X.ellipse(14,-104,4,2,0,0,7); X.fill();
    X.fillStyle = '#fff4e0'; X.beginPath(); X.ellipse(6,-108,3.8,3,0,0,7); X.ellipse(14,-108,3.8,3,0,0,7); fo(1);
    X.fillStyle = '#d00'; X.beginPath(); X.arc(7,-108,1.9,0,7); X.arc(15,-108,1.9,0,7); X.fill();
    if (o.glow){ X.save(); X.globalCompositeOperation = 'lighter'; const eg = X.createRadialGradient(11,-108,1,11,-108,17); eg.addColorStop(0,'rgba(255,40,20,.6)'); eg.addColorStop(1,'rgba(255,0,0,0)'); X.fillStyle = eg; X.beginPath(); X.arc(11,-108,17,0,7); X.fill(); X.restore(); }
    X.strokeStyle = '#140c0c'; X.lineWidth = 3; X.beginPath(); X.moveTo(1,-116); X.lineTo(9,-112); X.moveTo(19,-116); X.lineTo(11,-112); X.stroke();
    X.fillStyle = '#3a1010'; X.beginPath(); X.moveTo(4,-97); X.quadraticCurveTo(10,-93,17,-97); X.lineTo(16,-95); X.quadraticCurveTo(10,-91,5,-95); X.closePath(); X.fill();
    X.strokeStyle = '#fff'; X.lineWidth = 1.2; X.beginPath(); for (let i=0;i<4;i++){ X.moveTo(6+i*3,-96.5); X.lineTo(7+i*3,-94.5); } X.stroke();
    X.fillStyle = 'rgba(40,30,30,.35)'; for (let i=0;i<9;i++){ X.fillRect(2+(i*5)%15, -96+((i*3)%6), 1.2, 1.2); }
  } else if (f === 'happy'){
    X.strokeStyle = '#140c0c'; X.lineWidth = 2.5; X.beginPath(); X.arc(7,-107,2.5,Math.PI*1.1,Math.PI*1.9); X.moveTo(17.5,-107); X.arc(15,-107,2.5,Math.PI*1.1,Math.PI*1.9); X.stroke();
    X.fillStyle = '#5a1a1a'; X.beginPath(); X.arc(11,-100,5,0.05,Math.PI-0.05); X.closePath(); fo(1.2);
  } else {
    const big = f !== 'normal';
    X.fillStyle = '#fff'; X.beginPath(); X.ellipse(6,-108,big?4.6:3.4,big?5:3.8,0,0,7); X.ellipse(14,-108,big?4.6:3.4,big?5:3.8,0,0,7); fo(1);
    X.fillStyle = '#1b1410'; X.beginPath(); X.arc(7,-108,big?1.7:2,0,7); X.arc(15,-108,big?1.7:2,0,7); X.fill();
    X.fillStyle = '#fff'; X.fillRect(7.3,-109.6,1.2,1.2); X.fillRect(15.3,-109.6,1.2,1.2);
    X.strokeStyle = '#1b1410'; X.lineWidth = 2;
    X.beginPath(); if (big){ X.moveTo(2,-115); X.quadraticCurveTo(6,-118,10,-115); X.moveTo(11,-115); X.quadraticCurveTo(15,-118,19,-115); } else { X.moveTo(3,-113.5); X.lineTo(9,-114); X.moveTo(12,-114); X.lineTo(18,-113.5); } X.stroke();
    if (f === 'scream'){ X.fillStyle = '#3a0a0a'; X.beginPath(); X.ellipse(11,-96,5,7.5,0,0,7); fo(1.2); X.fillStyle = '#c84a4a'; X.beginPath(); X.ellipse(11,-92,3,2.5,0,0,7); X.fill(); }
    else if (f === 'scared'){ X.fillStyle = '#3a0a0a'; X.beginPath(); X.ellipse(11,-97,3,4,0,0,7); fo(1); }
    else { X.strokeStyle = '#3a1a1a'; X.lineWidth = 2; X.beginPath(); X.arc(11,-101,4,0.25,Math.PI-0.25); X.stroke(); }
  }
  X.strokeStyle = shade(skin,-.35); X.lineWidth = 1.6; X.beginPath(); X.moveTo(17,-106); X.quadraticCurveTo(20,-102,16.5,-101); X.stroke();
  let frontArm = o.armsUp ? Math.PI-0.2 : (o.knife ? -1.25 + Math.sin((o.ph||0)*.5)*.08 : (o.m ? -a*1.1 : -0.12));
  if (o.armAng !== undefined) frontArm = o.armAng;
  X.save(); X.translate(3,-84); X.rotate(frontArm);
  X.fillStyle = sleeve; rr(-4.5,0,9,34,4.5); fo();
  if (o.knife){
    X.fillStyle = '#4a2a12'; rr(-3.2,29,6.4,14,2); fo(1.2);
    X.fillStyle = '#9aa0a8'; rr(-6,42,12,3,1); fo(1);
    const kg = X.createLinearGradient(-4,0,5,0); kg.addColorStop(0,'#f2f5fa'); kg.addColorStop(1,'#8d96a3');
    X.fillStyle = kg; X.beginPath(); X.moveTo(-3.6,45); X.lineTo(4.2,45); X.lineTo(1,76); X.closePath(); fo(1.2);
    X.fillStyle = 'rgba(255,255,255,.9)'; X.fillRect(-1.6,48,1.3,20);
  }
  if (o.venik){ X.fillStyle = '#6b4a22'; rr(-2,34,4,16,2); fo(1); X.fillStyle = '#3f7a2a'; X.beginPath(); X.ellipse(0,62,10,17,0,0,7); fo(1.2); X.fillStyle = '#6aac45'; X.beginPath(); X.ellipse(-3,58,5,10,0.3,0,7); X.ellipse(4,66,4,8,-0.3,0,7); X.fill(); }
  X.fillStyle = skin; X.beginPath(); X.arc(0,36,5.2,0,7); fo(1.3);
  X.restore();
  X.restore();
}

const KOBILJON = { top:'#1d2b5a', pants:'#2a2a35', hair:'#1a1410', skin:'#d9a477', uniform:true };
const TIMOFEY  = { top:'#5d5f66', pants:'#2d3a4f', hair:'#3b2a1a', skin:'#e8b88f', knife:true, face:'angry', messy:true, glow:true, hoodie:true, s:1.22 };
const KOCH     = { top:'#d9a477', skin:'#d9a477', pants:'#f4f1ea', hair:'#111', towel:true, hat:true, venik:true, s:1.1 };
const KIDS = [
  { x:540, top:'#2c7a4b', pants:'#333', hair:'#5a3a1a' },
  { x:590, top:'#a8323a', pants:'#2a2a50', hair:'#c9962e', girl:true },
  { x:640, top:'#3b5ea8', pants:'#3a3a3a', hair:'#111' },
];

// ---------------- ИНТРО ----------------
function iStairY(x){ if (x >= 300) return G; const i = Math.min(6, Math.ceil((300-x)/40)); return G - 25*i; }
function iRailY(x){ return G - 95 - (320 - x)*0.625; }
function floorDraw(x0, x1, cx=0){
  const fg = X.createLinearGradient(0,G,0,H); fg.addColorStop(0,'#806a52'); fg.addColorStop(1,'#2c231b');
  X.fillStyle = fg; X.fillRect(x0,G,x1-x0,H-G);
  X.strokeStyle = 'rgba(0,0,0,.25)'; X.lineWidth = 1.5;
  for (let i=1;i<7;i++){ const y = G + (H-G)*Math.pow(i/7,1.5); X.beginPath(); X.moveTo(x0,y); X.lineTo(x1,y); X.stroke(); }
  const vx = cx + W/2, st = 70;
  for (let x = Math.floor((cx-300)/st)*st; x < cx + W + 300; x += st){ if (x < x0-300 || x > x1+300) continue; X.beginPath(); X.moveTo(x,G); X.lineTo(vx + (x-vx)*2.2, H); X.stroke(); }
  const sh = X.createLinearGradient(0,G,0,G+45); sh.addColorStop(0,'rgba(255,255,255,.12)'); sh.addColorStop(1,'rgba(255,255,255,0)'); X.fillStyle = sh; X.fillRect(x0,G,x1-x0,45);
  X.fillStyle = '#241a14'; X.fillRect(x0,G-10,x1-x0,10); X.fillStyle = 'rgba(255,255,255,.1)'; X.fillRect(x0,G-10,x1-x0,2);
}
function wallDetail(w){
  const g = X.createLinearGradient(0,40,0,G); g.addColorStop(0,'rgba(0,0,0,.38)'); g.addColorStop(.45,'rgba(0,0,0,0)'); g.addColorStop(1,'rgba(0,0,0,.18)');
  X.fillStyle = g; X.fillRect(0,40,w,G-40);
  for (let i=0;i<w/80;i++){ const sx = (i*373)%w, sy = 70 + (i*97)%(G-230), r = 16 + (i*13)%42; X.fillStyle = `rgba(0,0,0,${.03 + (i%3)*.015})`; X.beginPath(); X.ellipse(sx,sy,r,r*.7,0,0,7); X.fill(); }
  X.strokeStyle = 'rgba(0,0,0,.2)'; X.lineWidth = 2; for (let x=50;x<w;x+=125) X.strokeRect(x,G-106,105,84);
  X.strokeStyle = 'rgba(255,255,255,.06)'; X.lineWidth = 1; for (let x=50;x<w;x+=125) X.strokeRect(x+2,G-104,105,84);
  X.fillStyle = 'rgba(255,255,255,.09)'; X.fillRect(0,G-124,w,2); X.fillStyle = 'rgba(0,0,0,.45)'; X.fillRect(0,40,w,7);
}
function introBackground(doorOpen){
  X.fillStyle = '#56665a'; X.fillRect(0,0,W,G); X.fillStyle = '#3c4b40'; X.fillRect(0,G-120,W,120);
  X.fillStyle = '#26302a'; X.fillRect(0,G-123,W,5); X.fillStyle = '#2f3833'; X.fillRect(0,0,W,40);
  for (const wx of [560, 800]){
    X.fillStyle = '#1b2236'; X.fillRect(wx,110,110,150); X.fillStyle = '#e8e4c0'; X.beginPath(); X.arc(wx+80,140,10,0,7); X.fill();
    X.strokeStyle = '#d9d6c8'; X.lineWidth = 6; X.strokeRect(wx,110,110,150);
    X.beginPath(); X.moveTo(wx+55,110); X.lineTo(wx+55,260); X.moveTo(wx,185); X.lineTo(wx+110,185); X.stroke();
  }
  X.fillStyle = '#d8cfa8'; X.fillRect(470,140,60,80);
  ['НЕ','БЕГАТЬ','ПО','ШКОЛЕ!'].forEach((s,i) => txt(s, 500, 165+i*15, 11, '#7a2a2a'));
  floorDraw(0, W);
  X.fillStyle = '#2b2118'; X.fillRect(350,G-178,100,178);
  if (doorOpen){ X.fillStyle = '#0c0c10'; X.fillRect(356,G-172,88,172); X.fillStyle = '#8b5a33'; X.beginPath(); X.moveTo(356,G-172); X.lineTo(380,G-160); X.lineTo(380,G-10); X.lineTo(356,G); X.fill(); }
  else { X.fillStyle = '#8b5a33'; X.fillRect(356,G-172,88,172); X.strokeStyle = '#6a4325'; X.lineWidth = 3; X.strokeRect(366,G-160,68,65); X.strokeRect(366,G-85,68,70); X.fillStyle = '#d8b44a'; X.beginPath(); X.arc(432,G-88,5,0,7); X.fill(); }
  X.fillStyle = '#e9e4d2'; X.fillRect(375,G-205,50,22); txt('5 «Б»', 400, G-189, 15, '#222');
  X.fillStyle = '#8f8c82'; X.fillRect(0,G-150,60,150); X.fillStyle = '#bdb9ac'; X.fillRect(0,G-150,60,5);
  for (let i=1;i<=6;i++){ const x1 = 300-40*i, top = G-25*i; X.fillStyle = i%2 ? '#9a978c' : '#918e84'; X.fillRect(x1,top,40,G-top); X.fillStyle = '#c4c0b3'; X.fillRect(x1,top,40,5); X.fillStyle = 'rgba(0,0,0,.18)'; X.fillRect(x1+37,top,3,25); }
  X.strokeStyle = '#3a2a1a'; X.lineWidth = 3;
  for (let i=0;i<7;i++){ const px = 300-40*i+20; if (px > 300) continue; X.beginPath(); X.moveTo(px, iStairY(px)); X.lineTo(px, iRailY(px)); X.stroke(); }
  X.strokeStyle = '#4a321c'; X.lineWidth = 7; X.beginPath(); X.moveTo(320,iRailY(320)); X.lineTo(60,iRailY(60)); X.lineTo(0,iRailY(60)); X.stroke();
  for (const lx of [180,520,820]){ X.fillStyle = '#fff6c8'; X.fillRect(lx-40,40,80,8); }
}
function introFrame(t){
  const sc = {};
  let tx = 1080, tm = false, trun = false;
  if (t >= 2 && t < 5){ tx = lerp(1080, 760, seg(t,2,5)); tm = true; }
  else if (t >= 5 && t < 10.5) tx = 760;
  else if (t >= 10.5 && t < 13){ tx = lerp(760, 640, seg(t,10.5,13)); tm = true; }
  else if (t >= 13 && t < 15.3){ tx = lerp(640, 330, seg(t,13,15.3)); tm = true; trun = true; }
  else if (t >= 15.3) tx = 330;
  sc.tim = { x:tx, y:iStairY(tx), m:tm, run:trun, ph:t*(trun?13:6) };
  let px = 480, py = G, rot = 0, pm = false, flip = false, face = 'normal', armsUp = false;
  if (t >= 3.5) face = 'scared';
  if (t >= 10.5 && t < 12.6){ px = lerp(480, 190, seg(t,10.5,12.6)); py = iStairY(px); pm = true; flip = true; }
  else if (t >= 12.6){ const k = seg(t,12.6,13.2); flip = true; px = lerp(190,222,k); rot = lerp(0,-1.0,ease(k)); py = lerp(iStairY(190), iStairY(222)-12, k) - Math.sin(k*Math.PI)*18; }
  if (t >= 15.3){ face = 'scream'; armsUp = t < 17.8; }
  sc.p = { x:px, y:py, rot, m:pm, run:true, flip, face, armsUp, ph:t*14, chain:true };
  sc.kids = KIDS.map((k,i) => { const st = 7.5 + i*0.25, kk = seg(t, st, st+0.9); return { x:lerp(k.x,400,kk), m:kk>0&&kk<1, run:true, flip:kk>0, face:t>=3.5?'scared':'normal', ph:t*14+i, vis:kk<1 }; });
  sc.doorOpen = t >= 7.3 && t < 9.7;
  return sc;
}
let IN = { t:0, fired:{}, steps:{} };
const iOnce = (k, at, fn) => { if (IN.t >= at && !IN.fired[k]){ IN.fired[k] = true; fn(); } };
function updateIntro(dt){
  IN.t += dt; const t = IN.t;
  iOnce('drone', 1.8, () => { startDrone(); SFX.sting(); });
  iOnce('tim', 5, () => sayAs('T', 'А ну-ка стой, стой!'));
  iOnce('slam', 9.7, SFX.slam);
  iOnce('trip', 12.6, () => { noise(.3,.9,220); tone(130,.4,'square',.25,45); });
  iOnce('scream', 15.3, () => { say('Галдааааа!', 2, 0.55); SFX.scream(); });
  iOnce('stop', 18, stopDrone);
  const sc = introFrame(t);
  for (const [k,ch] of [['t',sc.tim],['p',sc.p]]){ if (!ch.m) continue; const n = Math.floor(ch.ph/Math.PI); if (IN.steps[k] !== n){ IN.steps[k] = n; SFX.step(1); } }
  if (t >= 19.6) startStreet();
}
function drawIntro(){
  const t = IN.t, sc = introFrame(t);
  X.save();
  if (t >= 15.3 && t < 17.8){ const k = 1 - seg(t,15.3,17.8); X.translate((Math.random()-.5)*16*k, (Math.random()-.5)*16*k); }
  introBackground(sc.doorOpen);
  sc.kids.forEach((k,i) => { if (k.vis && k.x > 402) person(k.x, G, Object.assign({}, KIDS[i], k, {s:.95})); });
  person(sc.tim.x, sc.tim.y, Object.assign({}, TIMOFEY, sc.tim, {flip:true}));
  person(sc.p.x, sc.p.y, Object.assign({}, KOBILJON, sc.p));
  vignette(); X.restore();
  if (t >= 5 && t < 7.4) bubble(sc.tim.x - 20, sc.tim.y - 165, 'А ну-ка стой, стой!', 30);
  if (t >= 12.6 && t < 13.6){ X.globalAlpha = 1 - seg(t,13.2,13.6); otxt('БАХ!', 200, 260, 46, '#ffdd33'); X.globalAlpha = 1; }
  const fio = (a,b,f=.3) => Math.min(seg(t,a,a+f), 1 - seg(t,b-f,b));
  if (t >= 7.5 && t < 9.8) subtitle('Все быстро забежали в класс...', fio(7.5,9.8));
  if (t >= 9.8 && t < 12.5) subtitle('...а ты, как герой, побежал на лестницу!', fio(9.8,12.5));
  if (t >= 13.3 && t < 15.2) subtitle('Споткнулся... Тимофей уже рядом!', fio(13.3,15.2));
  if (t >= 15.3 && t < 18.3) galdaText(t - 15.3);
  if (t < 2.2){ X.globalAlpha = 1 - seg(t,1.4,2.2); X.fillStyle = '#000'; X.fillRect(0,0,W,H); drawTitle(230); X.globalAlpha = 1; }
  if (t >= 18){ X.fillStyle = `rgba(0,0,0,${seg(t,18,19.5)})`; X.fillRect(0,0,W,H); }
  uiBtn(800, 14, 146, 40, 'Пропустить ▶▶', () => startStreet(), '#777', 17);
}
function galdaText(k){
  const a = seg(k,0,.3);
  X.fillStyle = `rgba(200,0,0,${.45*(1-seg(k,0,1.2))})`; X.fillRect(0,0,W,H);
  X.save(); X.translate(W/2 + (Math.random()-.5)*8, 170 + (Math.random()-.5)*8); X.scale(.4+.6*a + Math.sin(k*30)*.03, .4+.6*a);
  otxt('ГАЛДААА!!!', 0, 0, 110, '#ffe14a', '#000', 10); X.restore();
}
function drawTitle(y){ X.save(); X.shadowColor = 'rgba(255,20,20,.75)'; X.shadowBlur = 28; otxt('ПОБЕГ ОТ ТИМОФЕЯ', W/2, y + Math.sin(performance.now()/90)*.6, 76, '#e0201c', '#2a0000', 8); X.restore(); X.fillStyle = 'rgba(120,0,0,.6)'; X.fillRect(W/2-280, y+16, 560, 3); }
// =====================================================
//  МИР ШКОЛЫ
// =====================================================
const ROOM_W = 1300, RDOOR = 110, STAIRS = 2430, EXIT_X = 150, CORR_W = 2600;
const TYPES = {
  desk:     { w:110, h:62,  label:'Парта', search:true },
  tdesk:    { w:150, h:78,  label:'Учительский стол', search:true },
  cabinet:  { w:90,  h:190, label:'Шкаф', hide:true, hideLabel:'Спрятаться в шкаф' },
  shelf:    { w:120, h:200, label:'Стеллаж', search:true },
  shelfH:   { w:120, h:200, label:'Стеллаж', hide:true, hideLabel:'Спрятаться за стеллаж' },
  ctable:   { w:160, h:70,  label:'Стол', search:true },
  under:    { w:160, h:70,  label:'Стол со скатертью', hide:true, hideLabel:'Залезть под стол' },
  counter:  { w:220, h:95,  label:'Раздача', search:true },
  fridge:   { w:90,  h:170, label:'Холодильник', search:true },
  bench:    { w:200, h:45,  label:'Скамейка', search:true },
  balls:    { w:90,  h:80,  label:'Корзина с мячами', search:true },
  mats:     { w:150, h:110, label:'Маты', hide:true, hideLabel:'Спрятаться за маты' },
  couch:    { w:170, h:60,  label:'Кушетка', search:true },
  medcab:   { w:90,  h:160, label:'Аптечка', search:true },
  screen:   { w:120, h:150, label:'Ширма', hide:true, hideLabel:'Спрятаться за ширму' },
  lab:      { w:170, h:80,  label:'Лабораторный стол', search:true },
  flasks:   { w:110, h:180, label:'Шкаф с колбами', search:true },
  safe:     { w:80,  h:90,  label:'Сейф', search:true },
  boxes:    { w:120, h:80,  label:'Коробки', search:true },
  mops:     { w:70,  h:130, label:'Швабры и вёдра', search:true },
  bigbox:   { w:130, h:120, label:'Большая коробка', hide:true, hideLabel:'Залезть в коробку' },
  locker:   { w:120, h:170, label:'Шкафчики', search:true },
  tazik:    { w:80,  h:40,  label:'Тазик', search:true },
  polok:    { w:220, h:90,  label:'Полок', hide:true, hideLabel:'Лечь на полок' },
  palm:     { w:90,  h:150, label:'Пальма', hide:true, hideLabel:'Спрятаться за пальму' },
};
const ROOM_DEFS = [
  { id:'canteen', name:'Столовая',       theme:'canteen', corr:'f1', dx:560,  items:[['ctable',420],['under',690],['counter',990],['fridge',1200]] },
  { id:'gym',     name:'Спортзал',       theme:'gym',     corr:'f1', dx:1050, items:[['bench',430],['balls',760],['mats',1050]] },
  { id:'store1',  name:'Подсобка',       theme:'store',   corr:'f1', dx:1300, items:[['mops',400],['boxes',640],['bigbox',900],['shelf',1150]] },
  { id:'c3a',     name:'Класс 3 «А»',    theme:'class',   corr:'f1', dx:1560, items:[['desk',360],['desk',540],['desk',720],['tdesk',960],['cabinet',1190]] },
  { id:'med',     name:'Медпункт',       theme:'med',     corr:'f1', dx:1960, items:[['couch',420],['medcab',700],['screen',960]] },
  { id:'c5b',     name:'Класс 5 «Б»',    theme:'class',   corr:'f2', dx:430,  items:[['desk',360],['desk',540],['desk',720],['tdesk',960],['cabinet',1190]] },
  { id:'chem',    name:'Кабинет химии',  theme:'chem',    corr:'f2', dx:780,  items:[['lab',420],['lab',700],['flasks',960],['cabinet',1190]] },
  { id:'store2',  name:'Подсобка',       theme:'store',   corr:'f2', dx:1100, items:[['boxes',400],['mops',620],['bigbox',880],['shelf',1150]] },
  { id:'lib',     name:'Библиотека',     theme:'lib',     corr:'f2', dx:1400, items:[['shelf',380],['shelf',580],['shelf',780],['shelfH',1000],['tdesk',1190]] },
  { id:'dir',     name:'Кабинет директора', theme:'dir',  corr:'f2', dx:1740, items:[['tdesk',480],['safe',760],['shelf',980],['cabinet',1190]] },
  { id:'store3',  name:'Подсобка',       theme:'store',   corr:'f2', dx:2020, items:[['mops',420],['bigbox',680],['boxes',940],['shelf',1170]] },
  { id:'c7v',     name:'Класс 7 «В»',    theme:'class',   corr:'f2', dx:2250, items:[['desk',360],['desk',540],['desk',720],['tdesk',960],['cabinet',1190]] },
];
const BOARD_TEXT = ['Тема урока: ПОБЕГ', 'Д/З: не попадись Тимофею', 'Дежурный: Кобилжон', '2 + 2 = 4', 'Не бегать по коридорам!', 'Контрольная в пятницу'];
const EMPTY_MSG = ['Пусто.', 'Тут только жвачка...', 'Дневник с двойками. Не то.', 'Пыль и паутина.', 'Чьи-то носки... фу.', 'Пенал без ручек.', 'Огрызок яблока.', 'Шпаргалка по химии. Не то.', 'Пусто. Ключа нет.', 'Сломанный калькулятор.'];

let S = null, P = null, T = null, LOCS = {}, scene = 'menu';
function newRun(fast){
  S = { fast, time:0, hasKey:false, hasGolda:true, toast:null, bubbles:[], dialog:null, fade:0, shake:0,
        hb:0, mb:0, searched:0, total:0, appearAt: fast ? rand(60,120) : rand(300,600), exitOpen:false, outT:0, doorShake:0,
        warned:false, kochMet:false, flash:0, banya:null };
  P = { loc:'f1', x:300, dir:-1, hidden:null, stam:100, tired:false, searching:null, ph:0, moving:false, running:false, stepN:0 };
  T = { active:false, loc:'f1', x:-500, dir:1, state:'patrol', goal:null, wait:0, mem:0, seen:99, shoutCd:0, ph:0, moving:false, transit:0, next:null, stepN:0, bangT:0, flipT:0, last:null };
  LOCS = {};
  LOCS.f1 = { id:'f1', name:'1 этаж', type:'corr', w:CORR_W, items:[mk('locker',820), mk('palm',1180), mk('locker',1780), mk('palm',2120), mk('locker',2290)] };
  LOCS.f2 = { id:'f2', name:'2 этаж', type:'corr', w:CORR_W, items:[mk('palm',280), mk('locker',610), mk('palm',1250), mk('locker',1570), mk('palm',1900)] };
  const banyaId = pick(['store1','store2','store3']);
  for (const d of ROOM_DEFS){
    const b = d.id === banyaId;
    LOCS[d.id] = { id:d.id, name: b ? 'Банька Коч братана' : d.name, plate:d.name, theme: b ? 'banya' : d.theme, type:'room', w:ROOM_W, corr:d.corr, dx:d.dx,
      items: (b ? [['tazik',470],['polok',1080]] : d.items).map(([t,x]) => mk(t,x)), banya:b, known:false, board:pick(BOARD_TEXT) };
  }
  S.banya = banyaId;
  const pool = [];
  for (const L of Object.values(LOCS)) for (const it of L.items) if (TYPES[it.t].search && !L.banya){ S.total++; if (it.t !== 'safe') pool.push(it); }
  pick(pool).key = true;
}
function mk(t, x){ return { t, x, searched:false }; }
const curLoc = () => LOCS[P.loc];
function toast(text, dur=3, color='#fff'){ S.toast = { text, t:0, dur, color }; }
function addB(who, text, dur=2.4, voice=true){ S.bubbles = S.bubbles.filter(b => b.who !== who); S.bubbles.push({ who, text, t:0, dur }); if (voice) sayAs(who, text); }

// =====================================================
//  УЛИЦА: Тимофей встречает сзади
// =====================================================
let ST = null, menuFast = false;
const ST_DOOR = 1480, ST_W = 1800;
function startStreet(){
  stopDrone(); try { speechSynthesis.cancel(); } catch(e){}
  newRun(menuFast); scene = 'street'; paused = false;
  ST = { t:0, phase:'walk', pt:0, px:180, py:0, pm:true, prun:false, pph:0, pdir:1, tx:-300, tm:false, trun:false, tph:0, swing:-1.25, stam:100, tired:false, stepN:0, tStepN:0, tStun:0, shoutT:3 };
  toast('На следующий день... Ты идёшь в школу.', 3.2);
}
function updateStreet(dt){
  const s = ST; s.t += dt; s.pt += dt;
  if (s.phase === 'walk'){
    s.px += 115*dt; s.pph += dt*8;
    const n = Math.floor(s.pph/Math.PI); if (n !== s.stepN){ s.stepN = n; SFX.step(.5); }
    if (s.px >= 560){ s.phase = 'ambush'; s.pt = 0; s.tx = s.px - 560; SFX.sting(); startDrone(); }
  } else if (s.phase === 'ambush'){
    s.pm = false; s.tm = true; s.trun = true; s.tph += dt*13;
    s.tx = lerp(s.px - 560, s.px - 80, ease(seg(s.pt, 0, .9)));
    if (s.pt >= .9){ s.phase = 'qte'; s.pt = 0; s.tm = false; s.pdir = -1; addB('T', 'А ну-ка стой, стой!', 1.8); }
  } else if (s.phase === 'qte'){
    s.swing = lerp(-1.25, -2.7, seg(s.pt, 0, .4));
    if (pressAction || tapped){ s.phase = 'dodge'; s.pt = 0; SFX.swoosh(); s.pdir = 1; }
    else if (s.pt >= 2.0){ s.swing = -0.4; loseFrom('street', 'Ты не успел увернуться!'); }
  } else if (s.phase === 'dodge'){
    s.swing = lerp(-2.7, -0.3, seg(s.pt, 0, .18));
    const k = seg(s.pt, 0, .45); s.px += (k < 1 ? 330*dt : 0); s.py = -Math.sin(k*Math.PI)*45; s.pm = true; s.pph += dt*14;
    if (s.pt >= .7){ s.phase = 'run'; s.pt = 0; s.py = 0; s.tStun = 0.7; toast('БЕГИ В ШКОЛУ!  ▶', 2.5, '#ffdd33'); }
  } else if (s.phase === 'run'){
    const mv = (inRight()?1:0) - (inLeft()?1:0);
    const wantRun = inRun() && mv !== 0 && s.stam > 0 && !s.tired, sp = wantRun ? 290 : 175;
    if (wantRun){ s.stam -= 26*dt; if (s.stam <= 0){ s.stam = 0; s.tired = true; } } else { s.stam = Math.min(100, s.stam + 16*dt); if (s.tired && s.stam > 30) s.tired = false; }
    s.px = cl(s.px + mv*sp*dt, 60, ST_DOOR); s.pm = mv !== 0; s.prun = wantRun; if (mv) s.pdir = mv; s.pph += dt*(wantRun?14:9)*(mv?1:0);
    if (s.pm){ const n = Math.floor(s.pph/Math.PI); if (n !== s.stepN){ s.stepN = n; SFX.step(.8); } }
    s.tStun -= dt; s.swing = undefined;
    if (s.tStun <= 0){
      s.tm = true; s.trun = true; s.tx += Math.sign(s.px - s.tx) * 205 * dt; s.tph += dt*13;
      const n = Math.floor(s.tph/Math.PI); if (n !== s.tStepN){ s.tStepN = n; SFX.step(1.2); }
      s.shoutT -= dt; if (s.shoutT <= 0){ s.shoutT = 4; addB('T', pick(['А ну-ка стой, стой!', 'Иди сюда!', 'Не убежишь!']), 1.6); }
    }
    if (Math.abs(s.px - s.tx) < 40) loseFrom('street', 'Тимофей догнал тебя на улице!');
    else if (s.px >= ST_DOOR - 5){ s.phase = 'lobby'; s.pt = 0; SFX.door(); P.x = 300; P.dir = -1; S.exitOpen = true; S.outT = 0; S.bubbles = []; S.fade = .3; }
  } else if (s.phase === 'lobby'){
    S.outT = seg(s.pt, 0, 2.6);
    if (pressAction || tapped){ s.phase = 'knock'; s.pt = 0; S.exitOpen = false; SFX.slam(); SFX.lock(); S.shake = .4; toast('Ты успел закрыть дверь!', 2); }
    else if (s.pt >= 2.6){ loseFrom('lobbyfail', 'Ты не успел закрыть дверь!'); }
  } else if (s.phase === 'knock'){
    const k = Math.floor(s.pt / .85), prev = Math.floor((s.pt - dt) / .85);
    if (s.pt < 10 && k !== prev){ SFX.knock(); S.doorShake = .18; S.shake = .12; }
    S.doorShake = Math.max(0, S.doorShake - dt);
    if (s.pt >= 1 && !s.b1){ s.b1 = 1; addB('T', 'А ну-ка открывай!', 2.5); }
    if (s.pt >= 5 && !s.b2){ s.b2 = 1; addB('T', 'Я всё равно тебя достану!', 2.5); }
    if (s.pt >= 10.4 && !s.b3){ s.b3 = 1; SFX.lock(); toast('Щёлк... Тимофей запер дверь снаружи и ушёл.', 3.5); }
    if (s.pt >= 13.6 && !s.b4){ s.b4 = 1; toast(S.fast ? 'Он вернётся через 1–2 минуты. Найди ключ!' : 'Он вернётся через 5–10 минут. Найди ключ!', 4, '#ffdd33'); }
    if (s.pt >= 17.5) beginGame();
  }
}
function beginGame(){
  scene = 'game'; S.time = 0; S.exitOpen = false; S.doorShake = 0; P.loc = 'f1'; P.x = 300; P.dir = 1;
  stopDrone(); startDrone();
  later(300, () => { if (scene === 'game') addB('P', 'Надо найти ключ... или Коч братана.', 3, false); });
}

// =====================================================
//  НАВИГАЦИЯ И ИИ ТИМОФЕЯ
// =====================================================
function route(from, to){
  const A = LOCS[from], B = LOCS[to];
  if (A.type === 'room') return { x:RDOOR, toLoc:A.corr, toX:A.dx };
  const targetCorr = B.type === 'room' ? B.corr : B.id;
  if (targetCorr !== from) return { x:STAIRS, toLoc: from === 'f1' ? 'f2' : 'f1', toX:STAIRS - 40 };
  return { x:B.dx, toLoc:B.id, toX:RDOOR + 50 };
}
function adjacent(a, b){
  const A = LOCS[a], B = LOCS[b]; if (!A || !B) return false;
  if (A.type === 'room' && A.corr === b) return true; if (B.type === 'room' && B.corr === a) return true;
  return A.type === 'corr' && B.type === 'corr';
}
function pickGoal(){
  const ids = Object.keys(LOCS).filter(k => !LOCS[k].banya && k !== T.loc);
  const id = (Math.random() < .25 && !LOCS[P.loc].banya && P.loc !== T.loc) ? P.loc : pick(ids);
  const L = LOCS[id]; T.goal = { loc:id, x: rand(220, L.w - 160) }; T.wait = rand(1.5, 3.5);
}
function appear(){
  T.active = true; T.loc = 'f1'; T.x = EXIT_X + 30; T.dir = 1; T.state = 'patrol'; T.transit = 2.2; T.next = { loc:'f1', x:EXIT_X + 30 }; pickGoal();
  SFX.lock(); later(300, SFX.door); later(500, SFX.sting);
  toast('ТИМОФЕЙ ВЕРНУЛСЯ В ШКОЛУ...', 4, '#ff4040'); S.flash = .5;
  later(900, () => { if (scene === 'game') sayAs('T', 'Я вернулся!'); });
}
function tSee(){
  if (T.state !== 'chase'){ if (T.shoutCd <= 0){ addB('T', 'Пизда тебе!', 2); T.shoutCd = 8; } SFX.sting(); }
  T.state = 'chase'; T.seen = 0; T.mem = 6;
  if (!S.chaseHint){ S.chaseHint = true; toast('БЕГИ! Оторвись от него и спрячься, пока он не видит. Или беги в баньку!', 4.5, '#ff6060'); } T.last = { loc:P.loc, x:P.x };
}
function tMove(dt, speed){
  const g = T.goal; if (!g) return true;
  let tx, portal = null;
  if (T.loc !== g.loc){ portal = route(T.loc, g.loc); tx = portal.x; } else tx = g.x;
  const dx = tx - T.x;
  if (Math.abs(dx) <= speed*dt + 2){
    T.x = tx; T.moving = false;
    if (portal){
      if (LOCS[portal.toLoc].banya){ startBang(); return false; }
      T.transit = .85; T.next = { loc:portal.toLoc, x:portal.toX };
      if (T.loc === P.loc || portal.toLoc === P.loc) SFX.door();
      return false;
    }
    return true;
  }
  T.dir = Math.sign(dx); T.x += T.dir*speed*dt; T.moving = true; T.ph += dt*(speed > 150 ? 13 : 7);
  return false;
}
function startBang(){
  T.state = 'bang'; T.bangT = 0; T.moving = false; T.goal = null;
  if (P.loc === S.banya){
    later(200, () => { if (scene === 'game' && T.state === 'bang') addB('T', 'А ну-ка выходи!', 2.2); });
    later(2600, () => { if (scene === 'game' && P.loc === S.banya) addB('K', 'Коч! Не трогай братана!', 2.4); });
  }
}
function updateT(dt){
  if (!T.active){
    if (S.time >= S.appearAt) appear();
    else if (!S.warned && S.time >= S.appearAt - 25){ S.warned = true; toast('Слышны шаги у входа...', 3, '#ff8080'); SFX.knock(); }
    return;
  }
  T.shoutCd -= dt; T.seen += dt;
  if (T.transit > 0){ T.transit -= dt; if (T.transit <= 0){ T.loc = T.next.loc; T.x = T.next.x; } return; }
  const same = T.loc === P.loc, dx = P.x - T.x;
  if (same && !P.hidden && ((Math.abs(dx) < 520 && (Math.sign(dx) === T.dir || Math.abs(dx) < 140)) || (T.state === 'chase' && Math.abs(dx) < 620))) tSee();
  if (same && P.hidden && T.seen < .7 && Math.abs(dx) < 330){ lose('Тимофей видел, куда ты спрятался!'); return; }
  if (same && !P.hidden && Math.abs(dx) < 42){ lose('Тимофей поймал тебя!'); return; }
  if (T.state === 'chase'){
    if (T.seen > 0.05) T.mem -= dt; else T.last = { loc:P.loc, x:P.x };
    if (T.mem > 0) T.goal = { loc:T.last.loc, x:T.last.x };
    if (T.mem <= 0 || (T.seen > 0.05 && T.loc === T.last.loc && Math.abs(T.x - T.last.x) < 6)){ T.state = 'search'; T.goal = T.last; T.wait = 5; }
    tMove(dt, 200);
  } else if (T.state === 'search'){
    if (tMove(dt, 140)){ T.wait -= dt; T.flipT -= dt; if (T.flipT <= 0){ T.dir *= -1; T.flipT = 1.2; } if (T.wait <= 0){ T.state = 'patrol'; pickGoal(); } }
  } else if (T.state === 'bang'){
    T.bangT += dt; const k = Math.floor(T.bangT/.9), pk = Math.floor((T.bangT-dt)/.9);
    if (k !== pk && T.bangT < 4.5 && (P.loc === S.banya || P.loc === T.loc)){ SFX.knock(); S.shake = .1; }
    if (T.bangT >= 5){ T.state = 'patrol'; T.mem = 0; pickGoal(); if (P.loc === S.banya) toast('Тимофей ушёл от баньки...', 2.5); }
  } else {
    if (!T.goal) pickGoal();
    if (tMove(dt, 115)){ T.wait -= dt; T.flipT -= dt; if (T.flipT <= 0){ T.dir *= -1; T.flipT = rand(.8, 1.6); } if (T.wait <= 0) pickGoal(); }
  }
}
function proximity(){
  if (!T.active) return 0;
  if (T.transit > 0) return (T.loc === P.loc || T.next.loc === P.loc) ? .35 : 0;
  if (T.loc === P.loc) return cl(1 - Math.abs(T.x - P.x)/1300, .3, 1);
  return adjacent(T.loc, P.loc) ? .22 : 0;
}

// =====================================================
//  ИГРОК И ВЗАИМОДЕЙСТВИЯ
// =====================================================
function interactables(){
  const L = curLoc(), list = [];
  if (P.hidden) return [{ x:P.x, label:'Вылезти', act:unhide }];
  if (L.type === 'corr'){
    for (const R of Object.values(LOCS)) if (R.type === 'room' && R.corr === L.id) list.push({ x:R.dx, label:'Войти: ' + (R.known ? 'Банька' : R.plate), act:() => goTo(R.id, RDOOR + 50) });
    list.push({ x:STAIRS, label: L.id === 'f1' ? 'Подняться на 2 этаж' : 'Спуститься на 1 этаж', act:() => goTo(L.id === 'f1' ? 'f2' : 'f1', STAIRS - 40) });
    if (L.id === 'f1') list.push({ x:EXIT_X, label: S.hasKey ? 'ОТКРЫТЬ ВЫХОД' : 'Выход (заперто)', act:tryExit, hot:S.hasKey });
  } else {
    list.push({ x:RDOOR, label:'Выйти в коридор', act:() => goTo(L.corr, L.dx) });
    if (L.banya) list.push({ x:740, label:'Поговорить с Кочем', act:talkKoch, hot:true });
  }
  for (const it of L.items){ const ty = TYPES[it.t];
    if (ty.hide) list.push({ x:it.x, label:ty.hideLabel, act:() => hide(it) });
    else if (!it.searched) list.push({ x:it.x, label:'Обыскать: ' + ty.label, act:() => startSearch(it) });
  }
  return list;
}
function nearest(){ let best = null, bd = 80; for (const i of interactables()){ const d = Math.abs(i.x - P.x); if (d < bd){ bd = d; best = i; } } return best; }
function goTo(loc, x){
  const from = P.loc; P.loc = loc; P.x = x; S.fade = .35; SFX.door(); S.bubbles = S.bubbles.filter(b => b.who === 'P');
  const L = LOCS[loc];
  if (L.banya && !L.known){ L.known = true; later(350, () => { if (scene === 'game'){ addB('K', 'КОЧ!', 1.8); SFX.hiss(); } }); later(2000, () => { if (scene === 'game') toast('Ты нашёл баньку Коч братана! Тут Тимофей тебя не тронет.', 4, '#ffdd33'); }); }
  else if (L.banya) later(300, () => { if (scene === 'game') addB('K', pick(['Коч!', 'Коч! Заходи, братан.', 'Коч! Пар что надо.']), 1.8); });
  if (T.active && T.state === 'chase' && T.loc === from && T.seen < .25 && T.transit <= 0) T.last = { loc, x };
}
function startSearch(it){ P.searching = { it, t:0 }; P.moving = false; SFX.search(); }
function finishSearch(it){
  it.searched = true; S.searched++;
  if (it.t === 'safe'){ addB('P', 'Сейф заперт. Ключа тут нет.', 2, false); return; }
  if (it.key && !S.hasKey){ S.hasKey = true; SFX.key(); S.flash = .25; toast('ТЫ НАШЁЛ КЛЮЧ! Беги к выходу на 1 этаже!', 4, '#ffdd33'); addB('P', 'Есть ключ!', 2, true); }
  else if (it.key) addB('P', 'Ещё один ключ? А, тот же самый.', 2, false);
  else addB('P', pick(EMPTY_MSG), 1.8, false);
}
function hide(it){ P.hidden = it; P.x = it.x; P.moving = false; SFX.door(); }
function unhide(){ P.hidden = null; SFX.door(); }
function tryExit(){
  if (!S.hasKey){ SFX.bad(); addB('P', 'Заперто. Нужен ключ!', 1.8, false); return; }
  SFX.lock(); later(200, SFX.door); win();
}
function talkKoch(){
  S.kochMet = true;
  if (!S.hasGolda){ addB('K', 'Коч! Беги уже, братан! Выход на первом этаже!', 2.6); return; }
  if (S.hasKey){ addB('K', 'Коч! Ключ уже у тебя? Красава. Голду оставь себе.', 3); return; }
  sayAs('K', 'Коч! Братан, ключ нужен?');
  S.dialog = { name:'Коч братан', text:'Коч! Братан, от Тимофея бежишь? Есть у меня ключ от школы. Давай голду — и он твой.', opts:[
    { label:'Отдать голду', cb:() => { S.dialog = null; S.hasGolda = false; S.hasKey = true; SFX.key(); S.flash = .25; addB('K', 'Коч! Красава! Беги, братан!', 2.6); toast('Ты получил КЛЮЧ! Беги к выходу на 1 этаже!', 4, '#ffdd33'); } },
    { label:'Потом', cb:() => { S.dialog = null; addB('K', 'Коч. Думай, братан.', 1.6); } },
  ]};
}
function updatePlayer(dt){
  if (P.searching){ P.searching.t += dt; if (P.searching.t >= .9){ const it = P.searching.it; P.searching = null; finishSearch(it); } P.stam = Math.min(100, P.stam + 16*dt); return; }
  if (P.hidden){ P.stam = Math.min(100, P.stam + 20*dt); if (P.tired && P.stam > 30) P.tired = false; if (pressAction) unhide(); return; }
  const mv = (inRight()?1:0) - (inLeft()?1:0);
  const wantRun = inRun() && mv !== 0 && P.stam > 0 && !P.tired, sp = wantRun ? 310 : 175;
  if (wantRun){ P.stam -= 18*dt; if (P.stam <= 0){ P.stam = 0; P.tired = true; } }
  else { P.stam = Math.min(100, P.stam + 20*dt); if (P.tired && P.stam > 30) P.tired = false; }
  const L = curLoc(); P.x = cl(P.x + mv*sp*dt, 60, L.w - 60);
  P.moving = mv !== 0; P.running = wantRun; if (mv) P.dir = mv; P.ph += dt*(wantRun?14:9)*(mv?1:0);
  if (P.moving){ const n = Math.floor(P.ph/Math.PI); if (n !== P.stepN){ P.stepN = n; SFX.step(wantRun ? 1 : .6); } }
  if (pressAction){ const n = nearest(); if (n) n.act(); }
}
function updateGame(dt){
  if (S.dialog){ if (pressAction) S.dialog.opts[0].cb(); return; }
  S.time += dt;
  updatePlayer(dt); if (scene !== 'game') return;
  updateT(dt); if (scene !== 'game') return;
  const pr = proximity();
  if (T.active && T.moving && pr > 0){ const n = Math.floor(T.ph/Math.PI); if (n !== T.stepN){ T.stepN = n; SFX.step(1.3*pr); } }
  S.hb -= dt; if (T.active && pr > 0 && S.hb <= 0){ SFX.heart(.4 + pr*.6); S.hb = lerp(1.1, .42, pr); }
  if (T.state === 'chase' && T.active){ S.mb -= dt; if (S.mb <= 0){ SFX.beat(); S.mb = .28; } }
  if (curLoc().banya && Math.random() < dt*.15) SFX.hiss();
}
// =====================================================
//  ОТРИСОВКА: УЛИЦА
// =====================================================
function drawStreet(){
  const s = ST;
  if (s.phase === 'lobby' || s.phase === 'knock' || (scene === 'lose' && loseSrc === 'lobbyfail')){ drawWorld(); return; }
  const cam = cl(s.px - W/2 + 120, 0, ST_W - W), t = performance.now()/1000;
  const sky = X.createLinearGradient(0,0,0,G); sky.addColorStop(0,'#4f8fd6'); sky.addColorStop(.6,'#a8cbe9'); sky.addColorStop(1,'#f3ddb0'); X.fillStyle = sky; X.fillRect(0,0,W,G);
  const sg = X.createRadialGradient(150,95,10,150,95,170); sg.addColorStop(0,'rgba(255,248,210,.95)'); sg.addColorStop(1,'rgba(255,240,190,0)'); X.fillStyle = sg; X.fillRect(0,0,420,300);
  X.fillStyle = '#fff8d8'; X.beginPath(); X.arc(150,95,34,0,7); X.fill();
  X.save(); X.translate(-cam*.12 + t*6 % 1400, 0); X.fillStyle = 'rgba(255,255,255,.9)';
  for (const [cx,cy,k] of [[-600,70,1],[200,80,1.2],[620,55,.9],[1050,100,1.1],[1500,65,1]]){ X.beginPath(); X.ellipse(cx,cy,40*k,18*k,0,0,7); X.ellipse(cx+35*k,cy-12*k,32*k,22*k,0,0,7); X.ellipse(cx+72*k,cy,36*k,16*k,0,0,7); X.fill(); }
  X.restore();
  X.strokeStyle = '#333'; X.lineWidth = 2; for (let i=0;i<3;i++){ const bx = (t*40 + i*70) % (W+200) - 100, by = 120 + i*14 + Math.sin(t*3+i)*4; X.beginPath(); X.moveTo(bx-7,by-3); X.quadraticCurveTo(bx-3,by-6,bx,by); X.quadraticCurveTo(bx+3,by-6,bx+7,by-3); X.stroke(); }
  X.save(); X.translate(-cam*.3,0);
  for (let i=0;i<12;i++){ const hx = i*200 - 100, hh = 120 + (i*53)%90, hw = 150; X.fillStyle = ['#8b9bb0','#7f8fa6','#95a3b6'][i%3]; X.fillRect(hx, G-30-hh, hw, hh);
    X.fillStyle = 'rgba(255,240,180,.55)'; for (let r=0;r<Math.floor(hh/40);r++) for (let c=0;c<4;c++) if ((r+c+i)%3) X.fillRect(hx+14+c*34, G-30-hh+16+r*40, 16, 20); }
  X.restore();
  X.save(); X.translate(-cam*.6,0); X.fillStyle = '#4e7a3a'; for (let i=0;i<30;i++){ X.beginPath(); X.arc(i*90, G-40, 46 + (i*17)%20, 0, 7); X.fill(); } X.restore();
  X.save(); X.translate(-cam,0);
  // школа
  const bw = X.createLinearGradient(1150,0,1850,0); bw.addColorStop(0,'#a8503e'); bw.addColorStop(1,'#7d3a2c'); X.fillStyle = bw; X.fillRect(1150,70,700,G-70);
  X.fillStyle = 'rgba(0,0,0,.12)'; for (let y=80;y<G;y+=16){ X.fillRect(1150, y, 700, 2); for (let x=1150 + ((y/16)%2)*24; x<1850; x+=48) X.fillRect(x, y, 2, 16); }
  X.fillStyle = '#5a2a20'; X.fillRect(1135,52,730,22); X.fillStyle = '#e9e4d2'; X.fillRect(1135,70,730,5);
  X.strokeStyle = '#555'; X.lineWidth = 4; X.beginPath(); X.moveTo(1180,52); X.lineTo(1180,-40); X.stroke();
  X.fillStyle = '#d22'; X.beginPath(); X.moveTo(1182,-38); for (let i=0;i<=8;i++) X.lineTo(1182 + i*9, -38 + Math.sin(t*4 + i*.7)*3); for (let i=8;i>=0;i--) X.lineTo(1182 + i*9, -10 + Math.sin(t*4 + i*.7)*3); X.fill();
  for (let r=0;r<2;r++) for (let c=0;c<5;c++){ const wx = 1185 + c*120, wy = 130 + r*120; if (Math.abs(wx+40-ST_DOOR) < 100 && r === 1) continue;
    const wg = X.createLinearGradient(wx,wy,wx+80,wy+85); wg.addColorStop(0,'#bcd8f0'); wg.addColorStop(.5,'#3c5070'); wg.addColorStop(1,'#26344c'); X.fillStyle = wg; X.fillRect(wx,wy,80,85);
    X.strokeStyle = '#f2efe6'; X.lineWidth = 5; X.strokeRect(wx,wy,80,85); X.beginPath(); X.moveTo(wx+40,wy); X.lineTo(wx+40,wy+85); X.stroke();
    X.fillStyle = '#e9e4d2'; X.fillRect(wx-6,wy+85,92,7); }
  X.fillStyle = '#e9e4d2'; X.fillRect(1325, 80, 310, 38); X.strokeStyle = '#7a1f1f'; X.lineWidth = 2; X.strokeRect(1329,84,302,30); txt('ШКОЛА  №1', 1480, 109, 26, '#7a1f1f');
  X.fillStyle = '#4a2e1a'; X.fillRect(ST_DOOR-70, G-196, 140, 196);
  const dg = X.createLinearGradient(ST_DOOR-60,0,ST_DOOR+60,0); dg.addColorStop(0,'#9a6438'); dg.addColorStop(1,'#6e4424');
  X.fillStyle = dg; X.fillRect(ST_DOOR-60, G-188, 58, 188); X.fillRect(ST_DOOR+2, G-188, 58, 188);
  X.fillStyle = '#b8d4e8'; X.fillRect(ST_DOOR-50, G-175, 38, 62); X.fillRect(ST_DOOR+12, G-175, 38, 62);
  X.fillStyle = 'rgba(255,255,255,.5)'; X.fillRect(ST_DOOR-46, G-172, 6, 56); X.fillRect(ST_DOOR+16, G-172, 6, 56);
  X.fillStyle = '#d8b44a'; X.fillRect(ST_DOOR-12, G-100, 6, 22); X.fillRect(ST_DOOR+6, G-100, 6, 22);
  X.fillStyle = '#a5a5a5'; X.fillRect(ST_DOOR-100, G-10, 200, 10); X.fillStyle = '#bdbdbd'; X.fillRect(ST_DOOR-85, G-18, 170, 8);
  // деревья
  for (const tx of [120, 520, 900]){
    X.fillStyle = '#5a3d22'; rr(tx-9, G-150, 18, 150, 4); X.fill(); X.fillStyle = 'rgba(0,0,0,.2)'; X.fillRect(tx+2, G-150, 7, 150);
    for (const [ox,oy,r,c] of [[0,-175,58,'#2f6a2c'],[-38,-145,40,'#346f30'],[38,-145,40,'#2c6229'],[-15,-195,36,'#3f8a38'],[20,-165,30,'#4a9a40']]){ X.fillStyle = c; X.beginPath(); X.arc(tx+ox, G+oy, r, 0, 7); X.fill(); }
    X.fillStyle = 'rgba(255,255,200,.18)'; X.beginPath(); X.arc(tx-20, G-200, 20, 0, 7); X.fill();
  }
  X.fillStyle = '#5d8f3c'; X.fillRect(0,G-24,1150,24); X.fillStyle = '#4a7a30'; for (let x=0;x<1150;x+=7) X.fillRect(x, G-28-(x*13)%8, 2, 10);
  X.strokeStyle = '#2f2f2f'; X.lineWidth = 3; for (let x=0;x<1150;x+=24){ X.beginPath(); X.moveTo(x,G-64); X.lineTo(x,G); X.stroke(); X.fillStyle = '#2f2f2f'; X.beginPath(); X.moveTo(x-4,G-64); X.lineTo(x,G-72); X.lineTo(x+4,G-64); X.fill(); }
  X.beginPath(); X.moveTo(0,G-52); X.lineTo(1150,G-52); X.moveTo(0,G-16); X.lineTo(1150,G-16); X.stroke();
  X.fillStyle = '#9a9a9a'; X.fillRect(0,G,ST_W,62); X.fillStyle = 'rgba(0,0,0,.15)'; for (let x=0;x<ST_W;x+=70) X.fillRect(x,G,2,62); X.fillRect(0,G+30,ST_W,2);
  X.fillStyle = '#c8c8c8'; X.fillRect(0,G+62,ST_W,8);
  X.fillStyle = '#3d3d42'; X.fillRect(0,G+70,ST_W,H-G-70); X.fillStyle = '#e8e8e0'; for (let x=0;x<ST_W;x+=120) X.fillRect(x+20,G+86,60,5);
  const losing = scene === 'lose';
  if (s.tx > -100) person(s.tx, G, Object.assign({}, TIMOFEY, { flip: s.px < s.tx, m:s.tm && !losing, run:s.trun, ph:s.tph, armAng: losing ? lerp(-2.7, -0.5, seg(loseT, .3, .55)) : s.swing }));
  const pFace = s.phase === 'walk' ? 'normal' : (losing ? 'scream' : 'scared');
  person(s.px, G + s.py, Object.assign({}, KOBILJON, { flip: s.pdir < 0, m:s.pm && !losing, run:s.prun || s.phase !== 'walk', ph:s.pph, face:pFace, chain:true, armsUp: losing && loseT > .6 }));
  X.restore();
  for (const b of S.bubbles){ if (b.who === 'T') bubble(s.tx - cam, G - 175, b.text, 22); else if (b.who === 'P') bubble(s.px - cam, G - 140, b.text, 22); }
  vignette(.45);
  if (s.phase === 'dodge' && s.pt < .5) otxt('ВЖУХ!', W/2, 200, 60, '#fff');
  if (s.phase === 'qte' && scene !== 'lose'){ X.fillStyle = `rgba(0,0,0,${.35*seg(s.pt,0,.3)})`; X.fillRect(0,0,W,H); qteBtn('УВЕРНИСЬ!', 1 - s.pt/2.0); }
}
function qteBtn(label, k){
  const cx = W/2, cy = 300, pulse = 1 + Math.sin(performance.now()/80)*.04;
  X.save(); X.translate(cx, cy); X.scale(pulse, pulse);
  X.fillStyle = '#d61f1f'; X.beginPath(); X.arc(0,0,92,0,7); X.fill();
  X.strokeStyle = '#fff'; X.lineWidth = 9; X.beginPath(); X.arc(0,0,106,-Math.PI/2,-Math.PI/2 + Math.PI*2*cl(k,0,1)); X.stroke();
  X.restore();
  otxt(label, cx, cy + 12, label.length > 10 ? 28 : 36, '#fff', '#000', 5);
  txt('ЖМИ!', cx, cy + 140, 24, '#ffdd33');
}

// =====================================================
//  ОТРИСОВКА: ШКОЛА
// =====================================================
let cam = 0;
function drawWorld(){
  const L = curLoc();
  cam = cl(P.x - W/2, 0, L.w - W);
  X.save();
  if (S.shake > 0) X.translate((Math.random()-.5)*14*S.shake/.4, (Math.random()-.5)*14*S.shake/.4);
  X.translate(-Math.round(cam), 0);
  if (L.type === 'corr') drawCorridor(L); else drawRoom(L);
  for (const it of L.items) drawItem(it);
  if (L.banya) person(800, G, Object.assign({}, KOCH, { flip: P.x < 800, chain: !S.hasGolda, face:'happy', ph:S.time, armAng: -0.3 + Math.sin(S.time*3)*.25 }));
  const losing = scene === 'lose';
  const tVis = T.active && T.loc === P.loc && T.transit <= 0;
  if (tVis) person(T.x, G, Object.assign({}, TIMOFEY, { flip:T.dir < 0, m:T.moving && !losing, run:T.state === 'chase', ph:T.ph, armAng: losing ? lerp(-2.7, -0.6, seg(loseT, .3, .55)) : undefined }));
  if (!P.hidden){
    const scared = losing || (tVis && T.state === 'chase') || (scene === 'street');
    person(P.x, G, Object.assign({}, KOBILJON, { flip:P.dir < 0, m:P.moving && !losing, run:P.running, ph:P.ph, face: losing ? 'scream' : (scared ? 'scared' : 'normal'), chain:S.hasGolda, armsUp: losing && loseT > .6 }));
  } else {
    const ty = TYPES[P.hidden.t], ey = G - ty.h*.55, blink = Math.sin(S.time*2) > .95;
    if (!blink){ X.fillStyle = '#fff'; X.beginPath(); X.arc(P.hidden.x-6, ey, 3, 0, 7); X.arc(P.hidden.x+6, ey, 3, 0, 7); X.fill(); X.fillStyle = '#111'; X.beginPath(); X.arc(P.hidden.x-5, ey, 1.4, 0, 7); X.arc(P.hidden.x+7, ey, 1.4, 0, 7); X.fill(); }
  }
  if (L.banya) steam(L);
  X.restore();
  // свет
  X.fillStyle = 'rgba(5,5,25,.28)'; X.fillRect(0,0,W,H);
  vignette(P.hidden ? .92 : .7, P.x - cam, G - 90, P.hidden ? 60 : 170, P.hidden ? 420 : 640);
  const pr = scene === 'game' ? proximity() : 0;
  if (pr > .25){ const p = (Math.sin(S.time*7)+1)/2; vignette(.25 + .35*pr*p, W/2, H/2, 200, 620, '160,0,0'); }
  // реплики
  for (const b of S.bubbles){
    const a = Math.min(1, (b.dur - b.t)*3);
    if (b.who === 'P' && !P.hidden) bubble(P.x - cam, G - 140, b.text, 21);
    else if (b.who === 'P') subtitle('Ты: ' + b.text, a);
    else if (b.who === 'T' && tVis) bubble(T.x - cam, G - 175, b.text, 24);
    else if (b.who === 'T') subtitle('Тимофей (за дверью): ' + b.text, a);
    else if (b.who === 'K' && L.banya) bubble(800 - cam, G - 165, b.text, 22);
  }
  dust();
  if (S.fade > 0){ X.fillStyle = `rgba(0,0,0,${S.fade/.35})`; X.fillRect(0,0,W,H); }
  if (S.flash > 0){ X.fillStyle = `rgba(255,240,180,${S.flash})`; X.fillRect(0,0,W,H); }
}
function dust(){
  const t = performance.now()/1000; X.fillStyle = 'rgba(255,250,225,.25)';
  for (let i=0;i<34;i++){ const px = (i*131 + t*(5 + (i%5)*3)) % W, py = 70 + ((i*89 + Math.sin(t*.7 + i)*25 + 400) % 330); X.fillRect(px, py, 1.7, 1.7); }
}
let GRAIN = null;
try { if (document.createElement){ GRAIN = document.createElement('canvas'); GRAIN.width = GRAIN.height = 160; const gc = GRAIN.getContext('2d'); const id = gc.createImageData(160,160);
  for (let i=0;i<id.data.length;i+=4){ const v = Math.random()*255|0; id.data[i] = id.data[i+1] = id.data[i+2] = v; id.data[i+3] = 255; } gc.putImageData(id,0,0); } } catch(e){ GRAIN = null; }
function grain(a=.07){
  if (!GRAIN) return; X.save(); X.globalAlpha = a; X.globalCompositeOperation = 'overlay';
  const ox = -ri(160), oy = -ri(160); for (let gx=ox; gx<W; gx+=160) for (let gy=oy; gy<H; gy+=160) X.drawImage(GRAIN, gx, gy);
  X.restore();
}
function steam(L){
  for (let i=0;i<28;i++){
    const x = (i*97 + S.time*18*(1 + i%3)) % L.w, y = G - ((S.time*28 + i*53) % 420), r = 30 + (i%5)*12;
    X.fillStyle = `rgba(255,255,255,${.06 + (i%3)*.02})`; X.beginPath(); X.arc(x, y, r, 0, 7); X.fill();
  }
}
function lamps(w){
  const t = performance.now();
  for (let x=200, i=0; x<w; x+=380, i++){
    const fl = (((t/70) | 0) + i*13) % 140 < 2 || Math.random() < .004;
    X.fillStyle = '#34373a'; rr(x-54,40,108,10,3); X.fill();
    X.fillStyle = fl ? '#55554c' : '#fffbe4'; rr(x-47,49,94,6,3); X.fill();
    if (fl) continue;
    const g = X.createLinearGradient(0,55,0,G); g.addColorStop(0,'rgba(255,245,205,.17)'); g.addColorStop(1,'rgba(255,245,205,.02)');
    X.fillStyle = g; X.beginPath(); X.moveTo(x-47,55); X.lineTo(x+47,55); X.lineTo(x+200,G); X.lineTo(x-200,G); X.closePath(); X.fill();
    const pg = X.createRadialGradient(x,G+18,8,x,G+18,210); pg.addColorStop(0,'rgba(255,240,190,.18)'); pg.addColorStop(1,'rgba(255,240,190,0)');
    X.fillStyle = pg; X.beginPath(); X.ellipse(x,G+18,210,42,0,0,7); X.fill();
  }
}
function windowAt(x, y, w, h){
  const t = performance.now()/1000;
  const sg = X.createLinearGradient(0,y,0,y+h); sg.addColorStop(0,'#0e1630'); sg.addColorStop(1,'#26365e'); X.fillStyle = sg; X.fillRect(x,y,w,h);
  X.save(); X.beginPath(); X.rect(x,y,w,h); X.clip();
  X.fillStyle = 'rgba(255,250,220,.9)'; X.beginPath(); X.arc(x+w*.72, y+h*.22, 9, 0, 7); X.fill();
  X.fillStyle = 'rgba(255,250,220,.15)'; X.beginPath(); X.arc(x+w*.72, y+h*.22, 20, 0, 7); X.fill();
  X.fillStyle = 'rgba(10,14,26,.9)'; X.beginPath(); X.moveTo(x,y+h); for (let i=0;i<=6;i++) X.lineTo(x + i*w/6, y + h - 18 - ((i*37 + x)%22)); X.lineTo(x+w,y+h); X.fill();
  X.strokeStyle = 'rgba(170,190,255,.28)'; X.lineWidth = 1;
  for (let i=0;i<14;i++){ const rx = x + ((i*37 + t*30) % (w+20)) - 10, ry = y + ((i*53 + t*380) % (h+30)) - 30; X.beginPath(); X.moveTo(rx,ry); X.lineTo(rx-4,ry+14); X.stroke(); }
  X.restore();
  X.strokeStyle = '#d9d6c8'; X.lineWidth = 6; X.strokeRect(x,y,w,h); X.beginPath(); X.moveTo(x+w/2,y); X.lineTo(x+w/2,y+h); X.moveTo(x,y+h/2); X.lineTo(x+w,y+h/2); X.stroke();
  X.strokeStyle = 'rgba(0,0,0,.3)'; X.lineWidth = 2; X.strokeRect(x-3,y-3,w+6,h+6);
  X.fillStyle = '#cfcabb'; X.fillRect(x-9,y+h+2,w+18,8); X.fillStyle = 'rgba(0,0,0,.3)'; X.fillRect(x-9,y+h+10,w+18,3);
  const bg = X.createLinearGradient(0,y+h,0,G); bg.addColorStop(0,'rgba(140,165,255,.10)'); bg.addColorStop(1,'rgba(140,165,255,0)');
  X.fillStyle = bg; X.beginPath(); X.moveTo(x,y+h+12); X.lineTo(x+w,y+h+12); X.lineTo(x+w+70,G); X.lineTo(x+70,G); X.fill();
}
function doorAt(x, plate, steamy){
  X.fillStyle = '#2b2118'; X.fillRect(x-50,G-178,100,178);
  X.fillStyle = steamy ? '#9a6a3a' : '#8b5a33'; X.fillRect(x-44,G-172,88,172);
  X.strokeStyle = 'rgba(0,0,0,.25)'; X.lineWidth = 3; X.strokeRect(x-34,G-160,68,65); X.strokeRect(x-34,G-85,68,70);
  X.fillStyle = '#d8b44a'; X.beginPath(); X.arc(x+32,G-88,5,0,7); X.fill();
  X.font = 'bold 14px Arial'; const pw = Math.max(70, X.measureText(plate).width + 14);
  X.fillStyle = '#e9e4d2'; X.fillRect(x-pw/2,G-206,pw,22); txt(plate, x, G-190, 14, '#222');
  if (steamy) for (let i=0;i<4;i++){ X.fillStyle = 'rgba(255,255,255,.18)'; X.beginPath(); X.arc(x-30+i*20 + Math.sin(S.time*2+i)*5, G-8-((S.time*20+i*9)%30), 10, 0, 7); X.fill(); }
}
function drawCorridor(L){
  const w = L.w;
  X.fillStyle = L.id === 'f1' ? '#56665a' : '#5a5f70'; X.fillRect(0,0,w,G);
  X.fillStyle = L.id === 'f1' ? '#3c4b40' : '#40445a'; X.fillRect(0,G-120,w,120);
  X.fillStyle = 'rgba(0,0,0,.35)'; X.fillRect(0,G-123,w,5);
  X.fillStyle = '#2f3833'; X.fillRect(0,0,w,40); wallDetail(w);
  const doors = Object.values(LOCS).filter(R => R.type === 'room' && R.corr === L.id).map(R => R.dx);
  const busy = x => doors.some(d => Math.abs(d - x) < 140) || L.items.some(it => Math.abs(it.x - x) < 120) || Math.abs(x - STAIRS) < 220 || x < 300;
  for (let x=320;x<w-200;x+=170) if (!busy(x)) windowAt(x-50, 110, 100, 140);
  const posters = L.id === 'f1' ? [[700,'ЗОЖ'],[1430,'ШКОЛА №1'],[2080,'ДОСКА ПОЧЁТА']] : [[300,'ТИШИНА'],[950,'ЛУЧШИЙ КЛАСС'],[1900,'РАСПИСАНИЕ']];
  for (const [px,label] of posters){ if (doors.some(d => Math.abs(d-px) < 90)) continue; X.fillStyle = '#d8cfa8'; X.fillRect(px-45,150,90,60); txt(label, px, 185, 10, '#7a2a2a'); }
  floorDraw(0, w, cam);
  lamps(w);
  for (const R of Object.values(LOCS)) if (R.type === 'room' && R.corr === L.id) doorAt(R.dx, R.known ? 'Банька' : R.plate, R.known);
  const sx = STAIRS;
  if (L.id === 'f1'){
    for (let i=0;i<7;i++){ const x1 = sx - 60 + i*30, top = G - 22*(i+1); X.fillStyle = i%2 ? '#9a978c' : '#918e84'; X.fillRect(x1,top,w-x1,G-top); X.fillStyle = '#c4c0b3'; X.fillRect(x1,top,30,4); }
    X.strokeStyle = '#4a321c'; X.lineWidth = 7; X.beginPath(); X.moveTo(sx-70, G-90); X.lineTo(sx+150, G-90-154); X.stroke();
    txt('▲ 2 этаж', sx, G-230, 20, '#fff');
  } else {
    X.fillStyle = '#111'; X.fillRect(sx-70, G-4, 240, 8);
    X.strokeStyle = '#4a321c'; X.lineWidth = 7; X.beginPath(); X.moveTo(sx-80, G-90); X.lineTo(sx+170, G-90); X.stroke();
    X.lineWidth = 4; for (let x=sx-70;x<=sx+170;x+=40){ X.beginPath(); X.moveTo(x, G-90); X.lineTo(x, G); X.stroke(); }
    txt('▼ 1 этаж', sx+40, G-120, 20, '#fff');
  }
  if (L.id === 'f1'){
    const sh = S.doorShake > 0 ? (Math.random()-.5)*6 : 0;
    X.fillStyle = '#2b2118'; X.fillRect(EXIT_X-75, G-200, 150, 200);
    if (S.exitOpen){
      const g = X.createLinearGradient(0,G-194,0,G); g.addColorStop(0,'#bfe0ff'); g.addColorStop(1,'#e8d7b0'); X.fillStyle = g; X.fillRect(EXIT_X-69, G-194, 138, 194);
      if (S.outT > 0 && scene !== 'lose'){ X.save(); X.beginPath(); X.rect(EXIT_X-69, G-194, 138, 194); X.clip(); const k = S.outT; person(EXIT_X + 5, G - 40*(1-k), Object.assign({}, TIMOFEY, { s:lerp(.35, 1.15, k), flip:false, m:true, run:true, ph:performance.now()/60 })); X.restore(); }
      X.fillStyle = '#7a4e2c'; X.beginPath(); X.moveTo(EXIT_X+69, G-194); X.lineTo(EXIT_X+100, G-180); X.lineTo(EXIT_X+100, G-10); X.lineTo(EXIT_X+69, G); X.fill();
    } else {
      X.fillStyle = '#7a4e2c'; X.fillRect(EXIT_X-69+sh, G-194, 68, 194); X.fillRect(EXIT_X+1+sh, G-194, 68, 194);
      X.fillStyle = '#2a3450'; X.fillRect(EXIT_X-58+sh, G-180, 46, 60); X.fillRect(EXIT_X+12+sh, G-180, 46, 60);
      X.fillStyle = '#888'; X.fillRect(EXIT_X-20+sh, G-100, 40, 8);
      X.fillStyle = S.hasKey ? '#d8b44a' : '#555'; X.fillRect(EXIT_X-6+sh, G-110, 12, 28);
    }
    X.fillStyle = '#1f8a3a'; X.fillRect(EXIT_X-45, G-232, 90, 26); txt('ВЫХОД', EXIT_X, G-213, 18, '#fff');
  } else windowAt(80, 110, 120, 150);
}
function drawRoom(L){
  const pal = { class:['#6f7f6a','#4d5a4a'], canteen:['#8b8f7a','#6a6e5c'], gym:['#6a7286','#4b5266'], med:['#a9b3b0','#7e8886'], chem:['#5f7275','#435457'],
                lib:['#7a6450','#56463a'], dir:['#6b5060','#4d3a46'], store:['#4a4a44','#353530'], banya:['#9a6a3a','#7a5028'] }[L.theme];
  const w = L.w, th = L.theme;
  X.fillStyle = pal[0]; X.fillRect(0,0,w,G); X.fillStyle = pal[1]; X.fillRect(0,G-120,w,120);
  X.fillStyle = 'rgba(0,0,0,.3)'; X.fillRect(0,G-123,w,5); X.fillStyle = '#2f3833'; X.fillRect(0,0,w,40); wallDetail(w);
  if (th === 'banya'){
    X.fillStyle = 'rgba(0,0,0,.18)'; for (let y=50;y<G;y+=28) X.fillRect(0,y,w,3);
    X.fillStyle = '#3a2a1a'; X.fillRect(560, 90, 360, 50); txt('БАНЬКА КОЧ БРАТАНА', 740, 124, 24, '#ffcf6a');
    X.fillStyle = '#333'; X.fillRect(1180, G-150, 90, 150); X.fillStyle = '#777'; for (let i=0;i<6;i++){ X.beginPath(); X.arc(1195+i*12, G-158, 9, 0, 7); X.fill(); }
    X.fillStyle = `rgba(255,${120+ri(60)},20,${.6 + Math.random()*.4})`; X.fillRect(1200, G-80, 50, 40);
    const g = X.createRadialGradient(1225,G-60,10,1225,G-60,400); g.addColorStop(0,'rgba(255,140,40,.35)'); g.addColorStop(1,'rgba(255,140,40,0)'); X.fillStyle = g; X.fillRect(800,0,500,G);
    X.fillStyle = '#6b4422'; X.fillRect(250, G-70, 70, 70); X.fillStyle = '#4a2e16'; X.fillRect(250, G-55, 70, 5); X.fillRect(250, G-25, 70, 5);
  } else if (th === 'class'){
    X.fillStyle = '#5a3a22'; X.fillRect(520,115,500,190); X.fillStyle = '#1f3b2c'; X.fillRect(530,125,480,170);
    txt(L.board, 770, 200, 26, '#e8e8d8', 'center', false, 'Comic Sans MS, Arial'); txt(L.plate, 770, 240, 18, '#cfd8c8', 'center', false, 'Comic Sans MS, Arial');
    windowAt(1080, 100, 110, 140); windowAt(260, 100, 110, 140);
  } else if (th === 'canteen'){
    X.fillStyle = 'rgba(255,255,255,.08)'; for (let x=0;x<w;x+=30) for (let y=G-120;y<G;y+=30) X.fillRect(x+1,y+1,28,28);
    X.fillStyle = '#222'; X.fillRect(820,110,260,130); txt('МЕНЮ', 950, 145, 22, '#ffdd88'); txt('котлета · пюре', 950, 180, 18, '#fff', 'center', false); txt('компот', 950, 210, 18, '#fff', 'center', false);
    windowAt(300, 100, 120, 150);
  } else if (th === 'gym'){
    X.fillStyle = '#eee'; X.fillRect(640,110,90,60); X.strokeStyle = '#d33'; X.lineWidth = 4; X.strokeRect(665,140,40,25); X.beginPath(); X.ellipse(685,175,24,6,0,0,7); X.stroke();
    X.strokeStyle = '#7a5530'; X.lineWidth = 6; for (let i=0;i<5;i++){ X.beginPath(); X.moveTo(1180+i*20, 120); X.lineTo(1180+i*20, G); X.stroke(); }
    for (let y=140;y<G;y+=30){ X.beginPath(); X.moveTo(1180,y); X.lineTo(1260,y); X.stroke(); }
    X.strokeStyle = '#c9b48a'; X.lineWidth = 3; X.beginPath(); X.moveTo(300,40); X.lineTo(300,300); X.stroke();
  } else if (th === 'med'){
    X.fillStyle = 'rgba(255,255,255,.1)'; for (let x=0;x<w;x+=30) for (let y=G-120;y<G;y+=30) X.fillRect(x+1,y+1,28,28);
    X.fillStyle = '#fff'; X.fillRect(520,120,100,100); X.fillStyle = '#d22'; X.fillRect(555,130,30,80); X.fillRect(530,155,80,30);
    windowAt(1100, 100, 110, 140);
  } else if (th === 'chem'){
    for (let r=0;r<6;r++) for (let c=0;c<14;c++){ X.fillStyle = ['#e57','#7ce','#ec5','#8d7'][(r+c)%4]; X.fillRect(520+c*26, 110+r*20, 24, 18); }
    txt('ТАБЛИЦА МЕНДЕЛЕЕВА', 702, 248, 14, '#fff');
  } else if (th === 'lib'){
    for (let x=200;x<w-60;x+=6){ X.fillStyle = ['#7a2a2a','#2a4a7a','#2a6a3a','#8a7a2a','#5a2a6a'][(x*7)%5]; X.fillRect(x, 90 + (x%3)*3, 5, 40 - (x%3)*3); }
    X.fillStyle = '#4a321c'; X.fillRect(200,130,w-260,6); X.fillStyle = '#fff'; X.fillRect(600,170,140,40); txt('ТИШИНА!', 670, 198, 20, '#a22');
  } else if (th === 'dir'){
    X.fillStyle = '#c9a23a'; X.fillRect(560,110,120,140); X.fillStyle = '#56463a'; X.fillRect(570,120,100,120); X.fillStyle = '#e8b88f'; X.beginPath(); X.arc(620,165,22,0,7); X.fill(); X.fillStyle = '#333'; X.fillRect(595,190,50,50);
    X.fillStyle = '#e9e4d2'; X.fillRect(820,150,160,40); txt('ДИРЕКТОР', 900, 177, 20, '#222');
    windowAt(1080, 100, 110, 140);
  } else if (th === 'store'){
    X.strokeStyle = '#555'; X.lineWidth = 10; X.beginPath(); X.moveTo(0,70); X.lineTo(w,70); X.moveTo(300,70); X.lineTo(300,G-120); X.stroke();
    X.strokeStyle = '#222'; X.lineWidth = 2; X.beginPath(); X.moveTo(700,40); X.lineTo(700,80); X.stroke(); X.fillStyle = '#ffeaa0'; X.beginPath(); X.arc(700, 90, 10, 0, 7); X.fill();
  }
  if (th === 'gym'){ X.fillStyle = '#a07a45'; X.fillRect(0,G,w,H-G); X.fillStyle = 'rgba(0,0,0,.15)'; for (let x=0;x<w;x+=60) X.fillRect(x,G,2,H-G); }
  else floorDraw(0, w, cam);
  if (th === 'dir'){ X.fillStyle = '#7a1f2a'; X.fillRect(250,G+4,900,26); }
  if (th !== 'banya') lamps(w);
  X.fillStyle = '#2b2118'; X.fillRect(RDOOR-50,G-178,100,178); X.fillStyle = '#8b5a33'; X.fillRect(RDOOR-44,G-172,88,172);
  X.fillStyle = '#d8b44a'; X.beginPath(); X.arc(RDOOR-32,G-88,5,0,7); X.fill();
  X.fillStyle = '#1f8a3a'; X.fillRect(RDOOR-48, G-205, 96, 22); txt('КОРИДОР', RDOOR, G-189, 14, '#fff');
}
function drawItem(it){
  const x = it.x, ty = TYPES[it.t], w = ty.w, h = ty.h, L = x - w/2;
  switch (it.t){
    case 'desk':
      X.fillStyle = '#8a6a45'; X.fillRect(L,G-62,w,10); X.fillStyle = '#5b4430'; X.fillRect(L+5,G-52,6,52); X.fillRect(L+w-11,G-52,6,52); X.fillStyle = '#6d5238'; X.fillRect(L+5,G-52,w-10,18);
      X.fillStyle = '#4a5a7a'; X.fillRect(x+40,G-42,32,6); X.fillRect(x+68,G-78,5,78); X.fillRect(x+42,G-42,5,42); break;
    case 'tdesk':
      X.fillStyle = '#6b4a2a'; X.fillRect(L,G-78,w,12); X.fillStyle = '#5a3d22'; X.fillRect(L+6,G-66,50,66); X.fillRect(L+w-12,G-66,8,66);
      X.fillStyle = '#d8b44a'; X.fillRect(L+26,G-50,10,4); X.fillRect(L+26,G-25,10,4); X.fillStyle = '#ddd'; X.fillRect(x+10,G-88,30,10); break;
    case 'cabinet': case 'flasks': case 'medcab': case 'fridge':
      X.fillStyle = it.t === 'fridge' ? '#d8dcdc' : it.t === 'medcab' ? '#eee' : '#6b4a2a'; X.fillRect(L,G-h,w,h);
      X.strokeStyle = 'rgba(0,0,0,.35)'; X.lineWidth = 2; X.beginPath(); X.moveTo(x,G-h+6); X.lineTo(x,G-4); X.stroke(); X.strokeRect(L+4,G-h+4,w-8,h-8);
      if (it.t === 'flasks') for (let i=0;i<3;i++){ X.fillStyle = ['#5c5','#c5c','#5cc'][i]; X.fillRect(L+15+i*28, G-h+30, 12, 24); X.fillRect(L+15+i*28, G-h+90, 12, 24); }
      if (it.t === 'medcab'){ X.fillStyle = '#d22'; X.fillRect(x-6,G-h+20,12,30); X.fillRect(x-15,G-h+29,30,12); }
      X.fillStyle = '#d8b44a'; X.fillRect(x-8,G-h/2,4,12); X.fillRect(x+4,G-h/2,4,12); break;
    case 'shelf': case 'shelfH':
      X.fillStyle = '#5a3d22'; X.fillRect(L,G-h,w,h);
      for (let s=0;s<4;s++){ const sy = G-h+10+s*48; X.fillStyle = '#3e2a16'; X.fillRect(L+5,sy,w-10,40); for (let b=0;b<9;b++){ X.fillStyle = ['#a33','#36a','#3a5','#aa3','#839'][(b+s+it.x)%5]; X.fillRect(L+8+b*12, sy+8+(b%2)*4, 10, 32-(b%2)*4); } } break;
    case 'ctable': case 'under':
      X.fillStyle = it.t === 'under' ? '#c9c2b0' : '#9a8a70'; X.fillRect(L,G-h,w,10);
      if (it.t === 'under'){ X.fillStyle = '#e8e0cc'; X.beginPath(); X.moveTo(L-6,G-h); X.lineTo(L+w+6,G-h); X.lineTo(L+w+12,G); X.lineTo(L-12,G); X.fill(); X.fillStyle = '#d33'; X.fillRect(L-8,G-h+20,w+16,4); }
      else { X.fillStyle = '#6a5a40'; X.fillRect(L+10,G-h+10,6,h-10); X.fillRect(L+w-16,G-h+10,6,h-10); }
      X.fillStyle = '#fff'; X.beginPath(); X.ellipse(x-30,G-h-3,14,4,0,0,7); X.ellipse(x+30,G-h-3,14,4,0,0,7); X.fill(); break;
    case 'counter':
      X.fillStyle = '#b8bcbc'; X.fillRect(L,G-h,w,h); X.fillStyle = '#8a8e8e'; X.fillRect(L,G-h,w,10);
      for (let i=0;i<3;i++){ X.fillStyle = '#ccc'; X.fillRect(L+20+i*70, G-h-20, 44, 20); X.fillStyle = '#e8c070'; X.fillRect(L+24+i*70, G-h-16, 36, 6); } break;
    case 'bench':
      X.fillStyle = '#b08850'; X.fillRect(L,G-h,w,10); X.fillStyle = '#7a5a30'; X.fillRect(L+10,G-h+10,8,h-10); X.fillRect(L+w-18,G-h+10,8,h-10);
      X.fillStyle = '#c33'; X.fillRect(L+40,G-h-14,40,14); break;
    case 'balls':
      X.strokeStyle = '#666'; X.lineWidth = 3; X.strokeRect(L,G-h,w,h); for (let i=0;i<5;i++){ X.fillStyle = ['#e07020','#fff','#2a6ac0'][i%3]; X.beginPath(); X.arc(L+18+(i%3)*27, G-h+18+Math.floor(i/3)*30, 14, 0, 7); X.fill(); } break;
    case 'mats':
      X.fillStyle = '#2a4a8a'; X.fillRect(L,G-h,w,h); X.fillStyle = '#3a5aa0'; X.fillRect(L+8,G-h+8,w-16,h-16); X.strokeStyle = '#1a2a5a'; X.lineWidth = 2; X.beginPath(); X.moveTo(L,G-h/2); X.lineTo(L+w,G-h/2); X.stroke(); break;
    case 'couch':
      X.fillStyle = '#5a8a8a'; X.fillRect(L,G-h,w,30); X.fillStyle = '#eee'; X.fillRect(L+10,G-h-8,40,10); X.fillStyle = '#666'; X.fillRect(L+8,G-h+30,6,30); X.fillRect(L+w-14,G-h+30,6,30); break;
    case 'screen':
      for (let i=0;i<3;i++){ X.fillStyle = i%2 ? '#e8eef0' : '#d6e0e4'; X.fillRect(L+i*40,G-h,38,h-10); } X.fillStyle = '#888'; X.fillRect(L,G-12,w,4); break;
    case 'lab':
      X.fillStyle = '#2a2a2a'; X.fillRect(L,G-h,w,12); X.fillStyle = '#e8e8e8'; X.fillRect(L+6,G-h+12,w-12,h-12);
      X.fillStyle = '#7ce'; X.fillRect(x-30,G-h-24,12,24); X.fillStyle = '#e57'; X.beginPath(); X.moveTo(x+10,G-h); X.lineTo(x+30,G-h); X.lineTo(x+22,G-h-26); X.lineTo(x+18,G-h-26); X.fill(); break;
    case 'safe':
      X.fillStyle = '#3a3e44'; X.fillRect(L,G-h,w,h); X.fillStyle = '#555a62'; X.fillRect(L+6,G-h+6,w-12,h-12); X.fillStyle = '#c9a23a'; X.beginPath(); X.arc(x,G-h/2,10,0,7); X.fill(); break;
    case 'boxes':
      X.fillStyle = '#a47a48'; X.fillRect(L,G-50,70,50); X.fillRect(L+50,G-h,60,h-50+30); X.fillStyle = '#8a6438'; X.fillRect(L,G-28,70,4); X.fillRect(L+50,G-h+15,60,4); break;
    case 'bigbox':
      X.fillStyle = '#a47a48'; X.fillRect(L,G-h,w,h); X.fillStyle = '#8a6438'; X.fillRect(L,G-h+20,w,6); txt('НЕ КАНТОВАТЬ', x, G-h/2+10, 12, '#5a3a1a'); break;
    case 'mops':
      X.fillStyle = '#3a6ab0'; X.fillRect(L,G-40,40,40); X.strokeStyle = '#a88a5a'; X.lineWidth = 4; X.beginPath(); X.moveTo(L+50,G); X.lineTo(L+60,G-h); X.moveTo(L+62,G); X.lineTo(L+68,G-h+10); X.stroke(); break;
    case 'locker':
      for (let i=0;i<3;i++){ X.fillStyle = ['#4a6a8a','#557595','#4a6a8a'][i]; X.fillRect(L+i*40,G-h,38,h); X.fillStyle = 'rgba(0,0,0,.3)'; for (let v=0;v<4;v++) X.fillRect(L+i*40+10,G-h+14+v*6,18,2); X.fillStyle = '#ccc'; X.fillRect(L+i*40+28,G-h/2,4,14); } break;
    case 'tazik':
      X.fillStyle = '#c0c8d0'; X.beginPath(); X.moveTo(L,G-h); X.lineTo(L+w,G-h); X.lineTo(L+w-12,G); X.lineTo(L+12,G); X.fill(); X.fillStyle = '#9ad'; X.fillRect(L+4,G-h,w-8,6); break;
    case 'palm':
      X.fillStyle = '#8a4a2a'; X.beginPath(); X.moveTo(x-30,G-50); X.lineTo(x+30,G-50); X.lineTo(x+22,G); X.lineTo(x-22,G); X.fill();
      X.strokeStyle = '#5a3a1a'; X.lineWidth = 6; X.beginPath(); X.moveTo(x,G-50); X.lineTo(x+4,G-115); X.stroke();
      X.fillStyle = '#2f7a35'; for (let i=0;i<7;i++){ const a = -Math.PI + i*Math.PI/6; X.beginPath(); X.ellipse(x+4+Math.cos(a)*38, G-118+Math.sin(a)*22, 34, 10, a, 0, 7); X.fill(); }
      break;
    case 'polok':
      X.fillStyle = '#c08850'; X.fillRect(L,G-h,w,16); X.fillRect(L,G-h/2,w,14); X.fillStyle = '#8a5a30'; X.fillRect(L+10,G-h+16,10,h-16); X.fillRect(L+w-20,G-h+16,10,h-16); break;
  }
  if (it.searched && ty.search){ X.globalAlpha = .75; txt('✓ пусто', x, G - h - 10, 13, '#ccc', 'center', false); X.globalAlpha = 1; }
}

// =====================================================
//  HUD
// =====================================================
function drawHUD(){
  const L = curLoc();
  X.fillStyle = 'rgba(0,0,0,.55)'; rr(10,10,385,64,10); X.fill();
  txt(L.type === 'corr' ? L.name + ' — коридор' : L.name + (L.corr === 'f1' ? ' (1 эт.)' : ' (2 эт.)'), 22, 36, 19, '#fff', 'left');
  txt('Цель: ' + (S.hasKey ? 'беги к ВЫХОДУ на 1 этаже!' : 'найди ключ или Коч братана'), 22, 62, 15, S.hasKey ? '#ffdd33' : '#ccc', 'left', false);
  const ix = 405;
  X.fillStyle = 'rgba(0,0,0,.55)'; rr(ix,10,150,64,10); X.fill();
  if (S.hasGolda){ X.strokeStyle = '#f2c230'; X.lineWidth = 4; X.beginPath(); X.arc(ix+36,30,14,0.2,Math.PI-0.2); X.stroke(); X.fillStyle = '#ffd94a'; X.beginPath(); X.arc(ix+36,46,5,0,7); X.fill(); txt('голда', ix+36, 67, 12, '#f2c230'); }
  if (S.hasKey){ X.fillStyle = '#ffd94a'; X.beginPath(); X.arc(ix+96,34,9,0,7); X.fill(); X.fillStyle = '#000'; X.beginPath(); X.arc(ix+96,34,4,0,7); X.fill(); X.fillStyle = '#ffd94a'; X.fillRect(ix+103,31,26,6); X.fillRect(ix+121,37,4,8); X.fillRect(ix+114,37,4,6); txt('ключ', ix+108, 67, 12, '#ffd94a'); }
  let st, sc = '#aaa';
  if (!T.active) st = 'Тимофея нет... пока';
  else if (T.state === 'chase'){ st = Math.sin(S.time*10) > -0.3 ? 'ОН ТЕБЯ ВИДИТ!' : ''; sc = '#ff3030'; }
  else if (T.state === 'bang'){ st = 'Тимофей ломится в баньку!'; sc = '#ff8030'; }
  else { st = 'Тимофей в школе...'; sc = '#ff6060'; }
  X.fillStyle = 'rgba(0,0,0,.55)'; rr(565,10,320,64,10); X.fill();
  txt(st, 725, 38, 18, sc); txt(`Обыскано: ${S.searched}/${S.total}    ⏱ ${fmtTime(S.time)}`, 725, 62, 14, '#bbb', 'center', false);
  X.fillStyle = 'rgba(0,0,0,.55)'; X.beginPath(); X.arc(BTN.pause.x, BTN.pause.y, BTN.pause.r, 0, 7); X.fill(); X.fillStyle = '#fff'; X.fillRect(BTN.pause.x-8,BTN.pause.y-10,5,20); X.fillRect(BTN.pause.x+3,BTN.pause.y-10,5,20);
  drawToast();
  if (P.searching){ const k = P.searching.t/.9, cx = P.x - cam + 55, cy = G - 95;
    X.strokeStyle = 'rgba(0,0,0,.6)'; X.lineWidth = 10; X.beginPath(); X.arc(cx,cy,22,0,7); X.stroke();
    X.strokeStyle = '#ffdd33'; X.lineWidth = 6; X.beginPath(); X.arc(cx,cy,22,-Math.PI/2,-Math.PI/2+Math.PI*2*k); X.stroke(); txt('ищу...', cx, cy + 45, 16, '#fff'); }
  drawControls(P.searching ? null : nearest());
}
function drawToast(){
  if (!S || !S.toast) return; const a = Math.min(1, S.toast.t*4, (S.toast.dur - S.toast.t)*3);
  X.globalAlpha = cl(a,0,1); const lines = wrap(S.toast.text, 760, 26);
  X.fillStyle = 'rgba(0,0,0,.75)'; rr(W/2-400, 92, 800, 20 + lines.length*34, 12); X.fill();
  lines.forEach((l,i) => txt(l, W/2, 124 + i*34, 26, S.toast.color)); X.globalAlpha = 1;
}
function drawControls(near){
  const circle = (b, on, col='255,255,255') => { X.fillStyle = `rgba(${col},${on ? .35 : .16})`; X.beginPath(); X.arc(b.x,b.y,b.r,0,7); X.fill(); X.strokeStyle = `rgba(${col},.55)`; X.lineWidth = 3; X.stroke(); };
  circle(BTN.left, inLeft()); circle(BTN.right, inRight());
  X.fillStyle = '#fff'; for (const [b,d] of [[BTN.left,-1],[BTN.right,1]]){ X.beginPath(); X.moveTo(b.x+18*d,b.y); X.lineTo(b.x-12*d,b.y-18); X.lineTo(b.x-12*d,b.y+18); X.fill(); }
  const stam = scene === 'street' ? ST.stam : P.stam, tired = scene === 'street' ? ST.tired : P.tired;
  circle(BTN.run, inRun(), tired ? '255,80,80' : '255,255,255'); txt('БЕГ', BTN.run.x, BTN.run.y+7, 18, '#fff');
  X.strokeStyle = tired ? '#f44' : '#5d5'; X.lineWidth = 6; X.beginPath(); X.arc(BTN.run.x,BTN.run.y,BTN.run.r+7,-Math.PI/2,-Math.PI/2+Math.PI*2*stam/100); X.stroke();
  if (scene !== 'game') return;
  circle(BTN.act, !!near, near && near.hot ? '255,210,60' : '255,255,255');
  X.fillStyle = near ? '#fff' : 'rgba(255,255,255,.4)'; X.beginPath(); X.arc(BTN.act.x, BTN.act.y, 12, 0, 7); X.fill();
  if (near){ const lines = wrap(near.label, 220, 17); X.fillStyle = 'rgba(0,0,0,.7)'; rr(BTN.act.x-150, BTN.act.y-BTN.act.r-20-lines.length*22, 236, lines.length*22+12, 8); X.fill();
    lines.forEach((l,i) => txt(l, BTN.act.x-32, BTN.act.y-BTN.act.r-14-(lines.length-1-i)*22, 17, near.hot ? '#ffdd33' : '#fff')); }
}
function drawDialog(){
  const d = S.dialog; X.fillStyle = 'rgba(0,0,0,.5)'; X.fillRect(0,0,W,H);
  X.fillStyle = 'rgba(25,18,10,.95)'; X.strokeStyle = '#ffcf6a'; X.lineWidth = 3; rr(60, 250, 840, 270, 16); X.fill(); X.stroke();
  txt(d.name, 90, 290, 24, '#ffcf6a', 'left');
  wrap(d.text, 780, 22).forEach((l,i) => txt(l, 90, 330 + i*30, 22, '#fff', 'left'));
  d.opts.forEach((o,i) => uiBtn(90 + i*400, 430, 370, 66, o.label, o.cb, i === 0 ? '#ffcf6a' : '#888', 24));
}
function drawPause(){
  X.fillStyle = 'rgba(0,0,0,.75)'; X.fillRect(0,0,W,H); otxt('ПАУЗА', W/2, 150, 60, '#fff');
  uiBtn(W/2-170, 190, 340, 60, 'Продолжить', () => { paused = false; });
  uiBtn(W/2-170, 265, 340, 60, 'Начать заново', () => { paused = false; startStreet(); });
  uiBtn(W/2-170, 340, 340, 60, voiceOn ? 'Голоса: ВКЛ' : 'Голоса: ВЫКЛ', () => { voiceOn = !voiceOn; }, '#888');
  uiBtn(W/2-170, 415, 340, 60, 'В меню', () => { paused = false; toMenu(); }, '#888');
}

// =====================================================
//  ПРОИГРЫШ / ПОБЕДА / МЕНЮ
// =====================================================
let loseT = 0, loseSrc = 'game', loseReason = '', winT = 0, showHelp = false;
function lose(reason){ loseFrom('game', reason); }
function loseFrom(src, reason){
  if (scene === 'lose') return; loseSrc = src; loseReason = reason; scene = 'lose'; loseT = 0; S.dialog = null; paused = false;
  if (src === 'game'){ P.hidden = null; P.searching = null; T.loc = P.loc; T.transit = 0; if (Math.abs(T.x - P.x) > 200) T.x = P.x - 120; T.dir = Math.sign(P.x - T.x) || 1; }
  if (src === 'lobbyfail'){ S.exitOpen = true; S.outT = 1; T.active = true; T.loc = 'f1'; T.x = EXIT_X + 20; T.dir = 1; T.transit = 0; }
  S.bubbles = []; stopDrone();
}
function updateLose(dt){
  const prev = loseT; loseT += dt;
  if (loseSrc !== 'street') T.x = lerp(T.x, P.x - T.dir*40, Math.min(1, dt*6));
  else ST.tx = lerp(ST.tx, ST.px - 40*(Math.sign(ST.px - ST.tx) || 1), Math.min(1, dt*6));
  if (prev < .6 && loseT >= .6){ say('Галдааааа!', 2, .55); SFX.scream(); }
}
function drawLose(){
  if (loseSrc === 'street') drawStreet(); else drawWorld();
  if (loseT >= .6 && loseT < 3.4) galdaText(loseT - .6);
  if (loseT >= 2.8){
    X.fillStyle = `rgba(0,0,0,${.88*seg(loseT,2.8,3.4)})`; X.fillRect(0,0,W,H);
    if (loseT >= 3.2){
      otxt('ТЫ ПРОИГРАЛ', W/2, 170, 72, '#d61f1f', '#200', 8); txt(loseReason, W/2, 225, 24, '#ddd');
      if (S.time > 0) txt(`Продержался: ${fmtTime(S.time)}    Обыскано: ${S.searched}/${S.total}`, W/2, 262, 18, '#999', 'center', false);
      uiBtn(W/2-180, 300, 360, 66, '↻  Ещё раз', () => startStreet());
      uiBtn(W/2-180, 385, 360, 66, 'В меню', () => toMenu(), '#888');
    }
  }
}
function win(){ scene = 'win'; winT = 0; stopDrone(); SFX.win(); S.bubbles = []; }
function drawWin(){
  const k = seg(winT, 0, 3);
  const sky = X.createLinearGradient(0,0,0,G); sky.addColorStop(0,'#ffb46a'); sky.addColorStop(1,'#ffe6b0'); X.fillStyle = sky; X.fillRect(0,0,W,G);
  X.fillStyle = '#fff3c0'; X.beginPath(); X.arc(780, 300, 70, 0, 7); X.fill();
  X.fillStyle = '#9b4a3a'; X.fillRect(-20, 70, 360, G-70); X.fillStyle = '#5a3a22'; X.fillRect(170, G-190, 130, 190); X.fillStyle = '#e9e4d2'; X.fillRect(60, 80, 220, 34); txt('ШКОЛА  №1', 170, 106, 24, '#7a1f1f');
  X.fillStyle = '#111'; X.fillRect(178, G-183, 114, 183);
  X.fillStyle = '#8d8d8d'; X.fillRect(0,G,W,H-G);
  person(lerp(235, 760, k), G, Object.assign({}, KOBILJON, { m:k < 1, run:true, ph:winT*14, face:'happy', chain:S.hasGolda, armsUp:k >= 1 }));
  if (winT > 1.2){
    X.fillStyle = `rgba(0,0,0,${.6*seg(winT,1.2,2)})`; X.fillRect(0,0,W,H);
    otxt('ТЫ СБЕЖАЛ!', W/2, 150, 80, '#ffdd33', '#000', 8);
    txt(!S.hasGolda ? 'Коч братан выручил. Голда ушла за свободу.' : 'Ты сам нашёл ключ — и голда при тебе!', W/2, 205, 22, '#fff');
    txt(`Время: ${fmtTime(S.time)}    Обыскано: ${S.searched}/${S.total}    ${S.fast ? 'Быстрый режим' : 'Обычный режим'}`, W/2, 240, 18, '#ddd', 'center', false);
    if (winT > 2){ uiBtn(W/2-180, 290, 360, 66, '↻  Сыграть ещё', () => startStreet()); uiBtn(W/2-180, 375, 360, 66, 'В меню', () => toMenu(), '#888'); }
  }
}
function toMenu(){ scene = 'menu'; stopDrone(); try { speechSynthesis.cancel(); } catch(e){} }
function startIntro(fast){ menuFast = fast; IN = { t:0, fired:{}, steps:{} }; newRun(fast); scene = 'intro'; }
function drawMenu(now){
  introBackground(false);
  person(760, G, Object.assign({}, TIMOFEY, { flip:true, ph:now/300 }));
  X.fillStyle = 'rgba(0,0,0,.72)'; X.fillRect(0,0,W,H);
  drawTitle(120);
  if (showHelp){
    X.fillStyle = 'rgba(20,20,24,.96)'; X.strokeStyle = '#d61f1f'; X.lineWidth = 3; rr(90,150,780,310,14); X.fill(); X.stroke();
    const lines = ['◀ ▶ — идти,  БЕГ — бежать (тратит силы)', 'Большая кнопка — войти, обыскать, спрятаться', 'Ищи ключ по классам, подсобкам и шкафчикам', 'Или найди баньку Коч братана — отдай голду за ключ', 'Тимофей вернётся через 5–10 минут. Увидит — беги и прячься!', 'В баньку Тимофей не зайдёт. С ключом — к ВЫХОДУ на 1 этаже', 'Клавиатура: A/D — идти, Shift — бег, E/Пробел — действие'];
    lines.forEach((l,i) => txt(l, W/2, 192 + i*36, 19, '#eee', 'center', false));
    uiBtn(W/2-100, 472, 200, 54, 'Понятно', () => { showHelp = false; }, '#888', 22);
    return;
  }
  uiBtn(W/2-230, 170, 460, 72, '▶  ИГРАТЬ', () => startIntro(false), '#d61f1f', 32);
  txt('Тимофей вернётся через 5–10 минут', W/2, 264, 16, '#aaa', 'center', false);
  uiBtn(W/2-230, 282, 460, 60, 'Быстрый режим (1–2 мин)', () => startIntro(true), '#d68a1f', 24);
  uiBtn(W/2-230, 362, 222, 56, 'Как играть', () => { showHelp = true; }, '#888', 21);
  uiBtn(W/2+8, 362, 222, 56, voiceOn ? 'Голоса: ВКЛ' : 'Голоса: ВЫКЛ', () => { voiceOn = !voiceOn; }, '#888', 21);
  txt('версия 0.3  ·  включи звук  ·  держи телефон горизонтально', W/2, 500, 15, '#777', 'center', false);
}

// =====================================================
//  ГЛАВНЫЙ ЦИКЛ
// =====================================================
let last = performance.now();
function tickCommon(dt){
  if (!S) return;
  if (S.toast){ S.toast.t += dt; if (S.toast.t >= S.toast.dur) S.toast = null; }
  for (const b of S.bubbles) b.t += dt; S.bubbles = S.bubbles.filter(b => b.t < b.dur);
  S.fade = Math.max(0, S.fade - dt); S.shake = Math.max(0, S.shake - dt); S.flash = Math.max(0, S.flash - dt);
}
function step(dt){
  if (scene === 'intro') updateIntro(dt);
  else if (scene === 'street'){ updateStreet(dt); tickCommon(dt); }
  else if (scene === 'game'){ if (!paused){ updateGame(dt); tickCommon(dt); } }
  else if (scene === 'lose'){ updateLose(dt); tickCommon(dt); }
  else if (scene === 'win') winT += dt;
  pressAction = false; tapped = false;
}
function draw(now){
  uiButtons = [];
  X.setTransform(RS,0,0,RS,0,0); X.globalAlpha = 1; X.globalCompositeOperation = 'source-over'; X.clearRect(0,0,W,H);
  if (scene === 'menu') drawMenu(now);
  else if (scene === 'intro') drawIntro();
  else if (scene === 'street'){
    drawStreet();
    if (ST.phase === 'run') drawControls(null);
    if (ST.phase === 'lobby'){ X.fillStyle = `rgba(0,0,0,${.3*seg(ST.pt,0,.3)})`; X.fillRect(0,0,W,H); qteBtn('ЗАКРОЙ ДВЕРЬ!', 1 - ST.pt/2.6); }
    if (ST.phase === 'knock') txt('Тимофей ломится в дверь...', W/2, H - 30, 20, '#ff8080');
    drawToast();
  }
  else if (scene === 'game'){ drawWorld(); drawHUD(); if (S.dialog) drawDialog(); if (paused) drawPause(); }
  else if (scene === 'lose') drawLose();
  else if (scene === 'win') drawWin();
  grain(scene === 'menu' ? .1 : .07);
  if (portrait){ X.fillStyle = 'rgba(0,0,0,.65)'; X.fillRect(0,0,W,40); txt('Поверни телефон горизонтально ↻', W/2, 28, 20, '#ffdd33'); }
}
function loop(now){
  const dt = Math.min(.05, Math.max(0, (now - last)/1000)); last = now;
  try { step(dt); draw(now); } catch(e){ console.error(e); }
  requestAnimationFrame(loop);
}
document.addEventListener('visibilitychange', () => { if (document.hidden && scene === 'game') paused = true; });
requestAnimationFrame(loop);
