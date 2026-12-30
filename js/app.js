/* =========================================================
   화면과 동작 (설계서 5장의 9개 화면)
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const S = { profile: null, routine: null, next: {}, strength: [], cardio: [], weights: [], workout: null, rest: null, charts: {}, editMode: false, form: {} };

// ---------- 작은 도우미 ----------
const pad2 = n => String(n).padStart(2, '0');
const ymd = (d = new Date()) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const mmss = sec => { sec = Math.max(0, Math.round(sec)); return `${Math.floor(sec / 60)}:${pad2(sec % 60)}`; };
const num = v => (v === '' || v == null || isNaN(+v)) ? null : +v;
const fmt = n => (Math.round(n * 10) / 10).toString();
// 출처·근거 같은 긴 설명은 접어 두기 (단계 11: 글 줄이기)
const srcNote = (html, label = '출처·근거') => `<details class="src"><summary>${label}</summary><p>${html}</p></details>`;
const kc = n => Math.round(n).toLocaleString();
const korDate = s => { const d = new Date(s); return `${d.getMonth() + 1}월 ${d.getDate()}일 (${'일월화수목금토'[d.getDay()]})`; };
function mondayStart() { const d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); }
const rules = () => Logic.rules(S.profile);
const goal = () => Logic.goalCheck(S.profile, rules());

function wLabel(ex, w) {
  if (!Logic.isWeighted(ex)) return '맨손';
  if (ex.assist) return `보조 ${fmt(w)}kg`;
  if (w === 0) return '맨손';
  return `${fmt(w)}kg`;
}
function setLabel(ex, s, unit) { return `${Logic.isWeighted(ex) ? wLabel(ex, s.w) + (s.bar ? ` (원판 ${fmt(Math.max(0, s.w - s.bar))})` : '') + ' × ' : ''}${s.r}${unit}`; }
// 바벨 봉 무게: 일반 바벨·스미스 머신·EZ바 중 고르면 봉 무게를 더함. 입력은 끼운 원판만.
//  저장은 예전처럼 '전체 무게'(봉 포함, w)에 봉 무게(bar)를 함께 적음 → 예전 기록·다음 목표의 뜻은 그대로
const BAR_TYPES = {
  olympic: { name: '일반 바벨', kg: 20, note: '보통 올림픽 봉 20kg' },
  smith: { name: '스미스 머신', kg: 10, note: '기계마다 약 6~20kg · 기계에 적힌 값으로 맞춰 주세요' },
  ez: { name: 'EZ바', kg: 10, note: '굽은 짧은 봉 · 봉마다 달라요' },
  none: { name: '전체 무게로', kg: 0, note: '봉을 포함한 전체 무게를 넣어요' },
};
const usesBar = ex => !!ex && Logic.isWeighted(ex) && (ex.equip === 'barbell' || /^smith/.test(ex.id));
// 무게로 칼로리를 계산하는 운동: 바벨·머신·케이블 근력 (덤벨은 한 손 무게로 적어 빼고, 맨손·복부도 뺌)
const byLoad = ex => !!ex && Logic.isWeighted(ex) && ['barbell', 'machine', 'cable'].includes(ex.equip) && ['weights', 'sqdl'].includes(ex.mk || 'weights');
const lastFatPct = () => { const b = (S.body || []).filter(x => x.fatPct > 0); return b.length ? b[b.length - 1].fatPct : null; };
// 근력 한 운동의 칼로리. 무게 방식이 안 되면(인바디 체지방률·키·나이 없음) 예전처럼 MET × 체중 × 시간
function liftCalc(ex, sets, rating, min) {
  const p = S.profile, kg = p.weight, met = Logic.strengthMET(ex, rating, sets[sets.length - 1].w).met;
  const base = { met, kcal: Logic.kcal(met, kg, min), net: Logic.netKcal(met, kg, min), how: 'met' };
  if (!byLoad(ex)) return base;
  const vol = sets.reduce((a, s) => a + (s.w || 0) * (s.r || 0), 0);
  const n = Logic.liftNet({ height: p.height, age: p.age, kg, fatPct: lastFatPct(), vol });
  if (n == null) return Object.assign(base, { noFat: true });
  return { met, net: n, kcal: n + kg * min / 60, how: 'load', vol };
}
const barDefault = ex => /^smith/.test(ex.id) ? 'smith' : ['barbell_curl', 'preacher_curl'].includes(ex.id) ? 'ez' : 'olympic';
const barType = ex => (S.profile && S.profile.barOf && S.profile.barOf[ex.id]) || barDefault(ex);
const barKgOf = type => type === 'none' ? 0 : ((S.profile && S.profile.barKg && S.profile.barKg[type] != null) ? S.profile.barKg[type] : BAR_TYPES[type].kg);
const barOfEx = ex => usesBar(ex) ? barKgOf(barType(ex)) : 0;

function toast(msg) {
  const t = $('#toast'); t.textContent = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2400);
}
// +/− 조절 (inputAct를 주면 가운데 숫자를 눌러 직접 입력 가능: 14.6 같은 소수점도)
function stepper(act, val, unit, attrs = '', inputAct = null) {
  const mid = inputAct
    ? `<div class="val"><input class="val-input" type="number" inputmode="decimal" step="any" value="${val}" data-input="${inputAct}" ${attrs} aria-label="직접 입력"><span class="unit"> ${unit}</span></div>`
    : `<div class="val">${val}<span class="unit"> ${unit}</span></div>`;
  return `<div class="stepper"><button data-act="${act}" data-d="-1" ${attrs} aria-label="줄이기">−</button>
    ${mid}
    <button data-act="${act}" data-d="1" ${attrs} aria-label="늘리기">+</button></div>`;
}
// 평가 버튼: '적정 · RPE 7~8' + 설명
const ratingBtn = (act, k, cur, desc) => `<button class="${cur === k ? 'on' : ''}" data-act="${act}" data-val="${k}"><span class="r-main">${RATINGS[k]} <span class="r-rpe">${RATING_RPE[k]}</span></span><span class="r-desc">${desc[k]}</span></button>`;
const ctlRow = (label, html) => `<div class="ctl-row"><span class="label">${label}</span>${html}</div>`;
// 화면 모드 전환 버튼 (처음 설정 화면에서도 사용)
function themeToggle() {
  const light = document.documentElement.dataset.theme === 'light';
  return `<button class="btn small" data-act="toggleTheme" aria-label="화면 모드 바꾸기">${light ? '어두운 화면' : '밝은 화면'}</button>`;
}
function actionBar(html) { return `<div class="action-bar"><div class="inner">${html}</div></div>`; }
function vibrate(p) { try { navigator.vibrate && navigator.vibrate(p); } catch (e) { /* 지원 안 함 */ } }
let audioCtx = null;
function unlockAudio() { try { audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)(); if (audioCtx.state === 'suspended') audioCtx.resume(); } catch (e) { /* 소리 없음 */ } }
function beep(times = 2) {
  if (!audioCtx) return;
  for (let i = 0; i < times; i++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.frequency.value = 880; o.connect(g); g.connect(audioCtx.destination);
    const t0 = audioCtx.currentTime + i * 0.35;
    g.gain.setValueAtTime(0.25, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.25);
    o.start(t0); o.stop(t0 + 0.26);
  }
}

// 크고 반복되는 알림음 (약 sec초 동안)
function loudBeep(sec = 3) {
  if (!audioCtx) return;
  const n = Math.round(sec * 3);
  for (let i = 0; i < n; i++) {
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'square'; o.frequency.value = i % 2 ? 1175 : 880; o.connect(g); g.connect(audioCtx.destination);
    const t0 = audioCtx.currentTime + i * 0.33;
    g.gain.setValueAtTime(0.45, t0); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.22);
    o.start(t0); o.stop(t0 + 0.23);
  }
}
const RING = [500, 150, 500, 150, 500, 150, 900]; // 약 3초 진동
// 휴대폰 알림 표시줄 (다른 앱을 보고 있을 때)
function notify(title, body) {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, tag: 'workout', renotify: true, requireInteraction: true, vibrate: RING, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }));
  } catch (e) { /* 알림 불가 */ }
}
function askNotify() { if (NT) { ntCall('askNotifications'); return; } try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* 무시 */ } }
// 알림 방식 (설정 › 알림)
//  phone(기본): 휴대폰 알림으로 울림 → 소리 모드면 소리, 진동 모드면 진동, 무음·방해금지면 울리지 않음 (휴대폰이 정함)
//  loud: 예전처럼 앱이 직접 소리·진동 (무음이어도 앱 소리가 날 수 있음)
const notifyOK = () => { try { return 'Notification' in window && Notification.permission === 'granted' && !!navigator.serviceWorker; } catch (e) { return false; } };
const alarmMode = () => (S.profile && S.profile.alarmMode) || 'phone';
// 안드로이드 앱(운동관리 앱)으로 열었을 때: 알림창 타이머와 정시 알람을 휴대폰이 직접 맡음 (앱이 멈춰도 울림)
const NT = (() => { try { const C = window.Capacitor; return C && C.isNativePlatform && C.isNativePlatform() && C.Plugins && C.Plugins.WorkoutTimer ? C.Plugins.WorkoutTimer : null; } catch (e) { return null; } })();
const ntCall = (fn, arg) => { try { const r = NT[fn](arg); if (r && r.catch) r.catch(() => {}); return r; } catch (e) { return null; } };
const phoneAlarm = () => alarmMode() === 'phone' && (!!NT || notifyOK());
function alarmNotify(title, body) {
  try {
    navigator.serviceWorker.ready.then(reg => reg.showNotification(title, { body, tag: 'alarm', renotify: true, silent: false, requireInteraction: true, vibrate: RING, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png' }));
  } catch (e) { /* 알림 불가 */ }
}
function clearAlarmNotify() {
  try { if (navigator.serviceWorker) navigator.serviceWorker.ready.then(reg => reg.getNotifications({ tag: 'alarm' }).then(list => list.forEach(x => x.close()))); } catch (e) { /* 무시 */ }
}
// 한 번 울리기: 휴대폰 알림(소리 모드 따름) 또는 앱 소리·진동
function ringOnce(title, msg, sec = 3) {
  // 앱: 소리·알림은 휴대폰 알람이 정시에 냄. 화면을 보고 있으면 진동만 함께 (앱이 직접 울리기를 고르면 소리도)
  if (NT) { if (!document.hidden) vibrate(sec >= 3 ? RING : [600, 150, 600]); if (alarmMode() === 'loud' || S.ntPerm === 'default') loudBeep(sec); return; }
  // 휴대폰 알림 방식이어도 앱을 보고 있으면 진동을 함께 (알림 소리가 화면 위에서 안 나는 휴대폰 대비)
  if (phoneAlarm()) { alarmNotify(title, msg); if (!document.hidden) vibrate(sec >= 3 ? RING : [600, 150, 600]); return; }
  vibrate(sec >= 3 ? RING : [600, 150, 600]); loudBeep(sec);
  if (document.hidden) notify(title, msg);
}
// 놓치지 않는 알림: 진동 3초 + 큰 소리 3초 + 깜빡이는 팝업
//  5초 간격으로 모두 3번 울리고, 3번째가 끝나면 팝업을 저절로 닫고 다음 세트 화면으로 돌아감
function strongAlert(title, msg) {
  stopAlert(false, true); // 휴대폰 알람은 지금 막 울린 것이라 닫지 않음
  const el = $('#alert-pop');
  el.innerHTML = `<h2>${title}</h2><p>${msg}</p><button class="btn big" data-act="alertOk">확인</button><p class="small" style="opacity:.8">3번 울린 뒤 저절로 닫혀요</p>`;
  el.classList.add('active');
  const ring = () => ringOnce(title, msg, 3);
  ring();
  let count = 1;
  S.alertTimer = setInterval(() => {
    count++;
    if (count <= 3) ring();
    else stopAlert(); // 3번째 울림(약 3초)이 끝난 뒤 닫기
  }, 5000);
}
function stopAlert(keepPopup, keepNative) {
  if (S.alertTimer) { clearInterval(S.alertTimer); S.alertTimer = null; }
  vibrate(0);
  if (!keepPopup) { $('#alert-pop').classList.remove('active'); clearAlarmNotify(); if (NT && !keepNative) ntCall('dismiss'); }
}
// 상태표시줄(알림 창) 타이머: 휴식 남은 시간 · 준비운동 · 유산소 시간을 1초마다 갱신 (소리·진동 없이)
//  화면이 꺼지거나 다른 앱을 보면 크롬이 앱을 멈출 수 있어(안드로이드는 약 1분 뒤) '몇 시 몇 분에 끝나는지'도 함께 적음
const hms = t => { const d = new Date(t); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}:${pad2(d.getSeconds())}`; };
function timerInfo() {
  const w = S.workout, now = Date.now();
  if (S.rest) {
    const left = Math.max(0, (S.rest.end - now) / 1000);
    const it = w && w.items && curItem();
    const n = it ? it.sets.findIndex(x => !x.done) + 1 : 0;
    return { title: `휴식 ${mmss(left)} 남음`, body: `${hms(S.rest.end)}에 끝나요${it && n ? ` · 다음 ${EX[it.exId].name} ${n}세트 (${setLabel(EX[it.exId], it.sets[n - 1], it.presc.unit)})` : ''}` };
  }
  if (w && w.phase === 'warmup' && w.warm && w.warm.start) {
    const el = (now - w.warm.start) / 1000;
    return el < 300 ? { title: `준비운동 ${mmss(300 - el)} 남음`, body: `${hms(w.warm.start + 300000)}에 5분이 돼요` } : { title: `준비운동 ${mmss(el)}`, body: '5분 지났어요 · 준비운동 완료를 눌러 주세요' };
  }
  if (w && w.cardio && w.cardio.runStart && typeof cardioElapsed === 'function') {
    const c = w.cardio, el = cardioElapsed(c), goal = (c.minutes || 0) * 60;
    return { title: `유산소 ${mmss(el)}`, body: goal && el < goal ? `목표 ${c.minutes}분까지 ${mmss(goal - el)} · ${hms(now + (goal - el) * 1000)}에 알려요` : `${EX[c.exId] ? EX[c.exId].name : '유산소'} 진행 중` };
  }
  return null;
}
// 앱: 지금 보여 줄 타이머와 울릴 알람
function timerPlan() {
  const w = S.workout, now = Date.now();
  if (S.rest) {
    const it = w && w.items && curItem();
    const n = it ? it.sets.findIndex(x => !x.done) + 1 : 0;
    const next = it && n ? `${EX[it.exId].name} ${n}세트` : '';
    return { show: { title: '휴식 중', body: `${hms(S.rest.end)}에 끝나요${next ? ` · 다음 ${next} (${setLabel(EX[it.exId], it.sets[n - 1], it.presc.unit)})` : ''}`, at: S.rest.end, countDown: true },
      alarm: { at: S.rest.end, title: '휴식 끝!', body: next ? `${next}를 시작하세요` : '다음 세트를 시작하세요' } };
  }
  if (w && w.phase === 'warmup' && w.warm && w.warm.start) {
    const end = w.warm.start + 300000;
    // 5분까지는 남은 시간이 줄어들고, 5분이 지나면 지난 시간이 올라감
    return { show: now < end ? { title: '준비운동 남은 시간', body: `${hms(end)}에 5분이 돼요`, at: end, countDown: true } : { title: '준비운동', body: '5분 지났어요 · 준비운동 완료를 눌러 주세요', at: w.warm.start, countDown: false },
      alarm: !w.warm.alerted && now < end ? { at: end, title: '준비운동 5분 완료!', body: '준비운동 완료를 누르고 근력 운동을 시작하세요' } : null };
  }
  if (w && w.cardio && w.cardio.runStart && typeof cardioElapsed === 'function') {
    const c = w.cardio, el = cardioElapsed(c), goal = (c.minutes || 0) * 60, end = now + (goal - el) * 1000;
    const name = EX[c.exId] ? EX[c.exId].name : '유산소';
    return { show: { title: name, body: goal && el < goal ? `목표 ${c.minutes}분 · ${hms(end)}에 알려요` : '진행 중', at: now - el * 1000, countDown: false },
      alarm: goal && !c.goalAlerted && el < goal ? { at: end, title: '목표 시간 완료!', body: '유산소 끝 버튼을 눌러 평가해 주세요' } : null };
  }
  return null;
}
// 바뀐 것만 휴대폰에 알림 (1초 안팎의 시각 차이는 무시)
function nativeSync() {
  const p = timerPlan(), now = Date.now();
  const sh = p && p.show, al = p && p.alarm, o = S.ntShow;
  if (!sh) { if (o !== null) { ntCall('hide'); S.ntShow = null; } }
  else if (!o || o.title !== sh.title || o.body !== sh.body || o.countDown !== sh.countDown || Math.abs(o.at - sh.at) > 1500) {
    S.ntShow = { title: sh.title, body: sh.body, countDown: sh.countDown, at: Math.round(sh.at) };
    ntCall('show', S.ntShow);
  }
  const a = S.ntAlarm;
  if (al) {
    if (!a || Math.abs(a.at - al.at) > 1500 || a.title !== al.title || a.body !== al.body) { S.ntAlarm = { at: Math.round(al.at), title: al.title, body: al.body }; ntCall('schedule', S.ntAlarm); }
  } else if (a) {
    // 이미 울릴 시각이 됐으면 그대로 울리게 두고, 남은 알람(건너뛰기 등)만 취소
    if (a.at > now + 1500) ntCall('cancel');
    S.ntAlarm = null;
  }
}
function timerNotify(force) {
  if (NT) { nativeSync(); return; }
  try {
    if (!notifyOK()) return;
    const now = Date.now();
    if (!force && now - (S.tnLast || 0) < 950) return;
    S.tnLast = now;
    const t = timerInfo();
    if (!t) { if (S.tnShown) clearRestNotify(); return; }
    S.tnShown = true;
    navigator.serviceWorker.ready.then(reg => reg.showNotification(t.title, {
      body: t.body, tag: 'rest-timer', renotify: false, silent: true, requireInteraction: true, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png',
    }));
  } catch (e) { /* 알림 불가 */ }
}
const restNotify = () => timerNotify(true);
function clearRestNotify() {
  S.tnShown = false;
  if (NT) { nativeSync(); return; }
  try { if (navigator.serviceWorker) navigator.serviceWorker.ready.then(reg => reg.getNotifications({ tag: 'rest-timer' }).then(list => list.forEach(x => x.close()))); } catch (e) { /* 무시 */ }
}
// 운동하는 동안 화면이 꺼지지 않게
async function keepAwake(on) {
  try {
    if (on && !S.wake && 'wakeLock' in navigator && !document.hidden) { S.wake = await navigator.wakeLock.request('screen'); S.wake.addEventListener('release', () => { S.wake = null; }); }
    if (!on && S.wake) { await S.wake.release(); S.wake = null; }
  } catch (e) { /* 지원 안 함 */ }
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && S.workout) keepAwake(true);
  if (!document.hidden && S.rest && S.rest.end <= Date.now()) endRest(true);   // 멈춰 있던 사이 휴식이 끝났으면 바로 알림
});

// ---------- 저장 ----------
async function loadAll() {
  S.profile = await DB.get('profile', 'me');
  S.routine = (await DB.get('routine', 'me')) || null;
  S.next = Object.fromEntries((await DB.all('next')).map(n => [n.key, n]));
  S.strength = await DB.all('strength');
  S.cardio = await DB.all('cardio');
  S.weights = (await DB.all('weight')).sort((a, b) => a.date.localeCompare(b.date));
  S.body = (await DB.all('body')).sort((a, b) => a.date.localeCompare(b.date));
  if (NT && !S.ntPerm) { const r = ntCall('status'); if (r) r.then(x => { S.ntPerm = x && x.notifications ? 'granted' : 'default'; }); }
  S.food = (await DB.all('food')).sort((a, b) => a.date.localeCompare(b.date));
  S.meals = await DB.all('mealLogs');     // 새 식사 기록 (단계 1)
  S.myFoods = await DB.all('myFoods');    // 직접 입력해 저장한 음식
  Nutri.setMine(S.myFoods);
}
function saveDraft() { try { if (S.workout) localStorage.setItem('workout-draft', JSON.stringify(S.workout)); else localStorage.removeItem('workout-draft'); } catch (e) { /* 저장 불가 */ } }
function loadDraft() { try { const d = localStorage.getItem('workout-draft'); return d ? JSON.parse(d) : null; } catch (e) { return null; } }

function applyTheme() {
  let saved = null; try { saved = localStorage.getItem('theme'); } catch (e) { /* 없음 */ }
  const theme = (S.profile && S.profile.theme) || saved || 'dark';
  document.documentElement.dataset.theme = theme;
  const bg = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  document.querySelector('meta[name=theme-color]').setAttribute('content', bg || '#0d0f13');
}

// ---------- 루틴·칼로리 도우미 ----------
const currentCycle = () => Logic.cycle(S.profile.freq, S.profile.level);
// 다음 차례: 차례를 앞당겨 이미 한 날(ahead)은 건너뜀
function nextSlot() {
  const c = currentCycle(), ahead = [...(S.routine.ahead || [])];
  let p = S.routine.pointer;
  for (let i = 0; i < c.length; i++) {
    const k = c[p % c.length], j = ahead.indexOf(k);
    if (j < 0) return { key: k, pointer: p, ahead };
    ahead.splice(j, 1); p++;
  }
  return { key: c[S.routine.pointer % c.length], pointer: S.routine.pointer, ahead: [] };
}
const nextDayKey = () => nextSlot().key;
// 오늘만 고른 루틴 (예: 하체가 아파 상체로, 유산소만) — 날짜가 지나면 원래 차례로
const todayPick = () => (S.routine && S.routine.today && S.routine.today.date === ymd() && Logic.DAYS[S.routine.today.dayKey]) ? S.routine.today.dayKey : null;
const todayKey = () => todayPick() || nextDayKey();
const subs = () => S.routine.subs || {};
const adds = () => S.routine.adds || {};   // 코스에 직접 추가한 운동
const absTurn = () => Logic.absIndex(S.routine && S.routine.absIdx);   // 이번 복근 차례 (3가지 중 몇 번째)
const curWk = (offset = 0) => rules().rotateVariants ? Logic.weekIndex() + offset : null;   // 기구 변형용 주 번호
const sinceMonday = r => new Date(r.date).getTime() >= mondayStart();
function sessionsThisWeek() { const ids = new Set(); [...S.strength, ...S.cardio].filter(r => sinceMonday(r) && !r.extra).forEach(r => ids.add(r.sessionId)); return ids.size; }
const intervalsThisWeek = () => S.cardio.filter(r => sinceMonday(r) && r.intensity === 'high').length;
const weekNet = () => [...S.strength, ...S.cardio].filter(sinceMonday).reduce((a, r) => a + (r.net || 0), 0);

// 유산소 설정: 지난번 추천값이 있으면 그것, 없으면 기본값
function cardioSettings(exId, intensity) {
  const saved = S.next[`cardio:${exId}:${intensity}`];
  return saved ? Object.assign({}, saved.set) : Logic.cardioDefaults(EX[exId], intensity);
}
function planToday() {
  return Logic.sessionPlan({ profile: S.profile, dayKey: todayKey(), subs: subs(), adds: adds(), wk: curWk(), next: S.next, intervalsThisWeek: intervalsThisWeek(), cardioSettings, absTurn: absTurn(), warmEx: S.profile.warmPref });
}

// 운동 시작 전에 고르는 곳: 헬스장 / 집 (집이면 상체·하체·전신) — 오늘만 바뀜
function placePicker() {
  const cur = todayKey(), home = Logic.isHome(cur), nk = nextDayKey();
  const btn = (act, val, on, t) => `<button type="button" data-act="${act}" data-val="${val}" class="${on ? 'on' : ''}">${t}</button>`;
  return `<div class="choice" style="margin-bottom:var(--sp-3)">${btn('pickPlace', 'gym', !home, '헬스장')}${btn('pickPlace', 'home', home, '집')}</div>
    ${home ? `<div class="choice" style="margin-bottom:var(--sp-3)">${Logic.HOME_DAYS.map(k => btn('pickDay', k, k === cur, Logic.DAYS[k].name.replace('집 ', ''))).join('')}</div>` : ''}`;
}
// 집에서 한 운동이 원래 차례를 대신하는지 (같은 부위면 그 차례를 한 것으로 침)
const homeCovers = (dayKey, nk) => Logic.isHome(dayKey) && Logic.homeFor(nk) === dayKey;
function homeNote(dayKey) {
  const nk = nextDayKey(), n = Logic.DAYS[nk].name.split(' ')[0];
  return `<ul class="small muted facts" style="margin:var(--sp-3) 0 0">
    <li>준비물: ${Logic.DAYS[dayKey].need}</li>
    <li>${homeCovers(dayKey, nk) ? `저장하면 <b>${n}</b> 차례를 한 것으로 쳐요` : `<b>${n}</b> 차례는 그대로 남아요`}</li></ul>`;
}

// 같은 부위 48시간 휴식 확인
function lastSameArea(dayKey) {
  const area = Logic.DAYS[dayKey].area.filter(a => a !== 'cardio');
  let last = null;
  S.strength.forEach(r => {
    const d = Logic.DAYS[r.dayKey];
    if (d && d.area.some(a => area.includes(a))) { const t = new Date(r.date).getTime(); if (!last || t > last.t) last = { t, dayKey: r.dayKey }; }
  });
  return last ? Object.assign(last, { h: (Date.now() - last.t) / 3600000 }) : null;
}
function restNotice(dayKey) {
  const last = lastSameArea(dayKey);
  if (!last) return '';
  const h = last.h;
  if (h >= 48) return '';
  return `<div class="notice warn">마지막 ${Logic.DAYS[last.dayKey].name} 운동 후 약 ${Math.floor(h)}시간 지났어요. 같은 부위는 48시간 쉬는 것을 권장해요.</div>`;
}

// 오늘 할 운동 고르기 (하체가 아프면 상체로, 근력 없이 유산소만 등) — 오늘만 바뀜
function dayPickCard() {
  const c = currentCycle(), nk = nextDayKey(), cur = todayKey();
  const opt = (k, sub) => {
    const last = Logic.DAYS[k].cardioOnly ? null : lastSameArea(k);
    const warn = last && last.h < 48 ? `<br><span class="xs" style="color:var(--warning)">같은 부위를 ${Math.max(1, Math.floor(last.h))}시간 전에 했어요</span>` : '';
    return `<button class="btn day-opt ${k === cur ? 'on' : ''}" data-act="pickDay" data-val="${k}"><span style="text-align:left"><b>${Logic.DAYS[k].name}</b><br><span class="xs muted">${sub}</span>${warn}</span>${k === nk ? '<span class="tag">원래 차례</span>' : k === cur ? '<span class="tag primary">오늘</span>' : ''}</button>`;
  };
  return `<div class="card">
    <div class="card-title">오늘 할 운동 고르기 <button class="btn small" data-act="dayPickClose">닫기</button></div>
    <p class="xs muted" style="margin-top:0">오늘만 바뀌어요. 원래 차례(${Logic.DAYS[nk].name.split(' ')[0]})는 다음 운동 때 다시 나와요.</p>
    ${c.map(k => opt(k, Logic.DAYS[k].parts)).join('')}
    <div class="small bold" style="margin-top:var(--sp-4)">집에서</div>
    ${Logic.HOME_DAYS.map(k => opt(k, Logic.DAYS[k].parts)).join('')}
    <div class="small bold" style="margin-top:var(--sp-4)">근력 없이</div>
    ${opt('CO', '준비운동 → 유산소만 · 복근·플랭크도 빼요')}
    <ul class="xs muted facts" style="margin:var(--sp-3) 0 0">
      <li>다른 분할을 앞당겨 하면, 그 분할 차례는 이번 바퀴에서 한 번 건너뛰어요.</li>
      <li>유산소만 한 날은 루틴 차례가 그대로예요.</li>
    </ul>
  </div>`;
}

// 칼로리 배분 막대
function kcalBar(parts, target) {
  const total = Math.max(target || 0, parts.reduce((a, p) => a + p.v, 0), 1);
  return `<div class="bar">${parts.map(p => `<span class="${p.cls}" style="width:${(p.v / total * 100).toFixed(1)}%"></span>`).join('')}</div>
    <div class="legend">${parts.map(p => `<span><i class="${p.cls}" style="background:var(${p.color})"></i>${p.name} ${kc(p.v)}</span>`).join('')}</div>`;
}

// =========================================================
// 화면 이동
// =========================================================
const TAB_SCREENS = ['home', 'routine', 'food', 'body', 'schedule', 'settings']; // 단계 10: 운동·식사·체중·일정 탭 (js/tabs.js)
function go(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $('#scr-' + name).classList.add('active');
  const tabs = TAB_SCREENS.includes(name);
  $('#tabbar').classList.toggle('hidden', !tabs);
  $('#app').classList.toggle('no-tabs', !tabs);
  document.querySelectorAll('#tabbar button').forEach(b => b.classList.toggle('on', b.dataset.tab === name));
  S.screen = name;
  keepAwake(!!S.workout && ['workout', 'eval', 'cardio'].includes(name));
  RENDER[name]();
  window.scrollTo(0, 0);
}
function rerender() { const y = window.scrollY; RENDER[S.screen](); window.scrollTo(0, y); }
const RENDER = {};

// =========================================================
// 1. 첫 설정 (설정 화면의 '정보 수정'에서도 사용)
// =========================================================
RENDER.setup = () => {
  const p = S.profile || {};
  const edit = S.editMode && !!S.profile;
  S.form = { sex: p.sex || null, freq: p.freq || 4, level: p.level || null };
  const f = (id, label, unit, val, hint = '', step = '1') => `
    <div class="field"><label for="f-${id}">${label} <span class="muted">(${unit})</span></label>
    <input id="f-${id}" type="number" inputmode="decimal" step="${step}" value="${val ?? ''}" placeholder="예: ${hint}"></div>`;
  const choice = (group, opts, cur) => `<div class="choice" data-group="${group}">${opts.map(([v, t]) =>
    `<button type="button" data-act="choose" data-group="${group}" data-val="${v}" class="${String(cur) === String(v) ? 'on' : ''}">${t}</button>`).join('')}</div>`;

  $('#scr-setup').innerHTML = `
    <div class="row between"><span class="eyebrow">${edit ? '설정' : '반가워요'}</span>${themeToggle()}</div>
    <h1>${edit ? '내 정보 수정' : '처음 설정'}</h1>
    ${edit ? '' : '<p class="muted small">추천 계산에 쓰이는 정보 9가지를 입력해 주세요. 나중에 설정에서 바꿀 수 있어요.</p>'}
    <div class="notice info">이 앱의 추천은 일반적인 운동 기준이며 의료 조언이 아닙니다. 질환이나 부상이 있으면 전문가와 상담하십시오.</div>
    <div class="card">
      <div class="card-title">몸 정보</div>
      <div class="grid2">${f('height', '키', 'cm', p.height, '175')}${f('age', '나이', '세', p.age, '40')}</div>
      <div class="field"><label>성별</label>${choice('sex', [['male', '남'], ['female', '여']], S.form.sex)}</div>
      <div class="grid2">${f('weight', '현재 체중', 'kg', p.weight, '80', '0.1')}${f('target', '목표 체중', 'kg', p.target, '72', '0.1')}</div>
      ${f('weeks', '목표 기간', '주', p.weeks, '12')}
    </div>
    <div id="goal-box"></div>
    <div class="card">
      <div class="card-title">운동 습관</div>
      <div class="field"><label>주 운동 횟수</label>${choice('freq', [[2, '2회'], [3, '3회'], [4, '4회'], [5, '5회'], [6, '6회']], S.form.freq)}</div>
      <div class="field"><label>운동 수준</label>${choice('level', [['beginner', '초보'], ['intermediate', '중급'], ['advanced', '상급']], S.form.level)}
        <div class="hint">초보: 규칙적인 근력 운동 6개월 미만<br>중급: 6개월~2년 · 상급: 2년 이상</div></div>
      ${f('minutes', '1회 운동 가능 시간', '분', p.minutes ?? 60, '60')}
    </div>
    <div id="setup-err"></div>
    ${edit ? actionBar('<button class="btn" data-act="cancelSetup">취소</button><button class="btn primary big" data-act="saveSetup">저장</button>')
      : `<button class="btn ghost" data-act="importBackup">백업 파일에서 불러오기</button>${actionBar('<button class="btn primary big" data-act="saveSetup">시작하기</button>')}`}`;
  updateGoalBox();
};

function readSetup() {
  const g = id => num($('#f-' + id).value);
  return { height: g('height'), age: g('age'), weight: g('weight'), target: g('target'), weeks: g('weeks'), minutes: g('minutes'), sex: S.form.sex, freq: +S.form.freq, level: S.form.level };
}
function validateSetup(v) {
  const errs = [];
  const range = (k, lo, hi, name) => { if (v[k] == null || v[k] < lo || v[k] > hi) errs.push(`${name}: ${lo}~${hi} 사이로 입력해 주세요.`); };
  range('height', 120, 230, '키'); range('age', 14, 90, '나이'); range('weight', 30, 250, '현재 체중'); range('target', 30, 250, '목표 체중');
  range('weeks', 1, 104, '기간'); range('minutes', 20, 180, '운동 가능 시간');
  if (!v.sex) errs.push('성별을 골라 주세요.');
  if (!v.level) errs.push('운동 수준을 골라 주세요.');
  return errs;
}
// 목표 점검 + 하루 칼로리 배분 상자 (첫 설정·설정 화면 공용)
function goalCard(v, g, R) {
  const dirName = { loss: '감량', gain: '증량', keep: '유지' }[g.direction];
  const rows = g.direction === 'loss' ? `
      <span>평소 하루 소모 (운동 제외)</span><span>${kc(g.base)} kcal</span>
      <span>하루에 줄일 열량</span><span>−${kc(g.dailyDelta)} kcal</span>
      <span>└ 운동으로 (${R.exerciseSharePct}%)</span><span>약 ${kc(g.exerciseDaily)} kcal</span>
      <span>└ 식단으로</span><span>약 ${kc(g.dietDeficit)} kcal</span>
      <span>1회 운동 목표 (순소모)</span><span>약 ${kc(g.sessionTarget)} kcal</span>
      <span class="total">하루 섭취 참고</span><span class="total">약 ${kc(g.intake)} kcal</span>` : `
      <span>평소 하루 소모 (운동 제외)</span><span>${kc(g.base)} kcal</span>
      <span>운동으로 더 쓰는 열량 (하루 평균)</span><span>약 ${kc(g.exerciseDaily)} kcal</span>
      ${g.direction === 'gain' ? `<span>하루에 더 먹을 열량</span><span>+${kc(g.dailyDelta)} kcal</span>` : ''}
      <span class="total">하루 섭취 참고</span><span class="total">약 ${kc(g.intake)} kcal</span>`;
  return `<div class="card">
    <div class="card-title">목표 점검 <span class="tag ${g.warn ? 'warn' : 'success'}">${dirName}</span></div>
    <p class="small" style="margin-top:0">${g.direction === 'keep' ? '체중을 유지하는 목표예요.' : `주당 약 <b>${g.weekly}kg ${dirName}</b> (체중의 ${g.pct}%)`}</p>
    ${g.warn ? `<div class="notice warn"><b>기간을 늘리는 것을 권장합니다.</b><br>${dirName} 권장 한도는 주당 체중의 ${g.direction === 'loss' ? R.lossWarnPct : R.gainWarnPct}%예요.</div>` : ''}
    <div class="kv" style="margin-top:var(--sp-3)">${rows}</div>
    ${g.lowIntake ? '<div class="notice warn">섭취 칼로리가 기초대사량보다 낮아요. 기간을 늘리는 것을 권장합니다.</div>' : ''}
    <p class="xs muted" style="margin-bottom:0">기초대사량 약 ${kc(g.bmr)}kcal × 평소 활동 ${R.lifeFactor}배로 계산<br>(${g.bmrMeasured ? '인바디 측정값' : '미플린-세인트 조어 공식'} · 설정 › 추천 기준 수치에서 바꾸기)</p>
  </div>`;
}
function updateGoalBox() {
  const box = $('#goal-box'); if (!box) return;
  const v = readSetup();
  if ([v.height, v.age, v.weight, v.target, v.weeks].some(x => x == null || x <= 0) || !v.sex) { box.innerHTML = ''; return; }
  const R = Logic.rules(S.profile);
  box.innerHTML = goalCard(v, Logic.goalCheck(Object.assign({ minutes: 60 }, v, { minutes: v.minutes || 60 }), R), R);
}
document.addEventListener('input', e => { if (e.target.closest('#scr-setup')) updateGoalBox(); });

async function saveSetup() {
  const v = readSetup();
  const errs = validateSetup(v);
  if (errs.length) { $('#setup-err').innerHTML = `<div class="notice danger">${errs.join('<br>')}</div>`; $('#setup-err').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
  const isNew = !S.profile;
  const prev = S.profile || {};
  S.profile = Object.assign({}, prev, v, { key: 'me', rules: prev.rules || {}, theme: document.documentElement.dataset.theme || prev.theme || 'dark', createdAt: prev.createdAt || new Date().toISOString() });
  await DB.put('profile', S.profile);
  if (isNew || !S.weights.length) await DB.put('weight', { date: ymd(), kg: v.weight });
  const sig = currentCycle().join(',');
  const r = S.routine || { key: 'me', subs: {}, pointer: 0 };
  if (r.sig !== sig) { r.pointer = 0; r.sig = sig; }
  S.routine = r;
  await DB.put('routine', r);
  await loadAll();
  S.editMode = false;
  toast(isNew ? '설정을 저장했어요' : '정보를 수정했어요');
  go(isNew ? 'home' : 'settings');
}

// =========================================================
// 2. 홈
// =========================================================
// 운동 탭 '오늘': 다음 차례 운동 전체·플랭크·소모 계획
function todayWorkoutHtml() {
  const p = S.profile;
  const t = planToday();
  const d = Logic.DAYS[t.day = t.dayKey];
  const done = sessionsThisWeek();
  const draft = S.workout;
  const lastW = S.weights.length ? S.weights[S.weights.length - 1].kg : p.weight;
  const g = t.goal;
  const c = t.cardio;
  const sb = subs();
  const isSub = id => Object.values(sb).includes(id);
  const isAdd = id => (adds()[t.dayKey] || []).includes(id);
  const weekTarget = g.sessionTarget ? g.sessionTarget * p.freq : null;
  const wn = weekNet();

  return `    ${draft ? `<div class="card"><div class="card-title">진행 중인 운동이 있어요</div>
      <p class="small muted" style="margin-top:0">${Logic.DAYS[draft.dayKey].name} · ${korDate(draft.start)}</p>
      <div class="btn-row"><button class="btn" data-act="discardDraft">취소</button><button class="btn primary" data-act="resume">이어하기</button></div></div>` : ''}
    ${!draft && S.form.dayPick ? dayPickCard() : ''}
    <div class="card hero">
      ${draft ? '' : placePicker()}
      <div class="row between"><span class="tag primary">${todayPick() ? '오늘만 바꿈' : '다음 차례'}</span><span class="small muted">예상 약 ${t.totalMin}분</span></div>
      <div class="row between" style="margin:var(--sp-3) 0 2px;align-items:center"><span class="num">${d.name}</span>${draft ? '' : `<button class="btn small" data-act="dayPickOpen">${S.form.dayPick ? '고르는 중' : '바꾸기'}</button>`}</div>
      <div class="small muted">${d.parts}</div>
      ${d.home ? homeNote(t.dayKey) : todayPick() && todayPick() !== nextDayKey() ? `<div class="notice info slim" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>원래 차례: ${Logic.DAYS[nextDayKey()].name}</span><button class="btn small" data-act="pickDay" data-val="">원래대로</button></div>` : ''}
      ${d.cardioOnly ? `<div class="notice slim" style="margin-top:var(--sp-3)">근력·복근 없이 유산소만 해요. 기구는 운동할 때 바꿀 수 있어요.</div>` : ''}
      <ul class="list numbered small" style="margin-top:var(--sp-4)">${t.items.map(it => `<li><div class="item"><span>${EX[it.id].name} ${it.daily ? `<span class="tag success">${it.daily}</span>` : ''}${isSub(it.id) ? '<span class="tag">대체</span>' : ''}${isAdd(it.id) ? '<span class="tag primary">추가</span>' : ''}</span><span class="side">${it.daily ? `${it.sets}세트 × ${it.presc.lo}${it.presc.unit}` : `${it.sets}세트`}</span></div></li>`).join('')}</ul>
      ${t.trims.length ? `<div class="notice warn slim">시간에 맞춰 줄였어요: ${t.trims.join(', ')}</div>` : ''}
      <div class="notice slim">준비운동 ${t.warmMin}분 → ${d.cardioOnly ? '' : `근력 약 ${t.strengthMin}분 → `}${c.skip ? '유산소는 시간이 부족해 다음 날로' : `유산소 ${Logic.CARDIO_INT[c.intensity].name} ${c.minutes}분 (${EX[c.exId].name})`}</div>
      ${restNotice(t.day)}
      ${draft ? '' : '<button class="btn primary big" data-act="startWorkout" style="margin-top:var(--sp-3)">운동 시작</button>'}
    </div>
    ${draft ? '' : `<div class="card tight"><div class="row between"><span class="small">쉬는 날 플랭크 <span class="muted">· 원할 때만</span></span><button class="btn small" data-act="startPlank">플랭크만 하기 (${Logic.dailyTarget('plank', S.next)}초)</button></div>
      <p class="xs muted" style="margin:var(--sp-2) 0 0">이번 주 운동 횟수와 루틴 순서에는 들어가지 않아요.</p></div>`}
    <div class="card">
      <div class="card-title">오늘 소모 계획 <span class="side">순소모 기준</span></div>
      ${kcalBar([{ name: '준비', v: t.warmNet, cls: 'b1', color: '--figure-far' }, ...(d.cardioOnly ? [] : [{ name: '근력', v: t.strengthNet, cls: 'b2', color: '--primary' }]), { name: '유산소', v: c.net, cls: 'b3', color: '--success' }], t.targetNet)}
      <div class="kv" style="margin-top:var(--sp-3)">
        ${t.targetNet ? `<span>1회 목표</span><span>약 ${kc(t.targetNet)} kcal</span>` : ''}
        <span>계획</span><span>약 ${kc(t.planNet)} kcal</span>
      </div>
      ${t.shortfall > 0 ? `<div class="notice warn slim">시간 안에 약 ${kc(t.shortfall)}kcal가 부족해요. 운동 시간을 늘리거나 식단에서 조금 더 줄이면 돼요.</div>` : ''}
      ${g.direction === 'loss' ? `<p class="xs muted" style="margin-bottom:0">하루 섭취 참고 약 ${kc(g.intake)}kcal · 줄일 열량 중 ${rules().exerciseSharePct}%를 운동이 맡아요.</p>` : ''}
    </div>`;
}
RENDER.home = () => {
  const p = S.profile;
  const t = planToday();
  const d = Logic.DAYS[t.day = t.dayKey];
  const done = sessionsThisWeek();
  const draft = S.workout;
  const lastW = S.weights.length ? S.weights[S.weights.length - 1].kg : p.weight;
  const g = t.goal;
  const c = t.cardio;
  const sb = subs();
  const isSub = id => Object.values(sb).includes(id);
  const isAdd = id => (adds()[t.dayKey] || []).includes(id);
  const weekTarget = g.sessionTarget ? g.sessionTarget * p.freq : null;
  const wn = weekNet();

  $('#scr-home').innerHTML = `
    <div class="eyebrow">${korDate(new Date())}</div>
    <h1>오늘</h1>
    ${draft ? `<div class="card"><div class="card-title">진행 중인 운동이 있어요</div>
      <p class="small muted" style="margin-top:0">${Logic.DAYS[draft.dayKey].name} · ${korDate(draft.start)}</p>
      <div class="btn-row"><button class="btn" data-act="discardDraft">취소</button><button class="btn primary" data-act="resume">이어하기</button></div></div>` : ''}
    <div class="card">
      <div class="card-title">오늘 운동 <span class="row" style="gap:6px">${draft ? '' : '<button class="btn small" data-act="dayPickHome">바꾸기</button>'}<button class="btn small" data-act="tab" data-to="routine">자세히</button></span></div>
      ${draft ? '' : placePicker()}
      <div class="row between"><b style="font-size:var(--fs-lg)">${d.name}${todayPick() ? ' <span class="tag">오늘만</span>' : ''}</b><span class="small muted">약 ${t.totalMin}분</span></div>
      <p class="small muted" style="margin:2px 0 0">${[t.items.slice(0, 3).map(it => EX[it.id].name).join(' · ') + (t.items.length > 3 ? ` 외 ${t.items.length - 3}개` : ''), c.skip ? '' : `유산소 ${c.minutes}분`].filter(Boolean).join(' · ')}</p>
      ${draft ? '' : '<button class="btn primary" data-act="startWorkout" style="margin-top:var(--sp-3)">운동 시작</button>'}
    </div>
    ${foodMini()}
    ${weightHomeCard()}
    <div class="card">
      <div class="card-title">이번 주 <span class="side">${done} / ${p.freq}회</span></div>
      ${weekStrip()}
      ${weekTarget ? `<div class="kv" style="margin-top:var(--sp-3)"><span>운동 순소모</span><span>${kc(wn)} / ${kc(weekTarget)} kcal</span></div>` : ''}
    </div>`;
  drawWeightChart('chart-mini', true);
};

// 홈 체중 카드: 큰 숫자 하나 + 지난주 대비 + 목표까지 남은 양 + 진행 막대 + 짧은 그래프 + 인바디 요약
function weightHomeCard() {
  const p = S.profile, W = S.weights;
  const last = W.length ? W[W.length - 1] : null, cur = last ? last.kg : p.weight;
  const loss = p.target < cur || (W.length && W[0].kg > p.target);
  const left = Math.abs(cur - p.target);
  // 지난주 대비: 마지막 기록에서 6일 이상 앞선 가장 가까운 기록
  let wk = null;
  if (last) { const t = new Date(last.date).getTime(); for (let i = W.length - 2; i >= 0; i--) if (t - new Date(W[i].date).getTime() >= 6 * 86400000) { wk = W[i]; break; } }
  const d = wk ? Math.round((cur - wk.kg) * 10) / 10 : null;
  const good = d != null && (loss ? d < 0 : d > 0);
  const deltaHtml = d == null ? '' : d === 0 ? '<span class="w-delta">지난주와 같아요</span>'
    : `<span class="w-delta ${good ? 'good' : 'bad'}">${d < 0 ? '▼' : '▲'} ${fmt(Math.abs(d))}kg <span>지난주보다</span></span>`;
  const start = W.length ? W[0].kg : p.weight;
  const span = Math.abs(start - p.target), pct = span > 0 ? Math.max(0, Math.min(100, Math.round(Math.abs(start - cur) / span * 100 * (Math.sign(start - cur) === Math.sign(start - p.target) ? 1 : 0)))) : 100;
  const r = latestBody();
  let body = '';
  if (r) {
    const a = Logic.bodyAssess(r, p, prevBody(r));
    const bad = a.items.filter(x => x.level === 'bad' || x.level === 'caution').slice(0, 3);
    body = `<div class="w-body"><div class="row between"><span class="small muted">인바디 ${r.date.slice(5).replace('-', '/')}</span><button class="btn small" data-act="goInbody">자세히</button></div>
      <div class="w-pills">${p.fatGoal && r.fatPct != null ? `<span class="w-pill">체지방 목표까지 <b>${fmt(Math.max(0, r.fatPct - p.fatGoal.pct))}%p</b></span>` : ''}${bad.length ? bad.map(x => `<span class="w-pill ${x.level}"><span class="lv-dot ${x.level}"></span>${x.name.split(' ')[0]} ${x.status}</span>`).join('') : '<span class="w-pill good"><span class="lv-dot good"></span>모두 정상</span>'}</div></div>`;
  }
  return `<div class="card">
      <div class="card-title">체중 <button class="btn small" data-act="tab" data-to="body">기록하기</button></div>
      <div class="w-main"><span class="w-now">${fmt(cur)}<small>kg</small></span>${deltaHtml}</div>
      <p class="small muted" style="margin:2px 0 0">${last ? `${last.date === ymd() ? '오늘' : last.date.slice(5).replace('-', '/')} 기록` : '기록 없음 · 설정한 체중'}</p>
      <div class="w-goal"><div class="row between small"><span>목표 <b>${fmt(p.target)}kg</b></span><span>${left < 0.05 ? '<b>목표 도착!</b>' : `<b>${fmt(left)}kg</b> 남음`}</span></div>
        <div class="bar"><span class="b2" style="width:${pct}%"></span></div>
        <div class="row between xs muted"><span>시작 ${fmt(start)}kg</span><span>${pct}%</span></div></div>
      <div class="chart-box mini"><canvas id="chart-mini"></canvas></div>
      ${body}
    </div>`;
}

// =========================================================
// 3. 주간 루틴
// =========================================================
function routineRender() {
  const p = S.profile, R = rules();
  const cyc = currentCycle();
  // 이번 주에 한 분할(순서대로) + 앞으로 할 차례(앞당겨 한 분할은 건너뜀)
  const sess = new Map();
  [...S.strength].filter(r => sinceMonday(r) && !r.extra && (cyc.includes(r.dayKey) || Logic.isHome(r.dayKey))).sort((a, b) => a.date.localeCompare(b.date)).forEach(r => { if (!sess.has(r.sessionId)) sess.set(r.sessionId, r.dayKey); });
  const doneKeys = [...sess.values()];
  const upcoming = [];
  { let ptr = S.routine.pointer; const ahead = [...(S.routine.ahead || [])];
    for (let i = 0; upcoming.length < Math.max(1, p.freq - doneKeys.length) && i < 50; i++) {
      const k = cyc[ptr % cyc.length], j = ahead.indexOf(k); ptr++;
      if (j >= 0) { ahead.splice(j, 1); continue; }
      upcoming.push(k);
    } }
  const week = [...doneKeys, ...upcoming];
  const done = doneKeys.length;
  const sb = subs();
  const origOf = id => Object.keys(sb).find(k => sb[k] === id);
  const dayCard = (key, i) => {
    const d = Logic.DAYS[key];
    const ids = Logic.dayExercises(key, p.level, sb, adds(), curWk());
    const baseIds = Logic.dayExercises(key, p.level, sb, adds());
    const nextIds = Logic.dayExercises(key, p.level, sb, adds(), curWk(1));
    const added = adds()[key] || [];
    const status = i == null ? '' : i < done ? '<span class="tag success">완료</span>' : (i === done ? '<span class="tag primary">다음</span>' : '');
    return `<details class="card" ${i === done || S.form.rtOpen === key ? 'open' : ''}>
      <summary><span class="row" style="gap:var(--sp-2)">${i == null ? '' : `<span class="muted">${i + 1}</span> `}${d.name} ${status}</span></summary>
      <p class="small muted" style="margin-top:0">${d.parts}</p>
      <ul class="list">${ids.map(id => {
        const ex = EX[id], pr = Logic.prescription(ex, p.level, R), o = origOf(id), idx = ids.indexOf(id);
        const nx = nextIds[idx] && nextIds[idx] !== id ? EX[nextIds[idx]].name : null;
        return `<li><div class="item"><span class="title">${ex.name} ${added.includes(id) ? '<span class="tag primary">추가</span>' : ''}</span><span class="side">${pr.sets}세트<br>${pr.lo}~${pr.hi}${pr.unit}</span>
          <span class="sub">휴식 ${pr.rest}초 · ${EQUIP_NAME[ex.equip]}${nx ? ` · <span style="color:var(--primary)">다음 주: ${nx}</span>` : ''} · <a href="${youtubeLink(ex)}" target="_blank" rel="noopener">자세 영상</a></span>
          <div class="extra">${nextTargetRow(id, key, pr)}</div>
          ${added.includes(id) ? `<div class="extra"><button class="btn small" data-act="addRemove" data-day="${key}" data-id="${id}">코스에서 빼기</button></div>` : ''}
          ${o ? `<div class="extra"><div class="small" style="color:var(--warning)">대체한 운동 · 원래: ${EX[o].name}</div>
            <button class="btn small" style="margin-top:var(--sp-2)" data-act="revert" data-orig="${o}">원래 운동으로 되돌리기</button></div>` : ''}</div></li>`;
      }).join('')}</ul>
      ${addPicker(key, ids)}</details>`;
  };
  $('#scr-routine').innerHTML = `
    <div class="eyebrow">주 ${p.freq}회 · ${LEVELS[p.level]}</div>
    <h1>주간 루틴</h1>
    <div class="card">
      <div class="card-title">분할 순서 <span class="side">이번 주 ${sessionsThisWeek()}회 완료</span></div>
      <div class="row wrap" style="gap:6px">${week.map((k, i) => `<span class="tag ${i < done ? 'success' : i === done ? 'primary' : ''}">${Logic.isHome(k) ? Logic.DAYS[k].name : Logic.DAYS[k].name.split(' ')[0]}</span>${i < week.length - 1 ? '<span class="muted xs">→</span>' : ''}`).join('')}</div>
      <ul class="small facts" style="margin:var(--sp-3) 0 0">
        <li>매일 순서 <b>근력 → 복근 → 플랭크 → 유산소</b></li>
        <li>다음 복근 <b>${EX[Logic.DAILY_ABS[absTurn()]].name} ${Logic.dailyTarget(Logic.DAILY_ABS[absTurn()], S.next)}회 × ${Logic.DAILY[Logic.DAILY_ABS[absTurn()]].sets}세트</b></li>
        <li>플랭크 <b>${Logic.dailyTarget('plank', S.next)}초 × 1세트</b></li>
        <li>요일 고정 없이 '다음 차례'로 돌아가요${sessionsThisWeek() >= p.freq ? ' · <b>이번 주 목표 달성!</b>' : ''}</li>
      </ul>
      <details class="src"><summary>자세히</summary>
        <p>${Logic.splitNote(p.freq, p.level)}</p>
        <p>복근은 운동할 때마다 1가지씩 돌아가요.<br>${Logic.DAILY_ABS.map(id => `${EX[id].name} ${Logic.dailyTarget(id, S.next)}회 × ${Logic.DAILY[id].sets}세트`).join('<br>')}</p>
        ${rules().rotateVariants ? '<p>기구·방법을 주마다 번갈아 추천해요.<br>예: 레그 컬(누워서↔앉아서), 스쿼트(봉 자유↔스미스머신), 벤치프레스(바벨↔덤벨)<br>무게 기록은 운동마다 따로 관리돼요. 설정 › 추천 기준 수치에서 끌 수 있어요.</p>' : ''}
      </details>
    </div>
    ${week.map((k, i) => (Logic.isHome(k) ? '' : dayCard(k, i))).join('')}
    <h2>집에서 하는 날</h2>
    <p class="small muted" style="margin-top:0">헬스장에 못 가는 날, 운동 시작 전에 '집'을 고르면 나와요.</p>
    ${Logic.HOME_DAYS.map(k => dayCard(k, null)).join('')}`;
};

// 루틴 화면: 운동별 다음 목표 (보기·고치기)
function nextTargetRow(id, dayKey, pr) {
  const ex = EX[id], n = S.next[id], weighted = Logic.isWeighted(ex);
  const e = S.form.rtEdit && S.form.rtEdit.id === id ? S.form.rtEdit : null;
  if (e) return `<div class="card tight" style="margin:var(--sp-2) 0 0">
      <div class="small bold">다음 목표 고치기</div>
      ${weighted ? ctlRow(ex.assist ? '보조 무게' : '무게', stepper('rtW', fmt(e.w), 'kg', '', 'inRtW')) : ''}
      ${ctlRow(pr.unit === '초' ? '시간' : '횟수', stepper('rtR', e.r, pr.unit, `data-step="${pr.repStep}"`, 'inRtR'))}
      <div class="btn-row" style="margin-top:var(--sp-2)"><button class="btn small" data-act="rtCancel">취소</button><button class="btn small primary" data-act="rtSave">저장</button></div></div>`;
  const txt = n ? `${weighted ? wLabel(ex, n.weight) + ' × ' : ''}${n.reps}${pr.unit}` : `처음 · 기준 ${weighted ? '중량' : '횟수'} 찾기`;
  return `<div class="row between small"><span><span class="muted">다음 목표</span> <b>${txt}</b> ${n && n.manual ? '<span class="tag primary">직접 정함</span>' : ''}</span>
    <button class="btn small" data-act="rtEdit" data-id="${id}" data-day="${dayKey}">수정</button></div>`;
}

// =========================================================
// 인바디(체성분) 기록
// =========================================================
const BODY_HINT = {
  weight: '체중(Weight)', fatPct: '체지방률(PBF)', smm: '골격근량(SMM)', tbw: '체수분(TBW)', ecw: '세포외수분비(ECW/TBW) 예: 0.380',
  visceral: '내장지방레벨', waist: '허리둘레 — 결과지에 없으면 줄자로 배꼽 높이', whr: '복부지방률(WHR) 예: 0.88', bmr: '기초대사량(BMR)',
};
const latestBody = () => S.body && S.body.length ? S.body[S.body.length - 1] : null;
function prevBody(r) { const i = S.body.indexOf(r); return i > 0 ? S.body[i - 1] : null; }
function bodySummaryLine() {
  const r = latestBody(); if (!r) return '';
  const a = Logic.bodyAssess(r, S.profile, prevBody(r));
  const bad = a.items.filter(x => x.level === 'bad' || x.level === 'caution');
  return `<p class="small" style="margin:-4px 0 var(--sp-2)"><span class="muted">최근 인바디 ${r.date.slice(5).replace('-', '/')}:</span>
    ${S.profile.fatGoal && r.fatPct != null ? `<span>체지방 목표 ${S.profile.fatGoal.pct}%까지 <b>${fmt(Math.max(0, r.fatPct - S.profile.fatGoal.pct))}%p</b> 남음</span> · ` : ''}${bad.length ? bad.slice(0, 3).map(x => `<span class="lv-${x.level}"><span class="lv-dot ${x.level}"></span>${x.name.split(' ')[0]} ${x.status}</span>`).join(' · ') : '<span class="lv-good"><span class="lv-dot good"></span>모두 정상</span>'}</p>`;
}
function bodyCard() {
  const r = latestBody();
  const today = ymd();
  const form = S.form.bodyOpen ? `<div class="card tight" style="background:var(--surface-2);margin-top:var(--sp-3)">
      <div class="field"><label for="b-date">측정 날짜</label><input type="date" id="b-date" value="${today}" max="${today}"></div>
      <div class="grid2">${Object.entries(Logic.BODY_FIELDS).map(([k, [name, unit]]) => `
        <div class="field"><label for="b-${k}">${name} ${unit ? `<span class="muted">(${unit})</span>` : ''}</label>
        <input id="b-${k}" type="number" inputmode="decimal" step="any" placeholder="${k === 'weight' && S.weights.length ? fmt(S.weights[S.weights.length - 1].kg) : ''}">
        <div class="hint">${BODY_HINT[k]}</div></div>`).join('')}</div>
      <p class="xs muted">아는 항목만 넣어도 돼요. 같은 조건(아침 공복, 화장실 다녀온 뒤)에서 재야 비교가 정확해요.</p>
      <div class="btn-row"><button class="btn" data-act="bodyOpen">취소</button><button class="btn primary" data-act="bodySave">저장</button></div></div>` : '';
  if (!r) return `<div class="card"><div class="card-title">인바디 기록</div>
    <p class="small muted" style="margin-top:0">인바디 결과지를 입력하면 BMI·체지방·복부비만·수분 상태를 색깔로 알려 드려요.</p>
    ${S.form.bodyOpen ? '' : '<button class="btn primary" data-act="bodyOpen">＋ 인바디 입력</button>'}${form}</div>`;
  const L = S.body, many = L.length >= 2;
  const view = many && ['trend', 'cmp'].includes(S.form.bodyView) ? S.form.bodyView : 'res';
  const sel = (view === 'res' && L.find(b => b.date === S.form.btR)) || r, isLast = sel === r;
  const a = Logic.bodyAssess(sel, S.profile, prevBody(sel));
  const seg = many ? `<div class="choice" style="margin-bottom:var(--sp-3)">${[['res', '결과'], ['trend', '추이'], ['cmp', '비교']].map(([k, t]) => `<button type="button" data-act="bodyView" data-val="${k}" class="${view === k ? 'on' : ''}">${t}</button>`).join('')}</div>` : '';
  const resHtml = `${many ? `<div class="field" style="margin:0 0 var(--sp-2)"><label for="bt-r" class="xs muted">결과 볼 날짜</label><select id="bt-r" data-bt="btR">${[...L].reverse().map(b => `<option value="${b.date}" ${b === sel ? 'selected' : ''}>${b.date.replace(/-/g, '.')}${b === r ? ' (최근)' : ''}</option>`).join('')}</select></div>` : ''}
    ${a.items.map(x => `<div class="assess"><span class="name"><span class="lv-dot ${x.level}"></span>${x.name}</span>
      <span class="val">${x.value}${x.unit ? ' ' + x.unit : ''} <span class="small lv-${x.level}">${x.status}</span></span>
      <span class="std">${x.std}</span></div>`).join('')}
    <div class="notice info" style="margin-bottom:0"><b>이렇게 해 보세요</b><ul style="margin:var(--sp-1) 0 0">${a.advice.map(t => `<li>${t}</li>`).join('')}
      <li>하루 물 권장량 약 <b>${a.water[0]}~${a.water[1]}L</b> (체중 1kg당 30~35ml), 운동한 날은 더 마시세요.</li></ul></div>
    ${isLast ? fatPlanCard(r) : '<p class="xs muted" style="margin-top:var(--sp-3)">체지방 감량 추천은 가장 최근 기록을 볼 때 나와요.</p>'}
    ${!many && (r.fatPct != null || r.weight != null) ? '<p class="small muted" style="margin-top:var(--sp-3)">인바디를 한 번 더 재서 넣으면 변화 추이와 비교를 볼 수 있어요.</p>' : ''}`;
  return `<div class="card">
    <div class="card-title">인바디 ${view === 'res' ? '결과' : view === 'trend' ? '변화 추이' : '기록 비교'} <span class="side">${view === 'res' ? korDate(sel.date) : `${L.length}회 측정`}</span></div>
    ${seg}
    ${view === 'trend' ? BodyTrend.trendHtml() : view === 'cmp' ? BodyTrend.cmpHtml() : resHtml}
    ${S.form.bodyOpen ? '' : '<button class="btn primary" data-act="bodyOpen" style="margin-top:var(--sp-4)">＋ 새 인바디 입력</button>'}${form}
    <details style="margin-top:var(--sp-3)"><summary class="small">인바디 기록 목록 (${L.length})</summary><ul class="list small">${[...L].reverse().map(b => `<li><div class="item"><span>${b.date}</span>
      <span class="side">${b.weight != null ? fmt(b.weight) + 'kg' : ''} ${b.fatPct != null ? '· ' + b.fatPct + '%' : ''} <button class="btn small" data-act="bodyDel" data-date="${b.date}">삭제</button></span></div></li>`).join('')}</ul></details>
    <p class="xs muted" style="margin:var(--sp-3) 0 0">같은 조건(아침 공복 등)에서 잰 기록끼리 비교하세요.</p>
    ${srcNote('BMI·허리둘레: 대한비만학회(2022)<br>체지방률·내장지방·세포외수분비: InBody 결과지 해석<br>복부지방률: WHO<br>참고용이며 진단이 아니에요.', '판정 기준')}
  </div>`;
}
async function saveBody() {
  const date = $('#b-date').value || ymd();
  const rec = { date };
  for (const k of Object.keys(Logic.BODY_FIELDS)) { const v = num($('#b-' + k).value); if (v != null && v > 0) rec[k] = v; }
  if (Object.keys(rec).length < 2) { toast('한 가지 이상 입력해 주세요'); return; }
  await DB.put('body', rec);
  if (rec.weight) await DB.put('weight', { date, kg: Math.round(rec.weight * 10) / 10 });
  await loadAll();
  const last = S.weights[S.weights.length - 1];
  if (last && last.kg !== S.profile.weight) S.profile.weight = last.kg;
  await syncBmr();
  S.form.bodyOpen = false; S.form.btR = null; S.form.btA = S.form.btB = null; S.form.bodyView = 'res';
  toast('인바디 기록을 저장했어요');
  rerender();
}
// 가장 최근에 잰 기초대사량을 칼로리 계산에 사용
async function syncBmr() {
  const withBmr = S.body.filter(b => b.bmr);
  const v = withBmr.length ? withBmr[withBmr.length - 1].bmr : null;
  if (v) S.profile.bmrMeasured = v; else delete S.profile.bmrMeasured;
  await DB.put('profile', S.profile);
}
// 인바디 그래프·표는 js/bodytrend.js (단계 9)
function drawBodyChart() { if (typeof BodyTrend !== 'undefined') BodyTrend.draw(); }

// =========================================================
// 운동 검색 상자 (대체 운동·기록 추가에 같이 씀)
//  act: 고르면 실행할 동작 / attrs: 버튼에 붙일 data 속성 / exclude: 뺄 운동 / prefer: 먼저 보여 줄 운동
// =========================================================
const normQ = t => (t || '').toLowerCase().replace(/[\s·()\-]/g, '');
function exOptBtn(e, act, attrs) {
  return `<button class="btn ex-opt" style="margin-top:var(--sp-2);justify-content:space-between" data-act="${act}" ${attrs} data-id="${e.id}"><span>${e.name}</span><span class="small muted">${e.part} · ${EQUIP_NAME[e.equip]}</span></button>`;
}
function exSearchBox(act, attrs = '', exclude = [], prefer = []) {
  const pref = prefer.filter(id => EX[id] && !exclude.includes(id));
  return `<div class="ex-search-box" data-sact="${act}" data-sattrs="${encodeURIComponent(attrs)}" data-sex="${exclude.join(',')}">
    <input type="search" class="ex-search" placeholder="운동 검색 (예: 스쿼트, 덤벨, 가슴, 머신)" aria-label="운동 검색" style="margin-top:var(--sp-2)">
    <div class="ex-pref">${pref.length ? `<div class="small bold" style="margin-top:var(--sp-3)">추천</div>${pref.map(id => exOptBtn(EX[id], act, attrs)).join('')}` : ''}
      <details style="margin-top:var(--sp-3)"><summary class="small">전체 운동 목록 보기</summary>${EXERCISES.filter(e => !e.cardio && !exclude.includes(e.id)).map(e => exOptBtn(e, act, attrs)).join('')}</details></div>
    <div class="ex-res"></div></div>`;
}
document.addEventListener('input', e => {
  const el = e.target; if (!el.classList || !el.classList.contains('ex-search')) return;
  const box = el.closest('.ex-search-box'), q = normQ(el.value);
  const pref = box.querySelector('.ex-pref'), res = box.querySelector('.ex-res');
  if (!q) { pref.hidden = false; res.innerHTML = ''; return; }
  pref.hidden = true;
  const ex = box.dataset.sex ? box.dataset.sex.split(',') : [], attrs = decodeURIComponent(box.dataset.sattrs);
  const hit = EXERCISES.filter(x => !x.cardio && !ex.includes(x.id) && normQ(x.name + x.part + EQUIP_NAME[x.equip] + (x.yt || '') + x.id).includes(q));
  res.innerHTML = hit.length ? hit.map(x => exOptBtn(x, box.dataset.sact, attrs)).join('') : '<p class="small muted" style="margin-top:var(--sp-2)">찾는 운동이 없어요. 다른 말로 찾아보세요. (예: 스쿼트 → "스쿼트", 덤벨 운동 → "덤벨")</p>';
});

// =========================================================
// 기록에 운동 직접 추가 (건너뛴 운동을 나중에 했을 때 등)
// =========================================================
function recAddBox(sid, day, where) {
  const f = S.form.recAdd;
  const key = sid ? 's' + sid : 'd' + day;
  if (!f || f.key !== key || f.where !== where) return `<button class="btn small" data-act="recAddOpen" data-sid="${sid || ''}" data-day="${day || ''}" data-where="${where}" style="margin-top:var(--sp-2)">＋ 운동 기록 추가</button>`;
  if (!f.exId) {
    const sess = sid ? [...S.strength].filter(x => x.sessionId === sid) : [];
    const dk = sess.length ? sess[0].dayKey : null;
    const prefer = dk && Logic.DAYS[dk] ? Logic.DAYS[dk].list : [];
    return `<div class="card tight" style="background:var(--surface);margin-top:var(--sp-2)">
      <div class="card-title">어떤 운동을 했나요? <button class="btn small" data-act="recAddClose">닫기</button></div>
      <div class="small bold">유산소 · 준비운동</div>
      <div class="choice wrap2" style="margin-top:var(--sp-2)">${EXERCISES.filter(e => e.cardio).map(e => `<button data-act="recAddPick" data-id="${e.id}">${e.name}</button>`).join('')}</div>
      <div class="small bold" style="margin-top:var(--sp-3)">근력</div>
      ${exSearchBox('recAddPick', '', sess.map(x => x.exId), prefer)}</div>`;
  }
  if (EX[f.exId].cardio) {
    const ex = EX[f.exId], c = recCardioCalc(f);
    const fi = (k, label, unit, ph) => `<div class="field"><label>${label} <span class="muted">(${unit})</span></label><input type="number" inputmode="decimal" step="any" value="${f[k] ?? ''}" data-radd="${k}" placeholder="${ph}"></div>`;
    return `<div class="card tight" style="background:var(--surface);margin-top:var(--sp-2)">
      <div class="card-title">${ex.name} <button class="btn small" data-act="recAddPick" data-id="">운동 바꾸기</button></div>
      <div class="choice"><button class="${f.kind === 'warm' ? 'on' : ''}" data-act="recAddKind" data-val="warm">준비운동으로</button><button class="${f.kind !== 'warm' ? 'on' : ''}" data-act="recAddKind" data-val="cardio">유산소로</button></div>
      <div class="grid2" style="margin-top:var(--sp-3)">${fi('min', '시간', '분', '예: 10')}${ex.ctl === 'free' ? '' : (ex.ctl === 'speed' ? fi('incline', '평균 경사', '%', '0') : fi('level', '레벨', '단계', '예: 6')) + fi('km', '거리', 'km', '예: 1.2')}${fi('kcal', '칼로리', 'kcal', '기계 표시값')}</div>
      <div class="notice info slim" id="radd-calc">${c ? `칼로리 <b>약 ${kc(c.kcal)}kcal</b> <span class="muted">(${calcSrc(c)})</span>` : '시간을 넣어 주세요'}</div>
      <div class="btn-row" style="margin-top:var(--sp-2)"><button class="btn small" data-act="recAddClose">취소</button><button class="btn small primary" data-act="recAddSave">저장</button></div>
    </div>`;
  }
  const ex = EX[f.exId], weighted = Logic.isWeighted(ex), unit = Logic.prescription(ex, S.profile.level, rules()).unit;
  return `<div class="card tight" style="background:var(--surface);margin-top:var(--sp-2)">
    <div class="card-title">${ex.name} <button class="btn small" data-act="recAddPick" data-id="">운동 바꾸기</button></div>
    ${f.sets.map((x, i) => `<div class="set-edit"><span class="lb">${i + 1}세트</span>
      ${weighted ? `<input type="number" inputmode="decimal" step="any" value="${x.w}" data-radd="w" data-i="${i}" aria-label="무게"><span class="u">kg${usesBar(ex) ? ' 봉 포함' : ''}</span>` : ''}
      <input type="number" inputmode="numeric" value="${x.r}" data-radd="r" data-i="${i}" aria-label="횟수"><span class="u">${unit}</span>
      <button class="btn small" data-act="recAddSetDel" data-i="${i}" aria-label="세트 지우기">✕</button></div>`).join('')}
    <div class="btn-row" style="margin-top:var(--sp-2)"><button class="btn small" data-act="recAddSet">＋ 세트</button><button class="btn small" data-act="recAddClose">취소</button><button class="btn small primary" data-act="recAddSave">저장</button></div>
  </div>`;
}
document.addEventListener('input', e => {
  const el = e.target.closest('[data-radd]'); if (!el || !S.form.recAdd) return;
  const f = S.form.recAdd;
  if (EX[f.exId] && EX[f.exId].cardio) {
    f[el.dataset.radd] = el.value;
    const c = recCardioCalc(f), t = $('#radd-calc');
    if (t) t.innerHTML = c ? `칼로리 <b>약 ${kc(c.kcal)}kcal</b> <span class="muted">(${calcSrc(c)})</span>` : '시간을 넣어 주세요';
    return;
  }
  f.sets[+el.dataset.i][el.dataset.radd] = el.value;
});
// 직접 추가하는 유산소·준비운동 칼로리
const WARM_OF = { treadmill: 'walk', bike: 'bike', elliptical: 'elliptical', rower: 'rower' };
function recCardioCalc(f) {
  const min = num(f.min); if (!min) return null;
  const ex = EX[f.exId];
  const met = f.kind === 'warm' && WARM_OF[f.exId] ? Logic.warmupOpt(WARM_OF[f.exId]).met : Logic.cardioMET(f.exId, f.kind === 'warm' ? 'low' : 'mid', Logic.cardioDefaults(ex, 'mid'), S.profile.weight).met;
  return Object.assign({ min, km: num(f.km), level: num(f.level) }, calcCardio({ exId: f.exId, min, km: num(f.km), level: num(f.level), incline: ex.ctl === 'speed' ? num(f.incline) : null, kcalM: num(f.kcal), base: { met, src: `기본값 (MET ${met})` } }));
}
async function recAddCardioSave(f) {
  const ex = EX[f.exId], c = recCardioCalc(f);
  if (!c) { toast('시간을 입력해 주세요'); return; }
  let date, sessionId, dayKey = null, sessionMin;
  const any = f.sid ? [...S.strength, ...S.cardio].find(x => x.sessionId === f.sid) : null;
  if (any) { date = any.date; sessionId = f.sid; dayKey = any.dayKey; sessionMin = any.sessionMin; }
  else { date = new Date(f.day + 'T12:00:00').toISOString(); sessionId = Date.now(); sessionMin = Math.round(c.min); dayKey = 'CO'; }
  const common = { date, sessionId, dayKey, sessionMin, minutes: Math.round(c.min), level: c.level, km: c.km, raw: { km: c.km, level: c.level, incline: num(f.incline), kcalM: num(f.kcal), machine: (S.profile.machines || {})[f.exId] || null }, kcalSource: c.src, met: c.met, kcal: Math.round(c.kcal), net: Math.round(c.net), manual: true };
  if (f.kind === 'warm') {
    const wo = WARM_OF[f.exId] ? Logic.warmupOpt(WARM_OF[f.exId]) : { id: f.exId, name: ex.name };
    await DB.put('cardio', Object.assign(common, { exId: 'warmup', warmup: true, warmEx: wo.id, warmName: wo.name }));
  } else await DB.put('cardio', Object.assign(common, { exId: f.exId, intensity: null, avgSpeed: c.avg }));
  S.form.recAdd = null;
  await loadAll(); toast(`${f.kind === 'warm' ? '준비운동' : ex.name} 기록을 추가했어요`); rerender();
}
async function recAddSave() {
  const f = S.form.recAdd, ex = EX[f.exId], kg = S.profile.weight;
  if (ex.cardio) return recAddCardioSave(f);
  const sets = f.sets.map(x => ({ w: Math.max(0, num(x.w) || 0), r: Math.max(0, Math.round(num(x.r) || 0)) })).filter(x => x.r > 0);
  if (!sets.length) { toast('횟수를 입력해 주세요'); return; }
  let date, sessionId, dayKey = null, sessionMin;
  const minutes = Math.max(1, Math.round(sets.length * 2.5));
  const any = f.sid ? [...S.strength, ...S.cardio].find(x => x.sessionId === f.sid) : null;
  if (any) { date = any.date; sessionId = f.sid; dayKey = any.dayKey; sessionMin = any.sessionMin; }
  else { date = new Date(f.day + 'T12:00:00').toISOString(); sessionId = Date.now(); sessionMin = minutes; }
  const last = sets[sets.length - 1];
  const c = liftCalc(ex, sets, 'ok', minutes);
  const unit = Logic.prescription(ex, S.profile.level, rules()).unit;
  await DB.put('strength', Object.assign({ date, sessionId, dayKey, sessionMin, exId: ex.id, sets, unit, rating: null, calib: false, minutes, kcal: Math.round(c.kcal), net: Math.round(c.net), met: c.met, manual: true }, c.how === 'load' ? { how: 'load', vol: Math.round(c.vol) } : {}));
  // 처음 기록하는 운동이면 다음 목표를 이 기록으로 정함
  if (!S.next[ex.id]) await DB.put('next', { key: ex.id, weight: Logic.isWeighted(ex) ? last.w : 0, reps: last.r, hardStreak: 0, manual: true, updated: new Date().toISOString() });
  S.form.recAdd = null;
  await loadAll(); toast(`${ex.name} 기록을 추가했어요`); rerender();
}

// =========================================================
// 인바디 → 체지방 감량 목표·운동 강도 추천
// =========================================================
function fatPlanCard(r) {
  const f = Logic.fatPlan(r, S.profile);
  if (!f) return `<div class="notice info" style="margin-top:var(--sp-3)">체지방률을 함께 입력하면 <b>체지방을 얼마나 뺄지</b>와 <b>운동 강도</b>를 추천해 드려요.</div>`;
  const p = S.profile, freq = p.freq;
  const head = `<div class="card-title" style="margin-top:var(--sp-4)">체지방 감량 추천</div>
    <div class="kv"><span>지금 체지방</span><span><b>${f.fm}kg</b> (${f.pct}%)</span><span>제지방</span><span>${f.ffm}kg <span class="small muted">근육·뼈·수분</span></span>
      <span>표준 범위</span><span>${f.range[0]}~${f.range[1]}% (${p.sex === 'female' ? '여성' : '남성'})</span></div>`;
  if (f.mode === 'keep') return `${head}<div class="notice info">체지방률이 ${f.level === 'low' ? '낮은 편이라 더 빼지 않는 게 좋아요' : '이미 표준 범위 안이에요'}. 감량보다 <b>체중 유지 + 근육 늘리기</b>를 추천해요.
    <ul style="margin:var(--sp-1) 0 0"><li>근력 운동은 RPE 7~9(2~3회 여유)로 무게를 조금씩 올리세요.</li><li>단백질 하루 <b>${f.protein[0]}~${f.protein[1]}g</b></li></ul></div>
    ${Math.abs(p.target - p.weight) >= 0.5 ? `<button class="btn" data-act="fatApply" data-mode="keep">체중 유지 목표로 바꾸기</button>` : ''}`;
  const use = f.stage || { weeks: f.weeks, weight: f.targetW, loss: f.loss, pct: f.mid };
  const perSession = Math.round(f.activity / freq);
  const applied = Math.abs(p.target - use.weight) < 0.3 && p.weeks === use.weeks;
  return `${head}
    <div class="kv" style="margin-top:var(--sp-3)">
      <span>목표 체지방률</span><span><b>${f.mid}%</b> <span class="small muted">표준 가운데</span></span>
      <span>뺄 체지방</span><span><b>약 ${f.loss}kg</b> <span class="small muted">근육은 유지</span></span>
      <span>목표 체중</span><span><b>약 ${f.targetW}kg</b></span>
      <span>속도</span><span>주 ${f.rate}% <span class="small muted">약 ${f.weekly}kg</span></span>
      <span>기간</span><span><b>약 ${f.weeks}주</b></span></div>
    ${f.slowed ? '<p class="xs muted" style="margin:var(--sp-1) 0 0">하루 섭취가 기초대사량 아래로 가지 않게 기간을 넉넉히 잡았어요.</p>' : ''}
    ${f.stage ? `<div class="notice ${f.level === 'high' ? 'warn' : 'info'} slim"><b>먼저 1단계 12주 목표</b><br>체중 ${f.stage.weight}kg · 체지방률 약 ${f.stage.pct}% (−${f.stage.loss}kg)</div>` : ''}
    <div class="small bold" style="margin-top:var(--sp-3)">이렇게 운동하세요</div>
    <ul class="small facts" style="margin-top:var(--sp-1)">
      <li>하루 부족 칼로리 <b>약 ${kc(f.daily)}kcal</b><br><span class="muted">운동 ${rules().exerciseSharePct}% · 식단 ${100 - rules().exerciseSharePct}%</span></li>
      <li><b>근력</b> 무게는 그대로, RPE 7~9<br><span class="muted">2~3회 여유 남기기 · 근육을 지키는 핵심</span></li>
      <li><b>유산소</b> 근력 뒤 <b>${f.cardioMin}분 이상</b><br><span class="muted">걷기 포함 주 ${f.activity}분 (1회 약 ${perSession}분)</span></li>
      <li><b>단백질</b> 하루 <b>${f.protein[0]}~${f.protein[1]}g</b></li>
      <li><b>인바디</b> 4주마다 같은 조건에서<br><span class="muted">골격근량이 줄면 속도를 늦춰요</span></li>
    </ul>
    ${applied ? '<div class="notice info slim">✓ 지금 이 목표로 운동 계획이 맞춰져 있어요.</div>'
      : `<button class="btn primary" data-act="fatApply" data-mode="loss">이 목표로 운동 계획 맞추기</button>
         <p class="xs muted">누르면 목표 ${use.weight}kg · ${use.weeks}주 · 유산소 ${f.cardioMin}분 이상으로 바뀌어요.<br>지금: ${fmt(p.target)}kg · ${p.weeks}주</p>`}
    ${srcNote('감량 속도: 주당 체중 0.5~1%, 느릴수록 근육 보존 (Garthe 2011)<br>단백질: 제지방 1kg당 2.3~3.1g (Helms 2014, Murphy 2015)<br>활동량: ACSM 2009<br>참고용이며 진단이 아니에요.', '근거')}`;
}
async function fatApply(mode) {
  const r = latestBody(), f = Logic.fatPlan(r, S.profile), p = S.profile;
  if (mode === 'keep') { p.target = p.weight; p.weeks = Math.max(4, p.weeks || 12); }
  else {
    const use = f.stage || { weeks: f.weeks, weight: f.targetW };
    if (!confirm(`목표 체중 ${use.weight}kg · 기간 ${use.weeks}주 · 유산소 최소 ${f.cardioMin}분으로 바꿀까요?`)) return;
    p.target = use.weight; p.weeks = use.weeks;
    p.rules = Object.assign({}, p.rules); if ((rules().cardioMinMinutes || 0) < f.cardioMin) p.rules.cardioMinMinutes = f.cardioMin;
    p.fatGoal = { from: r.date, pct: f.stage ? f.stage.pct : f.mid, finalPct: f.mid };
  }
  await DB.put('profile', p); toast('운동 계획을 새 목표에 맞췄어요'); rerender();
}

// 코스에 운동 추가: 그날 부위에 맞는 운동을 먼저 보여 줌
function addPicker(dayKey, ids) {
  if (S.form.addFor !== dayKey) return `<button class="btn" data-act="addOpen" data-day="${dayKey}" style="margin-top:var(--sp-3)">＋ 운동 추가</button>`;
  const groups = new Set(Logic.DAYS[dayKey].list.map(id => EX[id].group));
  const cands = EXERCISES.filter(e => !e.cardio && !ids.includes(e.id));
  const home = Logic.isHome(dayKey), isFit = e => (home ? homeOk(e) : groups.has(e.group));   // 집 루틴에는 기구 없이 할 수 있는 운동 먼저
  const fit = cands.filter(isFit), other = cands.filter(e => !isFit(e));
  const btn = e => `<button class="btn" style="margin-top:var(--sp-2);justify-content:space-between" data-act="addPick" data-day="${dayKey}" data-id="${e.id}"><span>${e.name}</span><span class="small muted">${e.part} · ${EQUIP_NAME[e.equip]}</span></button>`;
  const n = (adds()[dayKey] || []).length;
  return `<div class="card tight" style="background:var(--surface-2);margin-top:var(--sp-3)">
    <div class="card-title">운동 추가 <button class="btn small" data-act="addClose">닫기</button></div>
    ${n >= 2 ? '<div class="notice warn slim">이미 2개를 추가했어요. 더 넣으면 운동 시간이 길어지고, 시간이 모자라면 유산소가 줄어들 수 있어요.</div>' : '<p class="small muted" style="margin-top:0">한두 개 추가를 권해요. 추가한 운동은 다음부터 이 날마다 함께 나와요.</p>'}
    <div class="small bold">${home ? '기구 없이 할 수 있는 운동' : '이 날 부위에 맞는 운동'}</div>${fit.map(btn).join('') || '<p class="small muted">없어요</p>'}
    <details style="margin-top:var(--sp-3)"><summary class="small">${home ? '기구가 필요한 운동' : '다른 부위 운동'} (${other.length})</summary>${other.map(btn).join('')}</details>
  </div>`;
}
async function saveAdds(fn) {
  const a = Object.assign({}, adds()); fn(a);
  S.routine.adds = a; await DB.put('routine', S.routine);
}

// =========================================================
// 성장 그래프 (운동별 무게 변화 · 부위별 주간 세트 · 주간 시간·칼로리)
// =========================================================
// =========================================================
// 달력: 운동한 날 표시 (상체 파랑 · 하체 초록 · 전신 보라 · ⚖ 체중/인바디)
// =========================================================
const dayKeyOf = iso => ymd(new Date(iso));
// 날짜별 운동 묶음 { 'YYYY-MM-DD': [{ sessionId, dayKey }] }
function sessionsByDate() {
  const map = {};
  const seen = new Set();
  [...S.strength, ...S.cardio].forEach(r => {
    if (seen.has(r.sessionId)) return; seen.add(r.sessionId);
    (map[dayKeyOf(r.date)] = map[dayKeyOf(r.date)] || []).push({ sessionId: r.sessionId, dayKey: r.dayKey });
  });
  return map;
}
function areaClass(dayKey) {
  const d = Logic.DAYS[dayKey]; if (!d) return 'c-full';
  if (d.cardioOnly) return 'c-cardio';
  const up = d.area.includes('upper'), lo = d.area.includes('lower');
  return up && lo ? 'c-full' : up ? 'c-upper' : 'c-lower';
}
// 주 목표 연속 달성 주 수 (이번 주가 아직 안 채워졌으면 지난주부터 셈)
function streakWeeks() {
  const per = {};
  const seen = new Set();
  [...S.strength, ...S.cardio].forEach(r => { if (r.extra || seen.has(r.sessionId)) return; seen.add(r.sessionId); const w = weekStartOf(new Date(r.date).getTime()); per[w] = (per[w] || 0) + 1; });
  const goal = S.profile.freq;
  let w = weekStartOf(Date.now());
  if ((per[w] || 0) < goal) w -= 7 * 86400000;
  let n = 0;
  while ((per[w] || 0) >= goal) { n++; w -= 7 * 86400000; }
  return n;
}
function calendarCard(sessionList, rowHtml) {
  const now = new Date();
  const cur = S.form.calMonth || `${now.getFullYear()}-${pad2(now.getMonth() + 1)}`;
  S.form.calMonth = cur;
  const [Y, M] = cur.split('-').map(Number);
  const first = new Date(Y, M - 1, 1), days = new Date(Y, M, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // 월요일 시작
  const byDate = sessionsByDate();
  const weighed = new Set([...S.weights.map(w => w.date), ...(S.body || []).map(b => b.date)]);
  const today = ymd();
  // 이번 달 요약
  const monthSessions = sessionList.filter(x => dayKeyOf(x.date).startsWith(cur));
  const mMin = monthSessions.reduce((a, x) => a + (x.min || 0), 0), mKcal = monthSessions.reduce((a, x) => a + x.kcal, 0);
  const daysTrained = new Set(monthSessions.map(x => dayKeyOf(x.date))).size;
  const streak = streakWeeks();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="d empty"></span>');
  for (let d = 1; d <= days; d++) {
    const key = `${cur}-${pad2(d)}`;
    const ss = byDate[key] || [];
    const dow = (lead + d - 1) % 7, hol = Logic.HOLIDAYS[key];
    const cls = ['d', hol || dow === 6 ? 'sun' : dow === 5 ? 'sat' : '', key === today ? 'today' : '', key === S.form.calDay ? 'sel' : '', ss.length ? 'has' : '', key > today ? 'future' : ''].join(' ');
    cells.push(`<button class="${cls}" data-act="calDay" data-val="${key}" aria-label="${M}월 ${d}일${hol ? ' ' + hol : ''}${ss.length ? ' 운동함' : ''}"${hol ? ` title="${hol}"` : ''}>
      <span class="n">${d}</span><span class="marks">${ss.slice(0, 3).map(x => `<i class="dot ${areaClass(x.dayKey)}"></i>`).join('')}${weighed.has(key) ? '<i class="scale">⚖</i>' : ''}</span></button>`);
  }
  // 고른 날 기록
  let detail = '';
  const sel = S.form.calDay;
  if (sel && sel.startsWith(cur)) {
    const daySess = sessionList.filter(x => dayKeyOf(x.date) === sel);
    const w = S.weights.find(x => x.date === sel), b = (S.body || []).find(x => x.date === sel);
    const dd = new Date(sel + 'T00:00:00');
    detail = `<div class="cal-detail">
      <div class="card-title" style="margin-bottom:var(--sp-2)">${korDate(dd)}${Logic.HOLIDAYS[sel] ? ` <span class="hol-name">${Logic.HOLIDAYS[sel]}</span>` : ''} <button class="btn small" data-act="calDay" data-val="">닫기</button></div>
      ${w || b ? `<p class="small" style="margin-top:0">⚖ ${w ? `체중 <b>${fmt(w.kg)}kg</b>` : ''}${b && b.fatPct != null ? ` · 체지방률 <b>${b.fatPct}%</b>` : ''}${b && b.smm != null ? ` · 골격근량 <b>${b.smm}kg</b>` : ''}</p>` : ''}
      ${daySess.length ? daySess.map(x => `<div class="card tight" style="background:var(--surface);margin-bottom:var(--sp-2)">
          <div class="row between small"><b>${Logic.DAYS[x.dayKey] ? Logic.DAYS[x.dayKey].name : '운동'}</b><span class="muted">${x.min}분 · 약 ${kc(x.kcal)}kcal</span></div>
          <ul class="list small" style="margin-top:var(--sp-2)">${x.rows.map(r => `<li>${recordRow(r, rowHtml)}</li>`).join('')}</ul>
          ${recAddBox(x.id, null, 'cal')}</div>`).join('')
        : `<p class="small muted" style="margin:0">${sel > today ? '아직 오지 않은 날이에요.' : '이 날은 운동 기록이 없어요.'}</p>${sel <= today ? recAddBox(null, sel, 'cal') : ''}`}
    </div>`;
  }
  return `<div class="card">
    <div class="card-title"><button class="btn small" data-act="calMove" data-d="-1" aria-label="지난달">‹</button>
      <span>${Y}년 ${M}월</span><button class="btn small" data-act="calMove" data-d="1" aria-label="다음 달">›</button></div>
    <div class="grid3" style="margin-bottom:var(--sp-3)">
      <div class="stat"><div class="label">운동한 날</div><div class="value">${daysTrained}<small>일</small></div></div>
      <div class="stat"><div class="label">운동 시간</div><div class="value">${Math.floor(mMin / 60) ? Math.floor(mMin / 60) + '<small>시간 </small>' : ''}${mMin % 60}<small>분</small></div></div>
      <div class="stat"><div class="label">총 소모</div><div class="value">${kc(mKcal)}<small>kcal</small></div></div>
    </div>
    ${streak > 0 ? `<div class="notice info slim" style="margin-top:0"><b>${streak}주 연속</b> 주 ${S.profile.freq}회 목표를 달성했어요!</div>` : ''}
    <div class="cal-head">${'월화수목금토일'.split('').map((x, i) => `<span class="${i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${x}</span>`).join('')}</div>
    <div class="cal">${cells.join('')}</div>
    <div class="legend" style="margin-top:var(--sp-2)"><span><i class="dot c-upper"></i>상체</span><span><i class="dot c-lower"></i>하체</span><span><i class="dot c-full"></i>전신</span><span><i class="dot c-cardio"></i>유산소만</span><span>⚖ 체중·인바디</span></div>
    ${detail}
  </div>`;
}
// 홈: 이번 주 월~일 칸
function weekStrip() {
  const start = weekStartOf(Date.now()), byDate = sessionsByDate(), today = ymd();
  return `<div class="week-strip">${'월화수목금토일'.split('').map((name, i) => {
    const key = ymd(new Date(start + i * 86400000)), ss = byDate[key] || [];
    const dc = Logic.HOLIDAYS[key] || i === 6 ? 'sun' : i === 5 ? 'sat' : '';
    return `<div class="wd ${dc} ${key === today ? 'today' : ''} ${ss.length ? 'has' : ''}"><span class="nm">${name}</span>
      <span class="ck">${ss.length ? `<i class="dot ${areaClass(ss[0].dayKey)}"></i>` : ''}</span></div>`;
  }).join('')}</div>`;
}

const weekStartOf = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return d.getTime(); };
function growthCard() {
  if (!S.strength.length && !S.cardio.length) return `<div class="card"><div class="card-title">성장 그래프</div><div class="empty small">운동을 기록하면 무게 변화와 부위별 운동량이 여기 그래프로 나와요.</div></div>`;
  const tab = S.form.gTab || 'ex';
  const tabs = [['ex', '운동별 무게'], ['region', '부위별 세트'], ['week', '주간 기록']];
  let body = '';
  if (tab === 'ex') {
    const exIds = [...new Set(S.strength.map(r => r.exId))].filter(id => EX[id]);
    if (!S.form.gEx || !exIds.includes(S.form.gEx)) S.form.gEx = exIds[0];
    body = `<select id="g-ex" style="margin-top:var(--sp-3)">${exIds.map(id => `<option value="${id}" ${id === S.form.gEx ? 'selected' : ''}>${EX[id].name}</option>`).join('')}</select>
      <div class="chart-box" style="margin-top:var(--sp-3)"><canvas id="chart-growth"></canvas></div>
      <p class="xs muted" style="margin-bottom:0">막대: 그날 총 운동량(무게×횟수, 맨손은 총 횟수) · 선: 그날 가장 무거운 무게</p>`;
  } else if (tab === 'region') {
    const wk = S.form.gWeek || 0; // 0 이번 주, 1 지난주
    const start = weekStartOf(Date.now()) - wk * 7 * 86400000, end = start + 7 * 86400000;
    const recs = S.strength.filter(r => { const t = new Date(r.date).getTime(); return t >= start && t < end; });
    const v = Logic.setsByRegion(recs.map(r => ({ exId: r.exId, sets: r.sets.length })));
    const plan = Logic.weekVolume(S.profile.freq, S.profile.level, rules(), subs(), adds());
    body = `<div class="choice" style="margin-top:var(--sp-3)"><button class="${wk === 0 ? 'on' : ''}" data-act="gWeek" data-val="0">이번 주</button><button class="${wk === 1 ? 'on' : ''}" data-act="gWeek" data-val="1">지난주</button></div>
      ${Object.entries(v).map(([name, n]) => {
        const lv = n >= 10 && n <= 20 ? 'good' : n > 20 ? 'caution' : n > 0 ? 'caution' : 'none';
        return `<div style="margin-top:var(--sp-3)"><div class="row between small"><span class="bold">${name}</span><span><b class="lv-${lv}">${n}세트</b> <span class="muted">/ 계획 ${plan[name]}</span></span></div>
          <div class="bar"><span style="width:${Math.min(100, n / 20 * 100)}%;background:var(--${lv === 'good' ? 'good' : lv === 'caution' ? 'caution' : 'line'})"></span></div></div>`;
      }).join('')}
      <p class="xs muted" style="margin-bottom:0">근육이 크려면 부위마다 주 10~20세트가 권장돼요(초보는 그보다 적어도 충분히 늘어요). 운동의 '주로 쓰는 근육' 기준으로 셌어요.</p>`;
  } else {
    body = `<div class="chart-box" style="margin-top:var(--sp-3)"><canvas id="chart-week"></canvas></div>
      <p class="xs muted" style="margin-bottom:0">최근 8주 · 막대: 운동 시간(분) · 선: 순소모 칼로리</p>`;
  }
  return `<div class="card"><div class="card-title">성장 그래프</div>
    <div class="choice wrap3">${tabs.map(([k, n]) => `<button class="${tab === k ? 'on' : ''}" data-act="gTab" data-val="${k}">${n}</button>`).join('')}</div>${body}</div>`;
}
function drawGrowth() {
  if (!window.Chart) return;
  const text = cssVar('--text-muted'), line = cssVar('--line'), primary = cssVar('--primary'), success = cssVar('--success');
  ['growth', 'week'].forEach(k => { if (S.charts[k]) { S.charts[k].destroy(); delete S.charts[k]; } });
  const axes = (y2) => Object.assign({ x: { ticks: { color: text, maxTicksLimit: 6 }, grid: { color: line } }, y: { ticks: { color: text }, grid: { color: line }, position: 'left' } },
    y2 ? { y2: { ticks: { color: text }, grid: { display: false }, position: 'right' } } : {});
  const cv = document.getElementById('chart-growth');
  if (cv && S.form.gEx) {
    const ex = EX[S.form.gEx], weighted = Logic.isWeighted(ex);
    const rows = S.strength.filter(r => r.exId === S.form.gEx).sort((a, b) => a.date.localeCompare(b.date));
    S.charts.growth = new Chart(cv, { data: { labels: rows.map(r => r.date.slice(5, 10).replace('-', '/')), datasets: [
      { type: 'bar', label: weighted ? '총 운동량(kg)' : '총 횟수', data: rows.map(r => r.sets.reduce((a, x) => a + (weighted ? x.w * x.r : x.r), 0)), backgroundColor: success + '88', yAxisID: 'y' },
      ...(weighted ? [{ type: 'line', label: '최고 무게(kg)', data: rows.map(r => Math.max(...r.sets.map(x => x.w))), borderColor: primary, backgroundColor: primary, tension: 0.3, pointRadius: 4, borderWidth: 3, yAxisID: 'y2' }] : []),
    ] }, options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { labels: { color: text, boxWidth: 12 } } }, scales: axes(weighted) } });
  }
  const cw = document.getElementById('chart-week');
  if (cw) {
    const now = weekStartOf(Date.now()), weeks = Array.from({ length: 8 }, (_, i) => now - (7 - i) * 7 * 86400000);
    const all = [...S.strength, ...S.cardio];
    const agg = weeks.map(w => {
      const rs = all.filter(r => { const t = new Date(r.date).getTime(); return t >= w && t < w + 7 * 86400000; });
      const sess = {}; rs.forEach(r => { sess[r.sessionId] = r.sessionMin || 0; });
      return { min: Object.values(sess).reduce((a, b) => a + b, 0), net: rs.reduce((a, r) => a + (r.net || 0), 0) };
    });
    S.charts.week = new Chart(cw, { data: { labels: weeks.map(w => { const d = new Date(w); return `${d.getMonth() + 1}/${d.getDate()}~`; }), datasets: [
      { type: 'bar', label: '운동 시간(분)', data: agg.map(a => a.min), backgroundColor: primary + '99', yAxisID: 'y' },
      { type: 'line', label: '순소모(kcal)', data: agg.map(a => Math.round(a.net)), borderColor: success, backgroundColor: success, tension: 0.3, pointRadius: 3, borderWidth: 3, yAxisID: 'y2' },
    ] }, options: { responsive: true, maintainAspectRatio: false, animation: false, plugins: { legend: { labels: { color: text, boxWidth: 12 } } }, scales: axes(true) } });
  }
}
document.addEventListener('change', e => { if (e.target.id === 'g-ex') { S.form.gEx = e.target.value; rerender(); } });

// =========================================================
// 지난 운동 기록 고치기·지우기
// =========================================================
function recordRow(r, rowHtml) {
  const ex = EX[r.exId];
  const store = r.warmup || (ex && ex.cardio) ? 'cardio' : 'strength';
  const e = S.form.recEdit && S.form.recEdit.id === r.id && S.form.recEdit.store === store ? S.form.recEdit : null;
  if (e && store === 'strength') {
    const weighted = Logic.isWeighted(ex);
    return `<div class="small bold">${ex.name} 고치기</div>
      ${e.sets.map((x, i) => `<div class="set-edit"><span class="lb">${i + 1}세트</span>
        ${weighted ? `<input type="number" inputmode="decimal" step="any" value="${x.w}" data-rec="w" data-i="${i}" aria-label="무게"><span class="u">kg${usesBar(ex) ? ' 봉 포함' : ''}</span>` : ''}
        <input type="number" inputmode="numeric" value="${x.r}" data-rec="r" data-i="${i}" aria-label="횟수"><span class="u">${r.unit || '회'}</span>
        <button class="btn small" data-act="recSetDel" data-i="${i}" aria-label="세트 지우기">✕</button></div>`).join('')}
      <div class="btn-row" style="margin-top:var(--sp-2)"><button class="btn small" data-act="recSetAdd">＋ 세트</button><button class="btn small" data-act="recCancel">취소</button><button class="btn small primary" data-act="recSave">저장</button></div>`;
  }
  if (e && store === 'cardio') {
    const f = (k, label, unit, v) => `<div class="field"><label>${label} <span class="muted">(${unit})</span></label><input type="number" inputmode="decimal" step="any" value="${v ?? ''}" data-rec="${k}"></div>`;
    return `<div class="small bold">${r.warmup ? `준비운동${r.warmName ? ` · ${r.warmName}` : ''}` : ex.name} 고치기</div>
      <div class="grid2">${f('min', '시간', '분', e.minutes)}${f('level', '레벨', '단계', e.level)}${f('km', '거리', 'km', e.km)}${f('kcal', '칼로리', 'kcal · 기계 표시값', e.kcal)}</div>
      <p class="xs muted" style="margin-top:0">칼로리를 비우면 시간으로 다시 계산해요.</p>
      <div class="btn-row"><button class="btn small" data-act="recCancel">취소</button><button class="btn small primary" data-act="recSave">저장</button></div>`;
  }
  return `${rowHtml(r)}<div class="row" style="gap:6px;margin-top:6px;justify-content:flex-end">
    <button class="btn small" data-act="recEdit" data-id="${r.id}" data-store="${store}">고치기</button>
    <button class="btn small" data-act="recDel" data-id="${r.id}" data-store="${store}">지우기</button></div>`;
}

async function revertSub(orig) {
  const sb = subs();
  const cur = sb[orig];
  delete sb[orig];
  S.routine.subs = sb;
  await DB.put('routine', S.routine);
  toast(`${EX[cur].name} → ${EX[orig].name}(으)로 되돌렸어요`);
  rerender();
}

// =========================================================
// 4. 운동 진행 (+ 5. 휴식 타이머)
// =========================================================
// 매일 복근·플랭크 목표 설명
function dailyRuleText(it) {
  const d = Logic.DAILY[it.exId], u = it.presc.unit;
  return `오늘 목표 <b>${it.presc.sets}세트 × ${it.presc.lo}${u}</b> · ${d.step ? `${it.presc.sets > 1 ? '모든 세트를 ' : ''}채우면 다음번 +${d.step}${u}, 못 채우면 같은 목표` : '매번 같은 횟수'}`;
}
function makeItem(exId, setsCount, daily = null) {
  const ex = EX[exId], R = rules();
  if (daily) { // 매일 복근·플랭크: 목표는 따로 관리 (코스에 같은 운동이 있어도 섞이지 않게)
    const presc = Logic.dailyPresc(ex, S.profile.level, R, Logic.dailyTarget(exId, S.next));
    return { exId, daily, presc, calib: false, sets: Array.from({ length: setsCount || presc.sets }, () => ({ w: 0, r: presc.lo, done: false })), rating: null, startedAt: null, endedAt: null, applyDrop: false, found: null };
  }
  const presc = Logic.prescription(ex, S.profile.level, R);
  const rec = S.next[exId];
  const calib = !rec;
  const bar = barOfEx(ex);
  const w = Math.max(calib ? ex.start : rec.weight, bar);   // 봉보다 가벼울 수는 없음
  const r = calib ? presc.lo : rec.reps;
  const n = setsCount || presc.sets;
  return { exId, presc, calib, sets: Array.from({ length: n }, () => Object.assign({ w, r, done: false }, bar ? { bar } : {})), rating: null, startedAt: null, endedAt: null, applyDrop: false, found: null };
}
function startWorkout() {
  unlockAudio(); askNotify();
  const t = planToday();
  S.workout = { id: Date.now(), start: Date.now(), dayKey: t.dayKey, phase: 'warmup', warm: { start: null, minutes: 0, ex: Logic.isHome(t.dayKey) ? 'calis' : Logic.warmupOpt(S.profile.warmPref).id }, items: t.items.map(it => makeItem(it.id, it.sets, it.daily)), idx: 0, cardio: null, showAlt: false, targetNet: t.targetNet, absTurn: absTurn() };
  saveDraft();
  go('workout');
}
// 쉬는 날 플랭크만 (준비운동·유산소 없이, 루틴 차례는 그대로)
function startPlank() {
  unlockAudio(); askNotify();
  S.workout = { id: Date.now(), start: Date.now(), dayKey: 'PK', plankOnly: true, phase: 'strength', warm: { start: null, minutes: 0 }, items: [makeItem('plank', 1, '플랭크')], idx: 0, cardio: null, showAlt: false, targetNet: null };
  saveDraft();
  go('workout');
}
// 준비운동 다음: 근력이 없으면(유산소만) 바로 유산소
function afterWarm() {
  const w = S.workout;
  w.phase = w.items.length ? 'strength' : 'cardio';
  saveDraft(); go(w.phase === 'cardio' ? 'cardio' : 'workout');
}
const curItem = () => S.workout.items[S.workout.idx];
// 지금까지 나아간 운동 위치(앞 운동을 고치러 가도 기억)
const frontIdx = () => Math.max(S.workout.far || 0, S.workout.idx);
const isRevisit = () => !!S.workout.returnPhase || S.workout.idx < (S.workout.far || 0);
function exListCard() {
  const w = S.workout, far = frontIdx();
  return `<div class="card tight" style="margin-top:var(--sp-3)"><div class="card-title">오늘 운동 목록</div>
    <p class="xs muted" style="margin-top:0">눌러서 앞 운동으로 돌아가 횟수·무게를 고치거나 세트를 더할 수 있어요.</p>
    ${w.items.map((it, i) => {
      const ex = EX[it.exId], done = it.sets.filter(x => x.done);
      const st = i === w.idx ? '<span class="tag primary">지금</span>'
        : done.length ? `<span class="tag">${done.length}세트 완료</span>`
        : i < far || (w.returnPhase && i <= far) ? '<span class="tag">건너뜀</span>' : '<span class="small muted">남음</span>';
      return `<button class="btn" style="margin-top:var(--sp-2);justify-content:space-between" data-act="jumpEx" data-i="${i}" ${i === w.idx ? 'disabled' : ''}>
        <span style="text-align:left">${i + 1}. ${ex.name}${done.length ? `<br><span class="xs muted">${done.map(x => setLabel(ex, x, it.presc.unit)).join(', ')}</span>` : ''}</span>${st}</button>`;
    }).join('')}</div>`;
}
function jumpEx(i) {
  const w = S.workout;
  if (S.rest) { S.rest.min = true; $('#ovl-rest').classList.remove('active'); }   // 휴식은 계속 · 끝나면 어느 화면이든 알람
  w.far = frontIdx();
  if (w.phase !== 'strength') { w.returnPhase = w.phase; w.phase = 'strength'; }
  w.idx = i; w.showList = false; w.showAlt = false;
  const it = curItem(); it.editSet = null;
  saveDraft(); go('workout'); window.scrollTo(0, 0);
}
function backToFront() {
  const w = S.workout;
  curItem().editSet = null; w.showList = false; w.showAlt = false;
  if (w.returnPhase) { w.phase = w.returnPhase; w.returnPhase = null; w.idx = w.far || w.idx; saveDraft(); go(w.phase === 'cardio' ? 'cardio' : 'summary'); return; }
  w.idx = frontIdx(); saveDraft(); go('workout'); window.scrollTo(0, 0);
}

RENDER.workout = () => {
  const w = S.workout;
  if (!w) return go('home');
  if (w.phase === 'cardio') return go('cardio');
  if (w.phase === 'done') return go('summary');
  if (w.phase === 'strength' && !w.items.length) { w.phase = 'cardio'; saveDraft(); return go('cardio'); }
  const d = Logic.DAYS[w.dayKey];
  const head = `<div class="row between"><span class="eyebrow">${d.name}</span><span class="row" style="gap:6px">${w.phase === 'strength' ? `<button class="btn small" data-act="exList">${w.showList ? '목록 닫기' : '운동 목록'}</button>` : ''}<button class="btn small" data-act="endEarly">운동 끝내기</button></span></div>
    ${w.phase === 'strength' && S.rest && S.rest.min ? `<div class="rest-mini"><span>휴식 중 <b id="rest-mini-t">${mmss((S.rest.end - Date.now()) / 1000)}</b></span>
      <span class="row" style="gap:6px"><button class="btn small" data-act="restSkip">휴식 끝</button><button class="btn small primary" data-act="restMax">휴식 화면</button></span></div>` : ''}
    ${w.phase === 'strength' && w.showList ? exListCard() : ''}
    ${w.phase === 'strength' && isRevisit() ? `<div class="notice info slim" style="display:flex;justify-content:space-between;align-items:center;gap:8px"><span>앞에서 한 운동을 고치는 중이에요.</span><button class="btn small primary" data-act="backToFront">${w.returnPhase ? (w.returnPhase === 'cardio' ? '유산소로 돌아가기' : '요약으로 돌아가기') : '하던 운동으로'}</button></div>` : ''}`;

  if (w.phase === 'warmup') {
    const wo = Logic.warmupOpt(w.warm.ex), wr0 = w.warm.res || (w.warm.res = {});
    const winp = (k, label, unit, ph) => `<div class="field"><label for="wr-${k}">${label} <span class="muted">(${unit})</span></label>
      <input id="wr-${k}" type="number" inputmode="decimal" step="any" data-wres="${k}" value="${wr0[k] ?? ''}" placeholder="${ph}"></div>`;
    $('#scr-workout').innerHTML = `${head}
      <h1>준비운동</h1>
      <div class="card">
        <p style="margin-top:0">가벼운 유산소 <b>5~10분</b>으로 몸을 데워요. 무엇을 하는지 고르면 칼로리를 계산해요.</p>
        <div class="choice wrap2">${Logic.WARMUP_OPTIONS.map(o => `<button class="${o.id === wo.id ? 'on' : ''}" data-act="warmEx" data-val="${o.id}">${o.name}</button>`).join('')}</div>
        <p class="xs muted" style="margin:var(--sp-2) 0 0">${wo.note} · MET ${wo.met} · 5분이면 약 ${kc(Logic.kcal(wo.met, S.profile.weight, 5))}kcal</p>
        <div class="timer" id="warm-timer">${w.warm.start ? mmss((Date.now() - w.warm.start) / 1000) : '0:00'}</div>
        ${w.warm.start ? '' : '<button class="btn" data-act="warmStart">타이머 시작</button>'}
        <p class="xs muted center" style="margin-bottom:0">5분이 되면 알려 드려요. 타이머 없이 완료하면 5분으로 기록돼요.</p>
      </div>
      <div class="card">
        <div class="card-title">기계에 나온 값 <span class="side">아는 것만</span></div>
        <div class="grid2">
          ${winp('min', '시간', '분', w.warm.start ? '타이머 시간' : '5')}
          ${wo.id === 'walk' ? winp('incline', '평균 경사', '%', '0') : wo.id === 'calis' ? '' : winp('level', '레벨', '단계', '예: 5')}
          ${wo.id === 'calis' ? '' : winp('km', '거리', 'km', '예: 0.8')}
          ${winp('kcal', '칼로리', 'kcal', '기계 표시값')}
        </div>
        <div class="notice info slim" id="w-calc">${warmCalcText(w)}</div>
      </div>
      ${actionBar('<button class="btn" data-act="warmSkip">건너뛰기</button><button class="btn primary big" data-act="warmDone">준비운동 완료</button>')}`;
    return;
  }

  const it = curItem();
  if (!it.startedAt) { it.startedAt = Date.now(); saveDraft(); }
  const ex = EX[it.exId];
  const R = rules();
  const inc = Logic.increment(ex, R);
  const unit = it.presc.unit;
  const curSet = it.sets.findIndex(s => !s.done);
  const weighted = Logic.isWeighted(ex);
  const rec = it.daily ? { weight: 0, reps: it.presc.lo } : S.next[it.exId];
  const rangeTxt = it.presc.lo === it.presc.hi ? `${it.presc.lo}` : `${it.presc.lo}~${it.presc.hi}`;

  const setRows = it.sets.map((s, i) => {
    if (s.done && it.editSet === i) return `<div class="set-row current">
      <div class="head"><b>${i + 1}세트 고치기</b><span><button class="btn small" data-act="doneDel" data-i="${i}">세트 지우기</button> <button class="btn small primary" data-act="editSet" data-i="">완료</button></span></div>
      ${weighted ? (s.bar ? ctlRow(`원판 <span class="xs muted">총 ${fmt(s.w)}kg</span>`, stepper('doneW', fmt(s.w - s.bar), 'kg', `data-i="${i}"`, 'inDoneP')) : ctlRow(ex.assist ? '보조 무게' : '중량', stepper('doneW', fmt(s.w), 'kg', `data-i="${i}"`, 'inDoneW'))) : ''}
      ${ctlRow(unit === '초' ? '시간' : '횟수', stepper('doneR', s.r, unit, `data-i="${i}" data-step="${it.presc.repStep}"`, 'inDoneR'))}
    </div>`;
    if (s.done) return `<div class="set-row done"><div class="head"><b>${i + 1}세트</b><span>${setLabel(ex, s, unit)} ✓ <button class="btn small" data-act="editSet" data-i="${i}" style="margin-left:6px">고치기</button></span></div></div>`;
    if (i !== curSet) return `<div class="set-row"><div class="head"><b>${i + 1}세트</b><span>${setLabel(ex, s, unit)}</span></div></div>`;
    const recTxt = setLabel(ex, { w: it.calib ? ex.start : (rec ? rec.weight : s.w), r: it.calib ? it.presc.lo : (rec ? rec.reps : s.r), bar: s.bar }, unit);
    return `<div class="set-row current">
      <div class="head"><b>${i + 1}세트 · 지금</b><span>추천 ${recTxt}</span></div>
      ${weighted ? (s.bar ? ctlRow(`원판 <span class="xs muted">양쪽 합 · 총 ${fmt(s.w)}kg</span>`, stepper('setW', fmt(s.w - s.bar), 'kg', `data-i="${i}"`, 'inSetP')) : ctlRow(ex.assist ? '보조 무게' : '중량', stepper('setW', fmt(s.w), 'kg', `data-i="${i}"`, 'inSetW'))) : ''}
      ${unit === '초' ? stopwatchHtml(it, i) : ''}
      ${ctlRow(unit === '초' ? '시간' : '횟수', stepper('setR', s.r, unit, `data-i="${i}" data-step="${it.presc.repStep}"`, 'inSetR'))}
    </div>`;
  }).join('');

  // 집에서는 기구 없이 할 수 있는 운동만 먼저 보여 줌 (다른 운동은 검색으로)
  const altIds = d.home ? [...new Set([...ex.alts, ...EXERCISES.filter(e => e.group === ex.group).map(e => e.id)])].filter(a => a !== ex.id && homeOk(EX[a])) : ex.alts;
  const alts = altIds.filter(a => !w.items.some(x => x.exId === a));
  $('#scr-workout').innerHTML = `${head}
    <div class="row between" style="margin-top:var(--sp-3)"><span class="tag ${it.daily ? 'success' : ''}">${it.daily ? `매일 · ${it.daily}` : '근력'} ${w.idx + 1} / ${w.items.length}</span><span class="small muted">${ex.part} · ${EQUIP_NAME[ex.equip]}</span></div>
    <div class="row between ex-head"><h1>${ex.name}</h1><span class="xs muted">${it.presc.sets}세트 × ${rangeTxt}${unit}${it.presc.sets > 1 ? `<br>휴식 ${it.presc.rest}초` : ''}</span></div>
    ${POSE.view(ex.id)}
    ${it.calib ? `<details class="notice warn fold"><summary>처음 하는 운동 · 기준 ${weighted ? '중량' : '횟수'} 찾기</summary><div>${weighted
      ? `가벼운 무게(${ex.equip === 'barbell' ? '빈 봉' : '가장 가벼운 무게'})부터 세트마다 조금씩 올려 보세요. 목표 ${it.presc.lo}${unit}를 <b>2~3회 여유 있게</b> 할 수 있는 무게를 찾으면 돼요.`
      : d.home ? '<b>2~3회 더 할 수 있을 때까지</b> 하고 실제 횟수를 기록하세요. 그 횟수가 다음부터의 기준이 돼요.'
      : '편하게 할 수 있는 만큼 하고 실제 횟수를 기록하세요. 그 횟수가 다음부터의 기준이 돼요.'}</div></details>` : ''}
    ${it.daily ? `<div class="notice info slim">${dailyRuleText(it)}</div>` : ''}
    ${usesBar(ex) && !it.daily ? barPicker(it) : ''}
    ${setRows}
    <p class="xs muted center" style="margin:var(--sp-3) 0 0">운동 중 통증이 생기면 즉시 중단하세요.</p>
    <div class="btn-row" style="margin-top:var(--sp-3)"><button class="btn" data-act="addSet">＋ 세트 추가</button>${it.daily ? '' : '<button class="btn" data-act="toggleAlt">대체 운동</button>'}</div>
    ${w.showAlt ? `<div class="card" style="margin-top:var(--sp-3)"><div class="card-title">대체 운동 고르기</div>
      <div class="choice"><button class="${w.altKeep !== false ? 'on' : ''}" data-act="altKeep" data-val="1">다음에도 이 운동으로</button><button class="${w.altKeep === false ? 'on' : ''}" data-act="altKeep" data-val="0">오늘만 바꾸기</button></div>
      <p class="xs muted" style="margin:var(--sp-2) 0 0">${w.altKeep === false ? '오늘만 바뀌고 다음 번엔 원래 운동이 나와요.' : '루틴이 바뀌어 다음 번에도 이 운동으로 추천해요. 루틴 화면에서 되돌릴 수 있어요.'}</p>
      ${exSearchBox('substitute', '', w.items.map(x => x.exId), alts)}
    </div>` : ''}
    ${it.sets.some(s => s.done) ? '' : '<button class="btn ghost" data-act="skipEx" style="margin-top:var(--sp-2)">이 운동 건너뛰기</button>'}
    ${actionBar(curSet >= 0 ? `<button class="btn success big" data-act="setDone">${curSet + 1}세트 완료</button>` : '<button class="btn primary big" data-act="toEval">평가하기</button>')}`;
  POSE.mount($('#scr-workout'));
};

// 세트 무게·횟수 바꾸기 (지금 세트와 남은 세트에 같이 적용)
//  무게 +/−: 덤벨 20kg까지 1kg, 넘으면 2.5kg / 바벨 2.5kg / 머신 한 칸
function setSetValue(field, i, v) {
  const it = curItem();
  v = field === 'w' ? Math.max(0, Math.round(v * 10) / 10) : Math.max(1, Math.round(v));
  for (let k = i; k < it.sets.length; k++) if (!it.sets[k].done) it.sets[k][field] = v;
  saveDraft(); rerender();
}
// 봉 종류·무게를 바꾸면 아직 안 한 세트는: 봉끼리 바꾸면 원판 그대로(전체 무게 다시 계산),
//  '전체 무게로'와 오갈 때는 전체 무게 그대로
function rebar(it, newBar) {
  it.sets.forEach(x => {
    if (x.done) return;
    if (!newBar) { delete x.bar; return; }
    x.w = x.bar ? Math.round((Math.max(0, x.w - x.bar) + newBar) * 10) / 10 : Math.max(x.w, newBar);
    x.bar = newBar;
  });
}
async function setBarType(type) {
  const it = curItem(), ex = EX[it.exId], p = S.profile;
  p.barOf = Object.assign({}, p.barOf, { [ex.id]: type });
  await DB.put('profile', p);
  rebar(it, barKgOf(type)); saveDraft(); rerender();
}
async function setBarKg(kg) {
  const it = curItem(), ex = EX[it.exId], type = barType(ex), p = S.profile;
  if (type === 'none') return;
  p.barKg = Object.assign({}, p.barKg, { [type]: kg });
  await DB.put('profile', p);
  rebar(it, kg); saveDraft(); rerender();
}
function barPicker(it) {
  const ex = EX[it.exId], cur = barType(ex), kg = barKgOf(cur);
  return `<div class="card tight" style="margin-top:var(--sp-3)">
    <div class="row between"><span class="small bold">봉</span><span class="xs muted">${BAR_TYPES[cur].note}</span></div>
    <div class="choice wrap2" style="margin-top:var(--sp-2)">${Object.entries(BAR_TYPES).map(([k, b]) => `<button class="${k === cur ? 'on' : ''}" data-act="barType" data-val="${k}">${b.name}${k === 'none' ? '' : ` ${fmt(barKgOf(k))}kg`}</button>`).join('')}</div>
    ${cur !== 'none' ? ctlRow('봉 무게', stepper('barKg', fmt(kg), 'kg', '', 'inBarKg')) : ''}
    <p class="xs muted" style="margin:var(--sp-2) 0 0">${cur === 'none' ? '봉을 포함한 전체 무게를 넣어요.' : '세트에는 끼운 원판(양쪽 합)만 넣으세요. 봉 무게를 더해 기록해요.'}</p>
  </div>`;
}
function adjustSet(field, i, d, step) {
  const it = curItem(), s = it.sets[i];
  if (field === 'w') setSetValue('w', i, Math.max(s.bar || 0, Logic.weightStep(EX[it.exId], s.w, d, rules())));
  else setSetValue('r', i, s.r + d * step);
}

// 초 단위 운동(플랭크 등) 스톱워치: 시작 누르면 3초 준비 → 시간 재기, 목표 도달 시 진동·소리, 멈추면 기록에 넣음
const SW_READY = 3000;
const swOf = (it, i) => (it.sw && it.sw.set === i ? it.sw : null);
function swElapsed(sw) { return sw ? sw.acc + (sw.start ? Math.max(0, Date.now() - sw.start) : 0) : 0; }
function stopwatchHtml(it, i) {
  const sw = swOf(it, i), run = !!(sw && sw.start), el = swElapsed(sw) / 1000;
  const ready = run && Date.now() < sw.start;
  const target = it.presc.lo;
  const btns = run ? '<button class="btn primary big" data-act="swStop">멈추고 기록</button>'
    : el > 0 ? '<button class="btn" data-act="swReset">다시</button><button class="btn primary" data-act="swStart">계속</button>'
    : '<button class="btn primary big" data-act="swStart">스톱워치 시작</button>';
  return `<div class="center" style="margin:var(--sp-2) 0">
    <div class="timer" id="sw-timer" style="${el >= target ? 'color:var(--success)' : ''}">${ready ? `준비 ${Math.ceil((sw.start - Date.now()) / 1000)}` : mmss(el)}</div>
    <p class="xs muted" id="sw-note" style="margin:0 0 var(--sp-2)">${el >= target ? `목표 ${target}초 달성! 버틸 수 있으면 계속 버텨도 돼요` : `목표 ${target}초 · 시작을 누르면 3초 뒤부터 재요`}</p>
    <div class="btn-row">${btns}</div></div>`;
}
function swStart() {
  unlockAudio();
  const it = curItem(), i = it.sets.findIndex(s => !s.done);
  if (i < 0) return;
  const sw = swOf(it, i) || { set: i, acc: 0, alerted: false };
  sw.start = Date.now() + (sw.acc ? 0 : SW_READY);
  it.sw = sw; saveDraft(); rerender();
}
function swStop(render = true) {
  const it = curItem(), sw = it.sw;
  if (!sw || !sw.start) return;
  if (Date.now() >= sw.start) sw.acc += Date.now() - sw.start;
  sw.start = null;
  const sec = Math.round(sw.acc / 1000);
  if (sec > 0) { for (let k = sw.set; k < it.sets.length; k++) if (!it.sets[k].done) it.sets[k].r = sec; }
  saveDraft(); if (render) rerender();
}
function swTick() {
  const it = curItem(), sw = it && it.sw;
  if (!sw || !sw.start) return;
  const t = $('#sw-timer'); if (!t) return;
  const now = Date.now();
  if (now < sw.start) {
    const n = Math.ceil((sw.start - now) / 1000);
    if (t.textContent !== `준비 ${n}`) { t.textContent = `준비 ${n}`; beep(1); }
    return;
  }
  if (t.textContent.startsWith('준비')) { vibrate(200); beep(2); }
  const el = swElapsed(sw) / 1000;
  t.textContent = mmss(el);
  if (el >= it.presc.lo) {
    t.style.color = 'var(--success)';
    if (!sw.alerted) {
      sw.alerted = true; saveDraft();
      vibrate([400, 150, 400]); beep(3);
      const n = $('#sw-note'); if (n) n.textContent = `목표 ${it.presc.lo}초 달성! 버틸 수 있으면 계속 버텨도 돼요`;
    }
  }
}

function setDone() {
  if (!S.workout || S.workout.phase !== 'strength') return;
  unlockAudio();
  const it = curItem();
  if (it.sw && it.sw.start) swStop(false);   // 스톱워치가 돌고 있으면 멈추고 그 시간으로 기록
  const i = it.sets.findIndex(s => !s.done);
  if (i < 0) return;
  it.sets[i].done = true;
  const remain = it.sets.some(s => !s.done);
  if (!remain) it.endedAt = Date.now();
  saveDraft();
  if (remain) { rerender(); startRest(it.presc.rest); }
  else go('eval');
}

// 5. 휴식 타이머
function startRest(sec) {
  S.rest = { end: Date.now() + sec * 1000, total: sec, warned: sec <= 12 };
  renderRest();
  $('#ovl-rest').classList.add('active');
  restNotify();
}
function renderRest() {
  if (!S.rest) return;
  const left = (S.rest.end - Date.now()) / 1000;
  const it = S.workout && curItem();
  const nextSet = it ? it.sets.findIndex(s => !s.done) + 1 : 0;
  const ex = it ? EX[it.exId] : null;
  $('#rest-inner').innerHTML = `
    <div class="eyebrow center">휴식 중</div>
    <h1 class="center">다음은 ${nextSet}세트</h1>
    ${ex ? `<p class="center muted small" style="margin-top:-8px">${ex.name} · ${setLabel(ex, it.sets[nextSet - 1], it.presc.unit)}<br><a href="${youtubeLink(ex)}" target="_blank" rel="noopener">유튜브 자세 영상</a></p>` : ''}
    <div class="ring"><svg viewBox="0 0 100 100"><circle class="track" cx="50" cy="50" r="44"/><circle class="prog" id="rest-ring" cx="50" cy="50" r="44" stroke-dasharray="276.5" stroke-dashoffset="0"/></svg><div class="timer" id="rest-timer">${mmss(left)}</div></div>
    <div class="btn-row"><button class="btn big" data-act="restAdj" data-d="-30">−30초</button><button class="btn big" data-act="restAdj" data-d="30">+30초</button></div>
    <button class="btn primary big" data-act="restSkip" style="margin-top:var(--sp-3)">건너뛰기</button>
    <button class="btn" data-act="restMin" style="margin-top:var(--sp-3)">운동 화면 보기 (자세 영상·세트·횟수 조정)</button>
    <p class="xs muted center" style="margin-top:var(--sp-4)">${phoneAlarm() ? '끝나면 <b>휴대폰 알림 + 화면 팝업</b>으로 알려요.<br>소리·진동은 휴대폰 소리 모드를 따라요.' : '10초 전에 짧게, 끝나면 <b>진동 3초 + 소리 + 화면 팝업</b>으로 알려 드려요.'}<br>앞 세트를 고치러 가도 휴식 시간은 계속 흘러요.</p>`;
  updateRestRing();
}
function updateRestRing() {
  if (!S.rest) return;
  const left = Math.max(0, (S.rest.end - Date.now()) / 1000);
  const t = $('#rest-timer'); if (t) t.textContent = mmss(left);
  const m = $('#rest-mini-t'); if (m) m.textContent = mmss(left);
  const r = $('#rest-ring'); if (r) r.setAttribute('stroke-dashoffset', (276.5 * (1 - left / Math.max(S.rest.total, left))).toFixed(1));
}
function endRest(alert) {
  const wasMin = S.rest && S.rest.min;
  S.rest = null;
  clearRestNotify();
  $('#ovl-rest').classList.remove('active');
  if (wasMin && S.screen === 'workout') rerender();
  if (alert) {
    const it = S.workout && S.workout.items && curItem();
    const n = it ? it.sets.findIndex(s => !s.done) + 1 : 0;
    strongAlert('휴식 끝!', it && n ? `${EX[it.exId].name} ${n}세트를 시작하세요` : '다음 세트를 시작하세요');
  }
}

// 대체 운동 (4-10)
async function substitute(toId) {
  const w = S.workout;
  const it = curItem();
  const keep = w.altKeep !== false;
  if (keep) {
    const sb = subs();
    const cur = it.exId;
    const orig = Object.keys(sb).find(k => sb[k] === cur) || Logic.baseInDay(w.dayKey, cur);
    if (toId === orig) delete sb[orig]; else sb[orig] = toId;
    S.routine.subs = sb;
    await DB.put('routine', S.routine);
  }
  w.items[w.idx] = makeItem(toId, it.sets.length);
  w.showAlt = false;
  saveDraft();
  toast(keep ? `다음 번부터 ${EX[toId].name}(으)로 추천해요` : `오늘만 ${EX[toId].name}(으)로 바꿨어요`);
  rerender();
}

// =========================================================
// 6. 운동 평가 (4-6)
// =========================================================
function computeResult(it) {
  if (!it.rating && !it.daily) return null;
  const ex = EX[it.exId], R = rules();
  const doneSets = it.sets.filter(s => s.done);
  let res;
  if (it.daily) res = Logic.dailyNext(it.exId, it.presc.lo, doneSets);
  else if (it.calib) res = Logic.calibrated(ex, doneSets, it.presc, it.rating, doneSets.length ? doneSets[doneSets.length - 1].w : ex.start, R);
  else {
    const rec = S.next[it.exId];
    const actualW = doneSets.length ? doneSets[doneSets.length - 1].w : rec.weight;
    res = Logic.nextRec(ex, { weight: actualW, reps: rec.reps, hardStreak: rec.hardStreak || 0 }, doneSets, it.rating, it.presc, R);
    if (res.suggestDrop && it.applyDrop) res = Object.assign({}, res, { weight: res.dropTo, hardStreak: 0, note: `${res.note} → ${R.failDropPct}% 감소 적용` });
  }
  // 내가 직접 고친 다음 목표
  if (it.override) res = Object.assign({}, res, { weight: it.override.weight, reps: it.override.reps, manual: true, auto: { weight: res.weight, reps: res.reps } });
  return res;
}

RENDER.eval = () => {
  const w = S.workout;
  const it = curItem();
  const ex = EX[it.exId];
  const unit = it.presc.unit;
  const doneSets = it.sets.filter(s => s.done);
  const weighted = Logic.isWeighted(ex);
  const res = computeResult(it);
  const isLast = w.idx >= w.items.length - 1;
  const R = rules();
  const nextLabel = isRevisit() ? '고치기 끝 · 돌아가기' : isLast ? (w.plankOnly ? '마치기' : '유산소로 넘어가기') : '다음 운동';
  $('#scr-eval').innerHTML = `
    <div class="eyebrow">${Logic.DAYS[w.dayKey].name} · ${it.daily ? it.daily : '근력'} ${w.idx + 1} / ${w.items.length}</div>
    <h1>${ex.name}<br>${it.daily ? '기록 확인' : '어땠나요?'}</h1>
    <div class="card tight"><div class="kv">${doneSets.map((s, i) => `<span>${i + 1}세트</span><span>${setLabel(ex, s, unit)}</span>`).join('') || '<span>기록된 세트가 없어요</span><span></span>'}</div></div>
    ${it.daily ? `<div class="notice info slim">${dailyRuleText(it)}</div>` : `<p class="xs muted" style="margin-bottom:var(--sp-2)">RPE: 느낀 힘든 정도(1~10) · RIR: 더 할 수 있었던 횟수</p>
    <div class="choice col">
      ${Object.entries(RATINGS).map(([k, t]) => ratingBtn('rate', k, it.rating, RATING_DESC)).join('')}
    </div>`}
    ${res ? `<div class="card" style="margin-top:var(--sp-3)">
      <div class="card-title">다음 번 목표 ${res.manual ? '<span class="tag primary">직접 정함</span>' : '<span class="tag">앱 추천</span>'}</div>
      ${weighted ? ctlRow(ex.assist ? '보조 무게' : '무게', stepper('nextW', fmt(res.weight), 'kg', '', 'inNextW')) : ''}
      ${ctlRow(unit === '초' ? '시간' : '횟수', stepper('nextR', res.reps, unit, `data-step="${it.presc.repStep}"`, 'inNextR'))}
      <p class="small muted" style="margin:var(--sp-2) 0 0">${res.manual ? `앱 추천은 ${weighted ? wLabel(ex, res.auto.weight) + ' × ' : ''}${res.auto.reps}${unit}였어요. 직접 느낀 대로 정한 값으로 저장돼요.` : res.note + ' · 직접 느낀 대로 고쳐도 돼요.'}</p>
      ${res.manual ? '<button class="btn small" data-act="nextReset" style="margin-top:var(--sp-2)">앱 추천으로 되돌리기</button>' : ''}
      ${res.suggestDrop ? `<div class="notice warn">'한계 근접(RPE 9~10)'이 ${R.hardStreakLimit}회 연속이에요. 중량을 ${R.failDropPct}% 줄여 ${wLabel(ex, res.dropTo)}(으)로 하는 것을 제안해요.
        <button class="btn small" style="margin-top:var(--sp-2)" data-act="toggleDrop">${it.applyDrop ? '감소 취소' : `${R.failDropPct}% 줄이기 적용`}</button></div>` : ''}
    </div>` : ''}
    ${actionBar(`<button class="btn primary big" data-act="evalNext" ${it.rating || it.daily ? '' : 'disabled'}>${nextLabel}</button>`)}`;
};

function evalNext() { curItem().result = computeResult(curItem()); advanceItem(); }
function advanceItem() {
  const w = S.workout;
  w.showAlt = false;
  if (isRevisit()) return backToFront();
  if (w.idx >= w.items.length - 1) {
    if (w.plankOnly) { w.phase = 'done'; saveDraft(); go('summary'); return; }
    w.phase = 'cardio'; saveDraft(); go('cardio');
  }
  else { w.idx++; w.far = w.idx; saveDraft(); go('workout'); }
}

// =========================================================
// 7. 유산소 진행 (4-7, 4-8 + 칼로리로 시간 정하기)
// =========================================================
// 유산소 칼로리 계산에 내 몸 정보와 고른 기계를 넣어 부름 (공식과 근거는 logic.js cardioCalc)
function calcCardio(o) {
  const p = S.profile;
  const id = o.machine !== undefined ? o.machine : (p.machines || {})[o.exId];
  return Logic.cardioCalc(Object.assign({ kg: p.weight, age: p.age, sex: p.sex, typedKg: p.machineKg !== false }, o, { model: cardioModel(o.exId, id) }));
}
const ACC_NAME = { 3: '높음', 2: '보통', 1: '낮음' };
const calcSrc = r => `${r.src} · 정확도 ${ACC_NAME[r.acc]}`;
const WARM_EX = { walk: 'treadmill', bike: 'bike', elliptical: 'elliptical', rower: 'rower' };
// 준비운동 결과: 시간(입력 > 타이머) · 레벨 · 거리 · 기계 칼로리
function warmResult(w, live = false) {
  const wo = Logic.warmupOpt(w.warm.ex), r = w.warm.res || {};
  let min = w.warm.minutes || 0;
  if (live) min = num(r.min) || (w.warm.start ? Math.max(1, Math.round((Date.now() - w.warm.start) / 60000)) : 5);
  if (!min) return null;
  const km = num(r.km), level = num(r.level), incline = wo.id === 'walk' ? num(r.incline) : null, kcalM = num(r.kcal);
  return Object.assign({ min, km, level, incline, kcalM, wo }, calcCardio({ exId: WARM_EX[wo.id] || wo.id, min, km, level, incline, kcalM, base: { met: wo.met, src: `기본값 (MET ${wo.met})` } }));
}
function warmCalcText(w) {
  const r = warmResult(w, true);
  return `${r.min}분${r.avg ? ` · 평균 시속 ${fmt(r.avg)}km` : ''} · 칼로리 <b>약 ${kc(r.kcal)}kcal</b> <span class="muted">(${calcSrc(r)})</span>`;
}
// 지금까지 실제로 쓴 순소모(준비운동 + 근력 + 앞에서 끝낸 유산소)
function doneNetSoFar() {
  const w = S.workout, kg = S.profile.weight;
  const wr = warmResult(w);
  let n = wr ? wr.net : 0;
  w.items.forEach(it => {
    const sets = it.sets.filter(s => s.done);
    if (!sets.length) return;
    const min = Math.max(1, ((it.endedAt || Date.now()) - it.startedAt) / 60000);
    n += liftCalc(EX[it.exId], sets, it.rating, min).net;
  });
  (w.cardios || []).forEach(c => { n += c.fixed.net; });
  return n;
}
function initCardio() {
  const w = S.workout;
  if (w.cardio) return;
  const p = S.profile, R = rules();
  const before = w.cardios || [];   // 앞에서 끝낸 유산소(하나 더 할 때)
  const g = goal();
  const elapsed = (Date.now() - w.start) / 60000;
  let fitMin = Math.max(0, Math.floor((p.minutes - elapsed) / 5) * 5);
  if (before.length) fitMin = Math.max(fitMin, R.cardioMinMinutes);   // 직접 더 하기로 했으니 시간이 지났어도 막지 않음
  let { intensity, reason } = Logic.cardioIntensity(p, w.dayKey, g.direction, intervalsThisWeek());
  if (intensity === 'high' && fitMin < 20) { intensity = 'low'; reason = '시간이 부족해 인터벌 대신 저강도로 해요'; }
  if (before.length) { if (intensity === 'high') intensity = 'low'; reason = '하나 더 하는 유산소예요'; }
  const doneNet = doneNetSoFar();
  const home = Logic.isHome(w.dayKey);
  const nextEx = before.length && [...Logic.CARDIO_INT[intensity].allowed, ...EXERCISES.filter(e => e.cardio).map(e => e.id)].find(id => !before.some(b => b.exId === id));
  const prefEx = home ? 'home_cardio' : nextEx ? nextEx : p.cardioPref && Logic.CARDIO_INT[intensity].allowed.includes(p.cardioPref) ? p.cardioPref : Logic.CARDIO_INT[intensity].ex;
  w.cardio = { intensity, reason, exId: prefEx, fitMin, doneNet: Math.round(doneNet), needNet: w.targetNet ? Math.max(0, Math.round(w.targetNet - doneNet)) : 0, elapsedMs: 0, runStart: null, finished: false, rating: null, force: before.length > 0, lastPhase: null, goalAlerted: false, manualMin: false };
  loadCardioSettings();
  saveDraft();
}
function loadCardioSettings() {
  const c = S.workout.cardio;
  c.set = cardioSettings(c.exId, c.intensity);
  c.manualMin = false;
  autoMinutes();
}
// 설정(속도·경사·와트)에 맞춰 필요한 시간 다시 계산
function autoMinutes() {
  const c = S.workout.cardio, g = goal(), R = rules();
  const met = Logic.cardioMET(c.exId, c.intensity, c.set, S.profile.weight).met;
  const res = Logic.cardioMinutes({ direction: g.direction, intensity: c.intensity, needNet: c.needNet, met, kg: S.profile.weight, fitMin: c.fitMin, R });
  if (!c.manualMin) {
    let m = res.minutes;
    if (g.direction !== 'loss') { const saved = S.next[`cardio:${c.exId}:${c.intensity}`]; if (saved && saved.minutes) m = Math.min(saved.minutes, c.fitMin); }
    c.minutes = c.force ? Math.max(m, R.cardioMinMinutes) : m;
  }
  c.skip = res.skip;
  c.limited = res.limited;
  c.want = res.want;
}
const cardioElapsed = c => (c.elapsedMs + (c.runStart ? Date.now() - c.runStart : 0)) / 1000;
function intervalPhase(sec) {
  if (sec < 120) return { name: '준비 · 천천히', key: 'warm' };
  const k = Math.floor((sec - 120) / 120);
  if (k < 8) { const within = (sec - 120) % 120; return within < 30 ? { name: `${k + 1}/8 빠르게! 30초`, key: 'f' + k, fast: true } : { name: `${k + 1}/8 천천히 90초`, key: 's' + k }; }
  return { name: '정리 · 천천히', key: 'cool' };
}
function cardioSetText(ex, s, intensity) {
  if (ex.ctl === 'free') return '뛰지 않는 동작 40초씩 이어서';
  const w = s.watts ? ` · ${s.watts}W` : '';
  if (ex.ctl === 'speed') return `시속 ${fmt(s.speed)}km · 경사 ${s.incline}%`;
  return intensity === 'high' ? `빠르게 ${s.level}단계${w} / 천천히 ${s.easyLevel}단계` : `${s.level}단계${w}`;
}
function cardioMinutesDone(c) {
  const m = c.res && num(c.res.min);
  if (m) return m;
  const e = cardioElapsed(c) / 60; return e >= 1 ? Math.round(e) : c.minutes;
}
// 입력한 결과로 평균 속도·칼로리 계산
const cardioShow = (exId, id) => (cardioModel(exId, id) || {}).show || CARDIO_SHOW[exId];
function cardioResult(c) {
  const ex = EX[c.exId], r = c.res || {}, isTm = ex.ctl === 'speed';
  const min = cardioMinutesDone(c), km = num(r.km), incline = isTm ? (num(r.incline) ?? c.set.incline ?? 0) : null, level = isTm ? null : num(r.level);
  const machine = (S.profile.machines || {})[c.exId] || null, show = cardioShow(c.exId, machine);
  const v = k => (show.includes(k) ? num(r[k]) : null);   // 그 기계에 없는 칸의 값은 쓰지 않음
  const floors = v('floors'), mets = v('mets'), kcalM = num(r.kcal);
  const raw = { km, incline, level, watts: v('watts'), rpm: v('rpm'), hr: v('hr'), steps: v('steps'), floors, mets, kcalM, grip: S.profile.grip && S.profile.grip[c.exId], machine, typedKg: S.profile.machineKg !== false };
  const base = Logic.cardioMET(c.exId, c.intensity, c.set, S.profile.weight);
  const out = calcCardio(Object.assign({ exId: c.exId, min, base: { met: base.met, src: `기본값 (MET ${base.met})` } }, raw));
  return Object.assign({ min, km, incline, floors, fpm: floors && min ? Math.round(floors / min * 10) / 10 : null, level, mets, raw }, out);
}
function cardioCalcText(c) {
  const r = cardioResult(c), m = r.raw.kcalM, d = m ? Math.round((r.kcal / m - 1) * 100) : 0;
  return `${r.min}분 · 칼로리 <b>약 ${kc(r.kcal)}kcal</b>
    <br><span class="muted">방법: ${r.src}</span>
    <br><span class="muted">정확도: <b>${ACC_NAME[r.acc]}</b>${r.acc === 1 && CARDIO_BEST[c.exId] ? ` · ${CARDIO_BEST[c.exId]}` : ''}</span>
    ${d ? `<br><span class="muted">기계 화면 ${kc(m)}kcal보다 ${Math.abs(d)}% ${d < 0 ? '적어요' : '많아요'}</span>` : ''}
    ${(r.incline || 0) > 15 && !(cardioModel(c.exId, r.raw.machine) || {}).steep ? '<br><span style="color:var(--danger)">경사가 너무 커요. 트레드밀 경사는 보통 0~15%예요 (예: 4.0 → 4).</span>' : ''}`;
}
const CARDIO_INPUT = {
  km: ['거리', 'km', '예: 2.5'], incline: ['평균 경사', '%', '0'], watts: ['평균 와트', 'W', '예: 90'], rpm: ['평균 회전수', 'rpm', '60'], hr: ['평균 심박수', '회/분', '있으면'],
  level: ['평균 레벨', '단계', ''], mets: ['평균 METs', 'MET', '예: 8.6'], floors: ['층수', '층', '예: 80'], steps: ['계단 수', '칸', '예: 1200'], kcal: ['칼로리', 'kcal', '기계 표시값'],
};
// 고른 모델에서 무엇을 넣으면 되는지 한 줄 안내
function cardioTip(exId, m) {
  if (exId === 'treadmill') return m && m.curve ? '무동력이라 같은 속도의 전동보다 약 30% 더 계산해요' : '거리와 경사를 넣으면 돼요. 전동은 회사가 달라도 계산이 같아요';
  if (exId === 'bike') return m && m.lw ? '와트를 넣어 주세요. 모르면 레벨과 회전수로 계산해요' : m && m.show && !m.show.includes('watts') ? '와트가 안 나오는 기계예요. 심박수나 칼로리를 넣어 주세요' : '와트를 넣으면 가장 정확해요';
  if (exId === 'rower') return m && m.c2 ? '거리만 넣어도 와트를 계산해요' : '와트를 넣으면 가장 정확해요';
  if (exId === 'elliptical') return m && m.k ? (m.k < 1 ? `화면 칼로리에서 약 ${Math.round((1 - m.k) * 100)}%를 빼요` : `화면 칼로리에 약 ${Math.round((m.k - 1) * 100)}%를 더해요`) + (m.tested ? ' (이 모델을 잰 연구)' : ' (같은 계열을 잰 연구)') : m ? '화면 오차를 잰 자료가 없는 모델이에요. 정확도가 낮아요' : '모델을 고르면 화면 칼로리를 보정해요';
  return m ? `한 칸 ${Math.round(m.step * 1000) / 10}cm로 계산해요` : '모델을 고르면 계단 높이를 맞춰 계산해요';
}
const CARDIO_SRC = {
  treadmill: '걷기: LCDA 경사 걷기 공식 (Looney 2019)<br>달리기(시속 7.5km부터): 미국스포츠의학회(ACSM) 공식<br>무동력: 전동보다 25~38% 더 쓴 연구 2건의 가운데 값<br>손잡이: 경사 10% 걷기 측정 (Hofmann 2014). 경사 3%부터 반영해요',
  bike: '와트: 미국스포츠의학회(ACSM) 자전거 공식<br>매트릭스 레벨별 와트: 사용설명서 표 (60rpm)<br>심박수: Keytel 2005 공식. 개인차가 커요<br>프리코는 체중을 안 넣으면 68kg으로 계산해요 (사용설명서)',
  rower: '와트: 2024 Compendium 와트별 값<br>거리 → 와트: 콘셉트2 공식<br>콘셉트2 화면 칼로리는 과체중 초보자에게 분당 2~3kcal 높게 나온 연구가 있어 와트로 바꿔 다시 계산해요 (JSSM 2010)',
  elliptical: '프리코 EFX 556i·576i: 화면값이 25~30% 높음<br>프리코 AMT 100i: 35~50% 높음<br>라이프피트니스 95X: 3% 낮음<br>다른 모델은 같은 계열의 측정값을 빌려 써서 정확도를 낮음으로 표시해요<br>와트: 일립티컬 효율 연구 1건',
  stair: '올라간 높이 = 칸 수 × 한 칸 높이(제조사 사양)<br>미국스포츠의학회(ACSM) 수직 이동 공식<br>한 층 16칸은 스테어마스터 기준이에요<br>레벨만 넣으면 속도를 추정해서 정확도가 낮아요<br>손잡이에 체중을 실으면 약 20% 덜 써요 (Howley 1992)',
  home_cardio: '2024 Compendium 02143 (운동 영상 따라 하기, 보통 강도 MET 4.0) × 체중 × 시간<br>심박수를 넣으면 Keytel 2005 공식으로 계산해요. 둘 다 개인차가 커요',
};
// 고를 수 있는 유산소: 집에서 하는 날은 맨몸 유산소만, 헬스장에서는 기계만
function cardioChoices(w, I) {
  if (Logic.isHome(w.dayKey)) return ['home_cardio'];
  return [...I.allowed, ...EXERCISES.filter(e => e.cardio && e.ctl !== 'free' && !I.allowed.includes(e.id)).map(e => e.id)];
}
// 정확도를 높이려면 넣을 값
const CARDIO_BEST = { treadmill: '거리를 넣으면 올라가요', bike: '평균 와트가 나오면 넣어 주세요', rower: '와트를 넣으면 올라가요', elliptical: '', stair: 'METs나 층수를 넣으면 올라가요' };

RENDER.cardio = () => {
  const w = S.workout;
  if (!w) return go('home');
  initCardio();
  const c = w.cardio;
  const I = Logic.CARDIO_INT[c.intensity];
  const ex = EX[c.exId];
  const kg = S.profile.weight;
  const g = goal();
  const hr = Logic.hrRange(S.profile.age, c.intensity);
  const before = w.cardios || [], home = Logic.isHome(w.dayKey);

  if (c.skip && !c.force) {
    $('#scr-cardio').innerHTML = `
      <div class="eyebrow">유산소</div><h1>시간이 부족해요</h1>
      <div class="notice warn">남은 시간이 약 ${c.fitMin}분이라 유산소 최소 ${rules().cardioMinMinutes}분이 안 돼요. 유산소는 다음 날로 넘기는 것을 권해요.</div>
      ${g.direction === 'loss' && c.needNet > 0 ? `<p class="small muted">오늘 목표까지 약 ${kc(c.needNet)}kcal가 남았어요. 식단에서 조금 더 줄이거나 다음 운동에서 채우면 돼요.</p>` : ''}
      ${actionBar('<button class="btn" data-act="cardioForce">그래도 하기</button><button class="btn primary big" data-act="cardioSkip">유산소 없이 마치기</button>')}`;
    return;
  }

  const el = cardioElapsed(c);
  const running = !!c.runStart;
  const cm = Logic.cardioMET(c.exId, c.intensity, c.set, kg);
  const estNet = Logic.netKcal(cm.met, kg, c.minutes);
  const isTm = ex.ctl === 'speed';
  const r = c.res || (c.res = {});
  const mid = (S.profile.machines || {})[c.exId] || '', mdl = cardioModel(c.exId, mid);
  const inp = (k, label, unit, ph0, ph1, hint = '') => `<div class="field"><label for="cr-${k}">${label} <span class="muted">(${unit})</span></label>
    <input id="cr-${k}" type="number" inputmode="decimal" step="any" data-cres="${k}" value="${r[k] ?? ''}" placeholder="${ph1 || ph0}">${hint ? `<div class="hint">${hint}</div>` : ''}</div>`;
  $('#scr-cardio').innerHTML = `
    <div class="row between"><span class="tag primary">유산소${before.length ? ` ${before.length + 1}번째` : ''} · ${I.name}</span><span class="row" style="gap:6px">${w.items.length ? '<button class="btn small" data-act="exListFrom">근력 고치기</button>' : ''}<button class="btn small" data-act="endEarly">운동 끝내기</button></span></div>
    <h1 style="margin-top:var(--sp-3)">${ex.name}</h1>
    <p class="small muted" style="margin-top:-8px">${c.reason}${before.length ? `<br>앞에서 한 유산소: ${before.map(b => `${EX[b.exId].name} ${b.fixed.min}분`).join(', ')}` : ''}</p>
    ${home ? '' : `<div class="choice wrap2" style="margin-bottom:var(--sp-3)">${cardioChoices(w, I).map(id => `<button class="${id === c.exId ? 'on' : ''}" data-act="cardioEx" data-val="${id}">${EX[id].name}</button>`).join('')}</div>`}
    <div class="card">
      <div class="card-title">오늘 추천 <span class="side">참고용</span></div>
      <div class="kv">
        <span>시간</span><span>${c.intensity === 'high' ? '20분 (인터벌)' : `약 ${c.minutes}분`}</span>
        <span>설정</span><span>${cardioSetText(ex, c.set, c.intensity)}</span>
        <span>목표 심박수</span><span>${hr.hr[0]}~${hr.hr[1]}회/분</span>
        ${c.exId === 'stair' ? (() => { const t = Logic.STAIR_TARGET[c.intensity] || Logic.STAIR_TARGET.low; return `<span>속도 기준</span><span>기계 METs <b>${t[0]}~${t[1]}</b> (분당 약 ${Logic.stairFpm(t[0])}~${Logic.stairFpm(t[1])}층)</span>`; })() : ''}
        <span>예상 순소모</span><span>약 ${kc(estNet)}kcal</span>
      </div>
      <p class="xs muted" style="margin-bottom:0">느낌: ${I.feel} · 최대 심박수 약 ${hr.maxHR}회/분의 ${I.hr[0]}~${I.hr[1]}%${g.direction === 'loss' && c.needNet > 0 ? ` · 오늘 목표까지 남은 열량 약 ${kc(c.needNet)}kcal` : ''}</p>
    </div>
    ${POSE.view(ex.id)}
    ${c.intensity === 'high' ? `<div class="card center">
      <div class="small muted">인터벌 타이머 · 2분 준비 → (30초 빠르게 + 90초 천천히) × 8회 → 2분 정리</div>
      <div id="c-phase" class="bold" style="font-size:var(--fs-xl);margin-top:var(--sp-2)">${intervalPhase(el).name}</div>
      <div class="timer" id="c-timer">${mmss(el)}</div>
      <button class="btn ${running ? '' : 'primary'}" data-act="cardioToggle">${running ? '일시정지' : (el > 0 ? '계속' : '타이머 시작')}</button>
    </div>` : ''}
    <div class="card">
      <div class="card-title">운동 결과 입력</div>
      ${CARDIO_MODELS[c.exId] ? `<div class="field"><label for="c-model">기계</label>
        <select id="c-model" data-cmodel><option value="">모름 · 목록에 없음</option>${CARDIO_MODELS[c.exId].map(([b, list]) => `<optgroup label="${b}">${list.map(m => `<option value="${m.id}" ${m.id === mid ? 'selected' : ''}>${/^기타/.test(b) ? '' : b + ' '}${m.name}</option>`).join('')}</optgroup>`).join('')}</select>
        <div class="hint">${cardioTip(c.exId, mdl)}</div></div>` : ''}
      <div class="grid2">
        ${inp('min', '시간', '분', c.intensity === 'high' ? '20' : String(c.minutes))}
        ${cardioShow(c.exId, mid).map(k => inp(k, ...CARDIO_INPUT[k], k === 'level' ? String(c.set.level || '') : k === 'incline' ? String(c.set.incline ?? 0) : null)).join('')}
      </div>
      ${mdl && mdl.baseKg ? `<div class="field" style="margin-top:var(--sp-3)"><label>기계에 내 체중을 넣었나요?</label><div class="choice">${[['1', '넣었어요'], ['0', '안 넣었어요']].map(([k, n]) => `<button type="button" class="${(S.profile.machineKg !== false) === (k === '1') ? 'on' : ''}" data-act="cardioKg" data-val="${k}">${n}</button>`).join('')}</div></div>` : ''}
      ${isTm || c.exId === 'stair' ? `<div class="field" style="margin-top:var(--sp-3)"><label>손잡이</label><div class="choice">${Object.entries(Logic.GRIPS).map(([k, n]) => `<button type="button" class="${k === ((S.profile.grip || {})[c.exId] || 'no') ? 'on' : ''}" data-act="cardioGrip" data-val="${k}">${n}</button>`).join('')}</div></div>` : ''}
      <div class="notice info slim" id="c-calc">${cardioCalcText(c)}</div>
      ${srcNote(CARDIO_SRC[c.exId], '계산 근거')}
    </div>
    <p class="small bold" style="margin-bottom:var(--sp-2)">느낌은 어땠나요?${before.length ? '' : ' <span class="muted xs">(다음 번 추천에 반영)</span>'}</p>
    <div class="choice col">${Object.keys(RATINGS).map(k => ratingBtn('cardioRate', k, c.rating, RATING_DESC_CARDIO)).join('')}</div>
    <div class="notice danger slim">어지럽거나 가슴이 아프면 즉시 멈추세요.</div>
    ${actionBar(`${before.length ? '<button class="btn" data-act="cardioMoreCancel">안 하기</button>' : ''}<button class="btn success big" data-act="cardioDone">${before.length ? '저장하고 요약' : '결과 저장하고 요약 보기'}</button>`)}`;
  POSE.mount($('#scr-cardio'));
};

// =========================================================
// 8. 운동 완료 요약 (4-9)
// =========================================================
// 이번 운동에서 끝낸 유산소 전부(한 순서대로)
const cardiosDone = w => [...(w.cardios || []), ...(w.cardio && w.cardio.finished ? [w.cardio] : [])];
function sessionCalc() {
  const w = S.workout;
  const kg = S.profile.weight;
  const rows = [];
  let total = 0, net = 0;
  const addRow = (o, met, min) => { const k = Logic.kcal(met, kg, min), n = Logic.netKcal(met, kg, min); total += k; net += n; rows.push(Object.assign(o, { kcal: k, net: n, met, min })); };
  const wr = warmResult(w);
  if (wr) { total += wr.kcal; net += wr.net; rows.push({ name: '준비운동', detail: `${wr.wo.name} ${wr.min}분${wr.level ? ` · 레벨 ${fmt(wr.level)}` : ''}${wr.km ? ` · ${fmt(wr.km)}km` : ''} · ${wr.src}`, warm: true, wr, kcal: wr.kcal, net: wr.net, met: wr.met, min: wr.min }); }
  w.items.forEach(it => {
    const ex = EX[it.exId];
    const sets = it.sets.filter(s => s.done);
    if (!sets.length) { rows.push({ name: ex.name, detail: '건너뜀', kcal: 0, net: 0, skipped: true }); return; }
    const min = Math.max(1, ((it.endedAt || Date.now()) - it.startedAt) / 60000);
    const c = liftCalc(ex, sets, it.rating, min);
    total += c.kcal; net += c.net;
    rows.push({ name: ex.name, detail: sets.map(s => setLabel(ex, s, it.presc.unit)).join(', '), rating: it.rating, it, kcal: c.kcal, net: c.net, met: c.met, min, how: c.how, vol: c.vol, noFat: c.noFat });
  });
  cardiosDone(w).forEach(c => {
    const ex = EX[c.exId], r = c.fixed || cardioResult(c);
    total += r.kcal; net += r.net;
    rows.push({ name: `${ex.name} (${Logic.CARDIO_INT[c.intensity].name})`, detail: `${r.min}분${r.level ? ` · 레벨 ${fmt(r.level)}` : ''}${r.km ? ` · ${fmt(r.km)}km · 평균 시속 ${fmt(r.avg)}km` : ''}${r.incline ? ` · 경사 ${fmt(r.incline)}%` : ''} · ${r.src}`, rating: c.rating, cardio: true, c, kcal: r.kcal, net: r.net, met: r.met, min: r.min, res: r });
  });
  return { rows, total, net, minutes: Math.max(1, Math.round((Date.now() - w.start) / 60000)) };
}

// 요약 화면 칼로리 설명: 쓴 방식만, 한 줄씩
function liftNote(rows) {
  const load = rows.some(r => r.how === 'load'), noFat = rows.some(r => r.noFat);
  const l = [];
  if (load) l.push('바벨·머신·케이블: 키·나이·체지방·제지방과 들어 올린 총무게(무게 × 횟수)로 계산 (Lytle 2019, 오차 ±28.5kcal). 1,000kg 더 들면 약 2.5kcal 늘어요.');
  if (noFat) l.push('인바디 체지방률을 넣으면 바벨·머신·케이블은 들어 올린 무게로 계산해요.');
  l.push(load ? '그 밖의 운동: MET × 체중 × 시간.' : '총 소모 = MET × 체중 × 시간.');
  l.push('순소모는 가만히 있을 때보다 더 쓴 열량이에요. 모두 추정치예요.');
  return `<ul class="facts xs muted">${l.map(x => `<li>${x}</li>`).join('')}</ul>`;
}
RENDER.summary = () => {
  const w = S.workout;
  if (!w) return go('home');
  const s = sessionCalc();
  const pct = w.targetNet ? Math.min(100, Math.round(s.net / w.targetNet * 100)) : null;
  $('#scr-summary').innerHTML = `
    <div class="eyebrow">${Logic.DAYS[w.dayKey].name}</div>
    <h1>운동 완료!</h1>
    <div class="grid3" style="margin-bottom:var(--sp-3)">
      <div class="stat"><div class="label">운동 시간</div><div class="value">${s.minutes}<small>분</small></div></div>
      <div class="stat"><div class="label">총 소모</div><div class="value">약 ${kc(s.total)}<small>kcal</small></div></div>
      <div class="stat"><div class="label">순소모</div><div class="value">약 ${kc(s.net)}<small>kcal</small></div></div>
    </div>
    ${pct != null ? `<div class="card tight"><div class="row between small"><span class="muted">오늘 목표 순소모 약 ${kc(w.targetNet)}kcal</span><b>${pct}%</b></div>
      <div class="bar"><span class="b3" style="width:${pct}%"></span></div></div>` : ''}
    <div class="card">
      <ul class="list">${s.rows.map(r => `<li><div class="item"><span class="title">${r.name}</span><span class="side">${r.kcal ? `약 ${kc(r.kcal)}kcal` : ''}${r.rating ? `<br><span class="tag">${RATINGS[r.rating]} · ${RATING_RPE[r.rating]}</span>` : ''}</span>
        <span class="sub">${r.detail}${r.how === 'load' ? ` · 총 ${fmt(Math.round(r.vol))}kg 들어 올림` : r.met && !r.cardio && !r.warm ? ` · MET ${r.met}` : ''}</span></div></li>`).join('')}</ul>
    </div>
    ${liftNote(s.rows)}
    ${cardiosDone(w).length ? '<button class="btn" data-act="cardioMore" style="margin-bottom:var(--sp-2)">＋ 유산소 하나 더 하기</button>' : ''}
    ${w.items.length ? '<button class="btn" data-act="exListFrom" style="margin-bottom:var(--sp-2)">근력 운동 고치기 (횟수·무게·세트 추가)</button>' : ''}
    <button class="btn danger" data-act="discardSession">저장하지 않고 나가기</button>
    ${actionBar('<button class="btn primary big" data-act="saveSession">저장</button>')}`;
};

async function saveSession() {
  const w = S.workout;
  const s = sessionCalc();
  const date = new Date().toISOString();
  const base = Object.assign({ date, sessionId: w.id, dayKey: w.dayKey, sessionMin: s.minutes }, w.plankOnly ? { extra: true } : {});
  for (const r of s.rows) {
    if (r.skipped) continue;
    if (r.warm) {
      const wo = r.wr.wo;
      await DB.put('cardio', Object.assign({}, base, { exId: 'warmup', warmup: true, warmEx: wo.id, warmName: wo.name, met: r.wr.met, minutes: r.wr.min, level: r.wr.level, km: r.wr.km, raw: { km: r.wr.km, level: r.wr.level, incline: r.wr.incline, kcalM: r.wr.kcalM, machine: (S.profile.machines || {})[WARM_EX[r.wr.wo.id]] || null }, kcalSource: r.wr.src, kcal: Math.round(r.kcal), net: Math.round(r.net) }));
      if (!Logic.isHome(w.dayKey) && S.profile.warmPref !== wo.id) { S.profile.warmPref = wo.id; await DB.put('profile', S.profile); }   // 다음에도 이걸로
      continue;
    }
    if (r.cardio) continue;
    const it = r.it;
    await DB.put('strength', Object.assign({}, base, { exId: it.exId, sets: it.sets.filter(x => x.done).map(x => Object.assign({ w: x.w, r: x.r }, x.bar ? { bar: x.bar } : {})), unit: it.presc.unit, rating: it.rating, calib: it.calib, minutes: Math.round(r.min), kcal: Math.round(r.kcal), net: Math.round(r.net), met: r.met }, r.how === 'load' ? { how: 'load', vol: Math.round(r.vol) } : {}));
    if (it.result) await DB.put('next', { key: it.daily ? `daily:${it.exId}` : it.exId, weight: it.result.weight, reps: it.result.reps, hardStreak: it.result.hardStreak || 0, manual: !!it.result.manual, updated: date });
  }
  for (const [i, { c, res: x }] of s.rows.filter(r => r.cardio).entries()) {
    const ex = EX[c.exId];
    // 다음 추천은 첫 유산소로만 정함(하나 더 한 것은 짧은 경우가 많음)
    if (!i && !Logic.isHome(w.dayKey) && S.profile.cardioPref !== c.exId) { S.profile.cardioPref = c.exId; await DB.put('profile', S.profile); }   // 다음에도 이 기구로 추천
    await DB.put('cardio', Object.assign({}, base, { exId: c.exId, intensity: c.intensity, minutes: x.min, km: x.km, avgSpeed: x.avg, incline: x.incline, floors: x.floors, floorsPerMin: x.fpm, level: x.level, mets: x.mets, raw: x.raw, kcalSource: x.src, set: c.set, rating: c.rating, kcal: Math.round(x.kcal), net: Math.round(x.net), met: x.met }));
    if (!i && c.rating) {
      const res = Logic.cardioNext(ex, c.intensity, Object.assign({ minutes: x.min }, c.set), c.rating, goal().direction === 'loss');
      const { minutes, ...set } = res.next;
      await DB.put('next', { key: `cardio:${c.exId}:${c.intensity}`, minutes, set, updated: date });
    }
  }
  if (!w.plankOnly) {
    const ns = nextSlot(), cyc = currentCycle();
    if (w.dayKey === ns.key || homeCovers(w.dayKey, ns.key)) { S.routine.pointer = ns.pointer + 1; S.routine.ahead = ns.ahead; }   // 원래 차례대로 함 (집에서 같은 부위를 한 것도 포함)
    else if (cyc.includes(w.dayKey)) S.routine.ahead = [...(S.routine.ahead || []), w.dayKey].slice(-(cyc.length - 1));   // 다른 분할을 앞당겨 함 → 그 차례는 나중에 건너뜀
    // 유산소만 한 날은 차례 그대로
    if (S.routine.today && (S.routine.today.dayKey === w.dayKey || S.routine.today.date !== ymd())) S.routine.today = null;
    // 복근을 했으면 다음엔 다음 차례 운동
    if (w.items.some(it => it.daily && it.exId !== 'plank' && it.sets.some(x => x.done))) S.routine.absIdx = Logic.absIndex((w.absTurn != null ? w.absTurn : absTurn()) + 1);
  }
  await DB.put('routine', S.routine);
  S.workout = null; saveDraft(); keepAwake(false);
  await loadAll();
  toast('운동 기록을 저장했어요');
  go('home');
}

// =========================================================
// 9-1. 기록 (날짜별 운동 기록, 체중 입력·그래프)
// =========================================================
// 운동 기록 묶음(날짜별 세션)과 한 줄 표시 — 운동 탭 '기록'과 일정 탭 달력에서 같이 씀
function sessionData() {
  const sessions = {};
  [...S.strength, ...S.cardio].forEach(r => {
    const s = sessions[r.sessionId] || (sessions[r.sessionId] = { id: r.sessionId, date: r.date, dayKey: r.dayKey, min: r.sessionMin, kcal: 0, net: 0, rows: [] });
    s.kcal += r.kcal || 0; s.net += r.net || 0; s.rows.push(r);
    if (r.date < s.date) s.date = r.date;
  });
  const list = Object.values(sessions).sort((a, b) => b.date.localeCompare(a.date));
  const rowHtml = r => {
    if (r.warmup) return `<div class="item"><span class="title">준비운동${r.warmName ? ` · ${r.warmName}` : ''}</span><span class="side">${r.minutes}분${r.kcal ? `<br>${kc(r.kcal)}kcal` : ''}</span>${r.level || r.km ? `<span class="sub">${[r.level ? `레벨 ${fmt(r.level)}` : '', r.km ? `${fmt(r.km)}km` : ''].filter(Boolean).join(' · ')}</span>` : ''}</div>`;
    const ex = EX[r.exId];
    if (!ex) return r.exId;
    if (ex.cardio) return `<div class="item"><span class="title">${ex.name}</span><span class="side">${r.minutes}분${r.km ? `<br>${fmt(r.km)}km` : ''}${r.floors ? `<br>${r.floors}층` : ''}</span><span class="sub">${r.intensity ? Logic.CARDIO_INT[r.intensity].name : '직접 입력'}${r.kcal ? ` · ${kc(r.kcal)}kcal` : ''}${r.avgSpeed ? ` · 평균 시속 ${fmt(r.avgSpeed)}km` : ''}${r.level ? ` · 레벨 ${r.level}` : ''}${r.mets ? ` · METs ${r.mets}` : ''}${r.floorsPerMin ? ` · 분당 ${fmt(r.floorsPerMin)}층` : ''}${r.incline ? ` · 경사 ${fmt(r.incline)}%` : ''}${r.rating ? ' · ' + RATINGS[r.rating] : ''}</span></div>`;
    return `<div class="item"><span class="title">${ex.name} ${r.calib ? '<span class="tag">기준 찾기</span>' : ''}</span><span class="side">${r.rating ? RATINGS[r.rating] : ''}</span>
      <span class="sub">${r.sets.map(s => setLabel(ex, s, r.unit || '회')).join(', ')}</span></div>`;
  };
  return { list, rowHtml };
}
function weightCardHtml() {
  const lastW = S.weights.length ? S.weights[S.weights.length - 1].kg : S.profile.weight;
  if (S.form.wInput == null) S.form.wInput = lastW;
  return `<div class="card">
      <div class="card-title">체중 기록 <span class="side">${fmt(lastW)}kg → 목표 ${fmt(S.profile.target)}kg</span></div>
      <div class="field"><label for="w-date">날짜</label><input type="date" id="w-date" value="${ymd()}" max="${ymd()}"></div>
      ${ctlRow('체중', stepper('wStep', fmt(S.form.wInput), 'kg', 'data-step="0.1"', 'inWeight'))}
      <button class="btn primary" data-act="saveWeight" style="margin-top:var(--sp-3)">체중 저장</button>
      <div class="chart-box" style="margin-top:var(--sp-4)"><canvas id="chart-weight"></canvas></div>
      ${S.weights.length ? `<details style="margin-top:var(--sp-3)"><summary class="small">체중 기록 목록 (${S.weights.length})</summary><ul class="list small">${[...S.weights].reverse().map(w => `<li><div class="item"><span>${w.date}</span><span class="side"><b style="color:var(--text)">${fmt(w.kg)}kg</b> <button class="btn small" data-act="delWeight" data-date="${w.date}">삭제</button></span></div></li>`).join('')}</ul></details>` : ''}
    </div>`;
}
function workoutLogHtml(list, rowHtml) {
  return list.length ? list.map(s => `<details class="card" ${S.form.recOpen === s.id || (S.form.recAdd && S.form.recAdd.key === 's' + s.id && S.form.recAdd.where === 'list') ? 'open' : ''}><summary><span>${korDate(s.date)} <span class="small muted">${Logic.DAYS[s.dayKey] ? Logic.DAYS[s.dayKey].name : ''}</span></span></summary>
      <div class="grid3" style="margin-bottom:var(--sp-3)"><div class="stat"><div class="label">시간</div><div class="value">${s.min}<small>분</small></div></div>
        <div class="stat"><div class="label">총 소모</div><div class="value">${kc(s.kcal)}<small>kcal</small></div></div>
        <div class="stat"><div class="label">순소모</div><div class="value">${kc(s.net)}<small>kcal</small></div></div></div>
      <ul class="list small">${s.rows.map(r => `<li>${recordRow(r, rowHtml)}</li>`).join('')}</ul>
      ${recAddBox(s.id, null, 'list')}
      <button class="btn danger small" data-act="recDelSession" data-sid="${s.id}" style="margin-top:var(--sp-3)">이 날 운동 기록 모두 지우기</button></details>`).join('')
      : '<div class="empty">아직 운동 기록이 없어요.<br>운동 탭 \'오늘\'에서 운동을 시작해 보세요.</div>';
}

async function saveWeight() {
  const date = $('#w-date').value || ymd();
  const kg = Math.round(S.form.wInput * 10) / 10;
  await DB.put('weight', { date, kg });
  await loadAll();
  const last = S.weights[S.weights.length - 1];
  if (last && last.kg !== S.profile.weight) { S.profile.weight = last.kg; await DB.put('profile', S.profile); }
  toast(`${date} 체중 ${fmt(kg)}kg 저장`);
  rerender();
}

function cssVar(n) { return getComputedStyle(document.documentElement).getPropertyValue(n).trim(); }
function drawWeightChart(canvasId, mini) {
  const cv = document.getElementById(canvasId);
  if (!cv) return;
  if (S.charts[canvasId]) { S.charts[canvasId].destroy(); delete S.charts[canvasId]; }
  const data = mini ? S.weights.slice(-30) : S.weights;
  if (!window.Chart) { cv.parentElement.innerHTML = '<div class="empty small">그래프 도구를 불러오지 못했어요. 인터넷에 연결된 상태로 한 번 열면 그 뒤로는 인터넷 없이도 보여요.</div>'; return; }
  if (!data.length) { cv.parentElement.innerHTML = '<div class="empty small">체중을 기록하면 그래프가 나타나요.</div>'; return; }
  const text = cssVar('--text-muted'), line = cssVar('--line'), primary = cssVar('--primary'), success = cssVar('--success');
  const ys = data.map(d => d.kg), lo = Math.min(...ys), hi = Math.max(...ys), pad = Math.max(0.5, (hi - lo) * 0.25);
  const showTarget = !mini || Math.abs(S.profile.target - (lo + hi) / 2) <= Math.max(2, (hi - lo) * 1.5);
  S.charts[canvasId] = new Chart(cv, {
    type: 'line',
    data: {
      labels: data.map(d => d.date.slice(5).replace('-', '/')),
      datasets: [
        { label: '체중', data: data.map(d => d.kg), borderColor: primary, backgroundColor: primary, tension: 0.3, pointRadius: mini ? 2 : 3, borderWidth: 3 },
        ...(showTarget ? [{ label: '목표', data: data.map(() => S.profile.target), borderColor: success, borderDash: [6, 4], pointRadius: 0, borderWidth: 2 }] : []),
      ],
    },
    options: {
      responsive: true, maintainAspectRatio: false, animation: false,
      plugins: { legend: { display: !mini, labels: { color: text, boxWidth: 12 } }, tooltip: { enabled: !mini } },
      scales: {
        x: { display: true, ticks: { color: text, maxTicksLimit: mini ? 2 : 6, maxRotation: 0 }, grid: { display: !mini, color: line } },
        y: mini ? { display: true, position: 'right', suggestedMin: Math.floor((lo - pad) * 2) / 2, suggestedMax: Math.ceil((hi + pad) * 2) / 2, ticks: { color: text, maxTicksLimit: 3 }, grid: { color: line }, border: { display: false } }
          : { display: true, ticks: { color: text, maxTicksLimit: 6 }, grid: { color: line } },
      },
    },
  });
}

// =========================================================
// 9-2. 설정
// =========================================================
RENDER.settings = () => {
  const p = S.profile, R = rules();
  const g = goal();
  let lastBackup = null;
  try { lastBackup = localStorage.getItem('last-backup'); } catch (e) { /* 없음 */ }
  const days = lastBackup ? Math.floor((Date.now() - new Date(lastBackup).getTime()) / 86400000) : null;
  $('#scr-settings').innerHTML = `
    <div class="eyebrow">설정</div><h1>내 정보와 설정</h1>
    <div class="card">
      <div class="card-title">내 정보 <button class="btn small" data-act="editProfile">수정</button></div>
      <div class="kv">
        <span>키 · 나이 · 성별</span><span>${p.height}cm · ${p.age}세 · ${p.sex === 'female' ? '여' : '남'}</span>
        <span>체중 → 목표</span><span>${fmt(p.weight)} → ${fmt(p.target)}kg (${p.weeks}주)</span>
        <span>운동</span><span>주 ${p.freq}회 · ${LEVELS[p.level]} · ${p.minutes}분</span>
      </div>
    </div>
    ${goalCard(p, g, R)}
    <div class="card"><div class="card-title">화면</div>
      <div class="choice">
        <button class="${p.theme !== 'light' ? 'on' : ''}" data-act="theme" data-val="dark">다크 모드</button>
        <button class="${p.theme === 'light' ? 'on' : ''}" data-act="theme" data-val="light">밝은 화면</button>
      </div>
    </div>
    ${alarmCard()}
    <div class="card"><div class="card-title">백업 ${days == null || days >= 7 ? '<span class="tag warn">할 때가 됐어요</span>' : '<span class="tag success">최근 백업</span>'}</div>
      <p class="small muted" style="margin-top:0">기록은 이 휴대폰 브라우저 안에만 저장돼요. 브라우저 데이터를 지우면 사라질 수 있으니 <b>주 1회 내보내기</b>를 권장해요.</p>
      <p class="small">${lastBackup ? `마지막 백업: ${korDate(lastBackup)} (${days}일 전)` : '아직 백업한 적이 없어요.'}</p>
      <div class="btn-row"><button class="btn" data-act="importBackup">불러오기</button><button class="btn primary" data-act="exportBackup">내보내기</button></div>
    </div>
    <details class="card"><summary>MET(운동 강도 수치)란?</summary>
      <p class="small" style="margin-top:0"><b>MET</b>은 가만히 앉아 있을 때를 1로 두고, 운동이 그보다 몇 배의 에너지를 쓰는지 나타낸 숫자예요. 예를 들어 MET 5인 운동을 체중 80kg인 사람이 1시간 하면 약 5 × 80 × 1 = 400kcal를 써요.</p>
      <p class="small"><b>이 앱이 MET을 정하는 방법</b></p>
      <ul class="small">
        <li><b>근력 운동</b>: 2024 Compendium(신체활동 개론, 운동별 MET 공식 목록)의 코드를 써요. 평소에는 '여러 운동 8~15회' 3.5, 스쿼트·데드리프트는 5.0이에요. 그날 '한계 근접·목표 미달'로 평가하면 고강도 6.0으로 계산해요.</li>
        <li><b>트레드밀</b>: 걷기는 경사 걷기 공식(LCDA), 달리기는 미국스포츠의학회(ACSM) 공식으로 거리·시간·경사에서 계산해요.</li>
        <li><b>실내 자전거·로잉머신</b>: 평균 와트(W)로 계산해요. 콘셉트2 로잉머신은 거리만 넣어도 와트를 계산해요.</li>
        <li><b>일립티컬</b>: 고른 모델의 측정 오차로 화면값을 보정해요. 자료가 없으면 와트나 심박수로 계산해요.</li>
        <li><b>계단 오르기</b>: 기계의 METs나, 칸 수와 고른 모델의 한 칸 높이로 계산해요.</li>
      </ul>
      <p class="xs muted" style="margin-bottom:0">따로 잰 값이 없는 운동(예: 레그 익스텐션)은 '근력운동 일반' 값을 써요.<br>운동별 코드는 운동 사전에서 볼 수 있어요.</p>
    </details>
    <details class="card"><summary>추천 기준 수치</summary>
      <p class="small muted" style="margin-top:0">설계서 4장의 수치예요. 바꾸면 다음 추천부터 적용돼요.</p>
      ${Object.entries(RULE_LABELS).map(([k, [label, unit]]) => `<div class="ctl-row"><span class="label">${label} <span class="xs">(${unit})</span></span>
        <input type="number" step="any" inputmode="decimal" data-rule="${k}" value="${R[k]}" style="width:96px;min-height:42px;text-align:right;font-size:var(--fs-md)"></div>`).join('')}
      <div class="btn-row" style="margin-top:var(--sp-3)"><button class="btn" data-act="resetRules">기본값으로</button><button class="btn primary" data-act="saveRules">저장</button></div>
    </details>
    <details class="card" id="dict"><summary>운동 사전 보기 (${EXERCISES.length}개)</summary><div id="dict-body"></div></details>
    <details class="card"><summary>데이터 지우기</summary>
      <p class="small muted" style="margin-top:0">모든 기록과 설정을 지워요. 지우기 전에 꼭 백업 파일을 내보내 두세요.</p>
      <button class="btn danger" data-act="clearAll">모든 데이터 지우기</button>
    </details>
    <p class="xs muted center">운동관리 앱 · 1차</p>`;
  $('#dict').addEventListener('toggle', e => { if (e.target.open && !$('#dict-body').innerHTML) renderDict(); });
};

// 설정 › 알림: 휴식 끝·준비운동 5분·유산소 알림을 어떻게 울릴지
function alarmCard() {
  const mode = alarmMode();
  let perm = 'none'; try { perm = NT ? (S.ntPerm || 'default') : 'Notification' in window ? Notification.permission : 'none'; } catch (e) { /* 없음 */ }
  const st = perm === 'granted' ? '<span class="tag success">알림 허용됨</span>'
    : perm === 'denied' ? '<span class="tag warn">알림 막힘</span>' : '<span class="tag warn">알림 허용 필요</span>';
  return `<div class="card"><div class="card-title">알림 ${st}</div>
    <p class="small muted" style="margin-top:0">휴식 끝 · 준비운동 5분 · 유산소 목표 시간 알림이에요. 다른 앱을 보거나 앞 세트를 고치는 중에도 울려요.</p>
    ${NT ? '<p class="small" style="margin-top:0">앱에서는 휴대폰 알람이 정시에 울려요. 화면이 꺼져 있어도 울려요.</p>' : ''}
    <div class="choice col">
      <button class="${mode === 'phone' ? 'on' : ''}" data-act="alarmMode" data-val="phone" style="flex:none;min-height:0;padding:var(--sp-3) var(--sp-4)"><b style="font-size:var(--fs-md)">휴대폰 소리 설정 따르기</b><span class="xs muted">소리 모드는 소리, 진동 모드는 진동</span><span class="xs muted">무음·방해금지면 안 울려요</span></button>
      <button class="${mode === 'loud' ? 'on' : ''}" data-act="alarmMode" data-val="loud" style="flex:none;min-height:0;padding:var(--sp-3) var(--sp-4)"><b style="font-size:var(--fs-md)">항상 앱이 직접 울리기</b><span class="xs muted">예전 방식 · 무음이어도 소리가 날 수 있어요</span></button>
    </div>
    ${mode === 'phone' && perm !== 'granted' ? `<div class="notice warn slim" style="margin-top:var(--sp-3)">알림이 허용되지 않아 지금은 앱이 직접 울려요.${perm === 'denied' ? '<br>휴대폰 설정 › 애플리케이션 › Chrome(또는 운동앱) › 알림에서 켜 주세요.' : ''}</div>
      ${perm === 'default' ? '<button class="btn primary" data-act="notifyAsk" style="margin-top:var(--sp-2)">알림 허용하기</button>' : ''}` : ''}
    <button class="btn" data-act="alarmTest" style="margin-top:var(--sp-3)">5초 뒤 시험 울리기</button>
    <p class="xs muted" style="margin-bottom:0">누른 뒤 다른 앱으로 가 보세요. 5초 뒤 울리면 정상이에요.</p>
  </div>`;
}

function metText(ex) {
  const kg = S.profile ? S.profile.weight : 70;
  if (ex.cardio) {
    return Object.keys(Logic.CARDIO_INT).filter(k => (ex.ctl === 'free' ? k !== 'high' : Logic.CARDIO_INT[k].allowed.includes(ex.id))).map(k => {
      const m = Logic.cardioMET(ex.id, k, Logic.cardioDefaults(ex, k), kg);
      return `<li>${Logic.CARDIO_INT[k].name}: <b>${m.met}</b> — ${m.src}${m.note ? ` (${m.note})` : ''}</li>`;
    }).join('');
  }
  const a = Logic.strengthMET(ex, null, ex.start), b = Logic.strengthMET(ex, 'hard', ex.start);
  return `<li>평소: <b>${a.met}</b> — ${a.src}</li><li>한계 근접·목표 미달: <b>${b.met}</b> — ${b.src}</li>`;
}
function renderDict() {
  const groups = [['chest', '가슴'], ['shoulder', '어깨'], ['back', '등'], ['biceps', '팔 앞(이두)'], ['triceps', '팔 뒤(삼두)'], ['quads', '허벅지 앞'], ['hams', '허벅지 뒤·엉덩이'], ['calves', '종아리'], ['core', '복부(코어)'], ['cardio', '유산소']];
  $('#dict-body').innerHTML = groups.map(([g, gname]) => `<h3>${gname}</h3>` + EXERCISES.filter(e => e.group === g).map(ex => `
    <details class="card tight" style="background:var(--surface-2)"><summary><span>${ex.name} <span class="small muted">· ${EQUIP_NAME[ex.equip]}</span></span></summary>
      ${POSE.view(ex.id)}
      <div class="kv small"><span>대체 운동</span><span style="white-space:normal">${ex.alts.map(a => EX[a].name).join(', ')}</span>
      ${ex.cardio ? '' : `<span>중량 증가 단위</span><span>${!Logic.isWeighted(ex) ? '횟수만 올림' : ex.equip === 'dumbbell' ? `${rules().dumbbellHeavyFrom}kg까지 ${rules().incDumbbell}kg, 넘으면 ${rules().incDumbbellHeavy}kg` : Logic.increment(ex, rules()) + 'kg' + (ex.assist ? ' (보조 줄임)' : '')}</span>`}</div>
      <p class="small bold" style="margin-bottom:0">MET (칼로리 계산)</p><ul class="small" style="margin-bottom:0">${metText(ex)}</ul>
    </details>`).join('')).join('');
  POSE.mount($('#dict-body'));
}

async function exportBackup() {
  const data = await DB.exportAll();
  const name = `운동기록-백업-${ymd()}.json`;
  if (NT) { // 앱: 화면 안에서는 내려받기가 안 돼서 휴대폰 '다운로드' 폴더에 직접 저장
    try { const r = await NT.saveFile({ name, text: JSON.stringify(data, null, 1) }); toast(r && r.where === 'download' ? `다운로드 폴더에 저장했어요 (${name})` : '공유 창에서 저장할 곳을 고르세요'); localStorage.setItem('last-backup', new Date().toISOString()); }
    catch (e) { toast('백업 파일을 저장하지 못했어요'); }
    if (S.screen === 'settings') rerender();
    return;
  }
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `운동기록-백업-${ymd()}.json`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  try { localStorage.setItem('last-backup', new Date().toISOString()); } catch (e) { /* 무시 */ }
  toast('백업 파일을 내보냈어요');
  if (S.screen === 'settings') rerender();
}
function importBackup() {
  const inp = document.createElement('input');
  inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = async () => {
    const file = inp.files[0]; if (!file) return;
    try {
      const obj = JSON.parse(await file.text());
      if (S.profile && !confirm('지금 기록을 지우고 백업 파일 내용으로 바꿀까요?')) return;
      // 새 식사 기록 칸이 없는 예전 백업이면, 폰에 있는 새 식사 기록이 지워짐을 한 번 더 알림
      if (obj && obj.data && !obj.data.mealLogs && (S.meals || []).length && !confirm(`이 백업 파일은 새 식사 기록 기능 전에 만든 것이라, 지금 폰에 있는 식사 기록 ${S.meals.length}개가 지워져요. 그래도 불러올까요?`)) return;
      await DB.importAll(obj);
      await loadAll();
      applyTheme();
      toast('백업을 불러왔어요');
      go(S.profile ? 'home' : 'setup');
    } catch (e) { alert('불러오지 못했어요: ' + e.message); }
  };
  inp.click();
}

// =========================================================
// 버튼 동작 모음
// =========================================================
const ACT = {
  ...POSE.act,
  tab: el => go(el.dataset.to),
  alarmMode: async el => { S.profile.alarmMode = el.dataset.val; await DB.put('profile', S.profile); rerender(); },
  notifyAsk: () => { if (NT) { const r = ntCall('askNotifications'); if (r) r.then(x => { S.ntPerm = x && x.granted ? 'granted' : 'default'; rerender(); }); return; } try { Notification.requestPermission().then(() => rerender()); } catch (e) { /* 지원 안 함 */ } },
  alarmTest: () => { unlockAudio(); askNotify(); toast('5초 뒤 울려요'); if (NT) ntCall('schedule', { at: Date.now() + 5000, title: '시험 알림', body: '휴식이 끝나면 이렇게 알려 드려요' }); setTimeout(() => strongAlert('시험 알림', '휴식이 끝나면 이렇게 알려 드려요'), 5000); },
  goInbody: () => { S.form.bodyTab = 'inbody'; go('body'); },
  dayPickOpen: () => { S.form.dayPick = !S.form.dayPick; rerender(); },
  dayPickClose: () => { S.form.dayPick = false; rerender(); },
  dayPickHome: () => { S.form.dayPick = true; S.form.exView = 'today'; go('routine'); },
  pickPlace: async el => {
    const nk = nextDayKey(), home = el.dataset.val === 'home';
    if (home === Logic.isHome(todayKey())) return;
    S.routine.today = home ? { date: ymd(), dayKey: Logic.homeFor(nk) } : null;
    await DB.put('routine', S.routine);
    S.form.dayPick = false; rerender();
  },
  pickDay: async el => {
    const k = el.dataset.val;
    S.routine.today = k && k !== nextDayKey() ? { date: ymd(), dayKey: k } : null;
    await DB.put('routine', S.routine);
    S.form.dayPick = false;
    toast(S.routine.today ? `오늘은 ${Logic.DAYS[k].name}(으)로 해요` : '원래 차례로 돌렸어요');
    rerender(); window.scrollTo(0, 0);
  },
  choose: el => {
    S.form[el.dataset.group] = el.dataset.val;
    el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('on', b === el));
    updateGoalBox();
  },
  saveSetup, cancelSetup: () => { S.editMode = false; go('settings'); },
  editProfile: () => { S.editMode = true; go('setup'); },
  startWorkout,
  alertOk: () => stopAlert(),
  nextW: el => { const it = curItem(); const r = computeResult(it); it.override = { weight: Logic.weightStep(EX[it.exId], r.weight, +el.dataset.d, rules()), reps: r.reps }; saveDraft(); rerender(); },
  nextR: el => { const it = curItem(); const r = computeResult(it); it.override = { weight: r.weight, reps: Math.max(1, r.reps + (+el.dataset.d) * (+el.dataset.step)) }; saveDraft(); rerender(); },
  nextReset: () => { curItem().override = null; saveDraft(); rerender(); },
  rtEdit: el => { const id = el.dataset.id, ex = EX[id], n = S.next[id], pr = Logic.prescription(ex, S.profile.level, rules()); S.form.rtEdit = { id, w: n ? n.weight : ex.start, r: n ? n.reps : pr.lo }; S.form.rtOpen = el.dataset.day; rerender(); },
  rtCancel: () => { S.form.rtEdit = null; rerender(); },
  rtW: el => { const e = S.form.rtEdit; e.w = Logic.weightStep(EX[e.id], e.w, +el.dataset.d, rules()); rerender(); },
  rtR: el => { const e = S.form.rtEdit; e.r = Math.max(1, e.r + (+el.dataset.d) * (+el.dataset.step)); rerender(); },
  rtSave: async () => {
    const e = S.form.rtEdit, prev = S.next[e.id];
    await DB.put('next', { key: e.id, weight: Logic.isWeighted(EX[e.id]) ? e.w : 0, reps: e.r, hardStreak: prev ? prev.hardStreak || 0 : 0, manual: true, updated: new Date().toISOString() });
    S.form.rtEdit = null; await loadAll(); toast(`${EX[e.id].name} 다음 목표를 저장했어요`); rerender();
  },
  bodyOpen: () => { S.form.bodyOpen = !S.form.bodyOpen; rerender(); },
  bodySave: () => saveBody(),
  bodyDel: async el => { if (!confirm(`${el.dataset.date} 인바디 기록을 지울까요?`)) return; await DB.del('body', el.dataset.date); await loadAll(); await syncBmr(); rerender(); },
  bodyMetric: el => { S.form.bodyMetric = el.dataset.val; rerender(); },
  addOpen: el => { S.form.addFor = el.dataset.day; S.form.rtOpen = el.dataset.day; rerender(); },
  addClose: () => { S.form.addFor = null; rerender(); },
  addPick: async el => { const d = el.dataset.day, id = el.dataset.id; await saveAdds(a => { a[d] = [...(a[d] || []), id]; }); S.form.addFor = null; S.form.rtOpen = d; toast(`${EX[id].name}을(를) ${Logic.DAYS[d].name}에 추가했어요`); rerender(); },
  addRemove: async el => { const d = el.dataset.day, id = el.dataset.id; await saveAdds(a => { a[d] = (a[d] || []).filter(x => x !== id); }); S.form.rtOpen = d; toast(`${EX[id].name}을(를) 코스에서 뺐어요`); rerender(); },
  gTab: el => { S.form.gTab = el.dataset.val; rerender(); },
  gWeek: el => { S.form.gWeek = +el.dataset.val; rerender(); },
  calMove: el => {
    const [y, m] = S.form.calMonth.split('-').map(Number);
    const d = new Date(y, m - 1 + (+el.dataset.d), 1);
    S.form.calMonth = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; S.form.calDay = null; rerender();
  },
  calDay: el => { S.form.calDay = el.dataset.val || null; rerender(); },
  recEdit: el => {
    const store = el.dataset.store, id = +el.dataset.id;
    const r = (store === 'strength' ? S.strength : S.cardio).find(x => x.id === id);
    S.form.recEdit = { id, store, sets: r.sets ? r.sets.map(x => Object.assign({}, x)) : null, minutes: r.minutes, level: r.level, km: r.km, kcal: r.raw ? r.raw.kcalM ?? '' : r.kcalSource === '기계 표시값' ? r.kcal : '' };
    S.form.recOpen = r.sessionId; rerender();
  },
  recCancel: () => { S.form.recEdit = null; rerender(); },
  recSetAdd: () => { const e = S.form.recEdit; const last = e.sets[e.sets.length - 1] || { w: 0, r: 10 }; e.sets.push(Object.assign({}, last)); rerender(); },
  recSetDel: el => { const e = S.form.recEdit; if (e.sets.length <= 1) { toast('세트가 하나뿐이면 아래 지우기를 쓰세요'); return; } e.sets.splice(+el.dataset.i, 1); rerender(); },
  recSave: async () => {
    const e = S.form.recEdit;
    const list = e.store === 'strength' ? S.strength : S.cardio;
    const r = Object.assign({}, list.find(x => x.id === e.id));
    if (e.store === 'strength') {
      const old = r.sets.length;
      r.sets = e.sets.map(x => { const w = Math.max(0, num(x.w) || 0); return Object.assign({ w, r: Math.max(0, Math.round(num(x.r) || 0)) }, x.bar && w >= x.bar ? { bar: x.bar } : {}); }).filter(x => x.r > 0);
      if (r.how === 'load') { // 무게로 계산한 기록: 늘거나 준 총무게만큼만 바꿈 (1,000kg당 2.461kcal)
        const vol = r.sets.reduce((a, x) => a + x.w * x.r, 0), d = 2.461 * (vol - (r.vol || 0)) / 1000;
        r.kcal = Math.max(0, Math.round((r.kcal || 0) + d)); r.net = Math.max(0, Math.round((r.net || 0) + d)); r.vol = Math.round(vol);
      } else if (old) { r.kcal = Math.round((r.kcal || 0) * r.sets.length / old); r.net = Math.round((r.net || 0) * r.sets.length / old); }
    } else {
      const m = Math.max(1, Math.round(num(e.minutes) || r.minutes)), kcalM = num(e.kcal);
      r.level = num(e.level); r.km = num(e.km);
      if (r.km && r.exId === 'treadmill') r.avgSpeed = Math.round(r.km / (m / 60) * 10) / 10;
      const exId = r.warmup ? WARM_EX[r.warmEx] || r.warmEx : r.exId;
      if (r.raw || kcalM || r.met) {
        // 새 방식으로 저장된 기록은 같은 방식으로 다시 계산, 예전 기록은 예전 방식 그대로
        const raw = r.raw ? (r.raw = Object.assign({}, r.raw, { km: r.km, level: r.level, kcalM })) : { kcalM };
        const kg = S.profile.weight, base = { met: r.met || 1, src: `계산값 (MET ${r.met || 1})` };
        const c = r.raw ? calcCardio(Object.assign({ exId, min: m, base }, raw)) : kcalM ? { kcal: kcalM, net: Math.max(0, kcalM - kg * m / 60), src: '기계 표시값' } : { kcal: Logic.kcal(base.met, kg, m), net: Logic.netKcal(base.met, kg, m), src: base.src };
        if (r.raw) { r.met = c.met; r.kcalSource = c.src; }
        r.kcal = Math.round(c.kcal); r.net = Math.round(c.net); if (!r.raw) r.kcalSource = kcalM ? c.src : (r.kcalSource === '기계 표시값' ? `계산값 (MET ${r.met})` : r.kcalSource);
      } else { const k = r.minutes ? m / r.minutes : 1; r.kcal = Math.round((r.kcal || 0) * k); r.net = Math.round((r.net || 0) * k); }
      r.minutes = m;
    }
    await DB.put(e.store, r); S.form.recEdit = null; await loadAll(); toast('기록을 고쳤어요'); rerender();
  },
  recDel: async el => {
    if (!confirm('이 운동 기록을 지울까요? 되돌릴 수 없어요.')) return;
    await DB.del(el.dataset.store, +el.dataset.id); await loadAll(); toast('기록을 지웠어요'); rerender();
  },
  recDelSession: async el => {
    if (!confirm('이 날 운동 기록을 모두 지울까요? 되돌릴 수 없어요. (다음 차례 순서와 다음 목표는 그대로예요)')) return;
    const sid = +el.dataset.sid;
    for (const r of S.strength.filter(x => x.sessionId === sid)) await DB.del('strength', r.id);
    for (const r of S.cardio.filter(x => x.sessionId === sid)) await DB.del('cardio', r.id);
    await loadAll(); toast('이 날 기록을 지웠어요'); rerender();
  },
  resume: () => go(S.workout.phase === 'cardio' ? 'cardio' : S.workout.phase === 'done' ? 'summary' : 'workout'),
  discardDraft: () => { if (confirm('진행 중인 운동을 취소할까요? 기록은 저장되지 않아요.')) { S.workout = null; saveDraft(); rerender(); } },
  revert: el => revertSub(el.dataset.orig),
  warmEx: el => { S.workout.warm.ex = el.dataset.val; saveDraft(); rerender(); },
  restMin: () => { if (!S.rest) return; S.rest.min = true; $('#ovl-rest').classList.remove('active'); rerender(); window.scrollTo(0, 0); },
  restMax: () => { if (!S.rest) return; S.rest.min = false; renderRest(); $('#ovl-rest').classList.add('active'); },
  warmStart: () => { S.workout.warm.start = Date.now(); saveDraft(); rerender(); },
  warmDone: () => {
    const w = S.workout, typed = num((w.warm.res || {}).min);
    w.warm.minutes = typed ? Math.max(1, Math.round(typed)) : w.warm.start ? Math.max(1, Math.round((Date.now() - w.warm.start) / 60000)) : 5;
    afterWarm();
  },
  warmSkip: () => { S.workout.warm.minutes = 0; afterWarm(); },
  setW: el => adjustSet('w', +el.dataset.i, +el.dataset.d, +el.dataset.step),
  setR: el => adjustSet('r', +el.dataset.i, +el.dataset.d, +el.dataset.step),
  setDone,
  swStart: () => swStart(),
  swStop: () => swStop(),
  swReset: () => { const it = curItem(); it.sw = null; saveDraft(); rerender(); },
  addSet: () => { const it = curItem(); const last = it.sets[it.sets.length - 1]; it.sets.push({ w: last.w, r: last.r, done: false }); saveDraft(); rerender(); },
  toEval: () => go('eval'),
  startPlank,
  toggleAlt: () => { S.workout.showAlt = !S.workout.showAlt; rerender(); },
  substitute: el => substitute(el.dataset.id || el.dataset.to),
  altKeep: el => { S.workout.altKeep = el.dataset.val === '1'; saveDraft(); rerender(); },
  exList: () => { S.workout.showList = !S.workout.showList; saveDraft(); rerender(); if (S.workout.showList) window.scrollTo(0, 0); },
  exListFrom: () => { const w = S.workout; w.far = Math.max(w.far || 0, w.items.length - 1); w.returnPhase = w.phase; w.phase = 'strength'; w.showList = true; saveDraft(); go('workout'); window.scrollTo(0, 0); },
  jumpEx: el => jumpEx(+el.dataset.i),
  backToFront,
  editSet: el => { curItem().editSet = el.dataset.i === '' ? null : +el.dataset.i; saveDraft(); rerender(); },
  doneW: el => { const it = curItem(), x = it.sets[+el.dataset.i]; x.w = Math.max(x.bar || 0, Logic.weightStep(EX[it.exId], x.w, +el.dataset.d, rules())); saveDraft(); rerender(); },
  barType: el => setBarType(el.dataset.val),
  barKg: el => setBarKg(Math.max(0, barKgOf(barType(EX[curItem().exId])) + (+el.dataset.d) * 0.5)),
  doneR: el => { const x = curItem().sets[+el.dataset.i]; x.r = Math.max(1, x.r + (+el.dataset.d) * (+el.dataset.step)); saveDraft(); rerender(); },
  doneDel: el => { const it = curItem(); if (it.sets.length <= 1) { toast('세트가 하나뿐이에요'); return; } if (!confirm(`${+el.dataset.i + 1}세트를 지울까요?`)) return; it.sets.splice(+el.dataset.i, 1); it.editSet = null; saveDraft(); rerender(); },
  recAddOpen: el => { S.form.recAdd = { key: el.dataset.sid ? 's' + el.dataset.sid : 'd' + el.dataset.day, sid: el.dataset.sid ? +el.dataset.sid : null, day: el.dataset.day || null, where: el.dataset.where, exId: null, sets: [] }; S.form.recEdit = null; rerender(); },
  recAddClose: () => { S.form.recAdd = null; rerender(); },
  recAddKind: el => { S.form.recAdd.kind = el.dataset.val; rerender(); },
  recAddPick: el => {
    const f = S.form.recAdd, id = el.dataset.id;
    if (!id) { f.exId = null; rerender(); return; }
    const ex = EX[id];
    if (ex.cardio) { f.exId = id; f.kind = f.kind || 'cardio'; rerender(); return; }
    const n = S.next[id], pr = Logic.prescription(ex, S.profile.level, rules());
    f.exId = id; f.sets = Array.from({ length: 3 }, () => ({ w: n ? n.weight : ex.start, r: n ? n.reps : pr.lo })); rerender();
  },
  recAddSet: () => { const f = S.form.recAdd; const last = f.sets[f.sets.length - 1] || { w: EX[f.exId].start, r: 10 }; f.sets.push(Object.assign({}, last)); rerender(); },
  recAddSetDel: el => { const f = S.form.recAdd; if (f.sets.length <= 1) return; f.sets.splice(+el.dataset.i, 1); rerender(); },
  recAddSave: () => recAddSave(),
  fatApply: el => fatApply(el.dataset.mode),
  foodQ: el => foodSave(items => { const x = items[+el.dataset.i]; x.q = Math.max(0.5, Math.round(((x.q || 1) + (+el.dataset.d)) * 10) / 10); }),
  foodDel: el => foodSave(items => { items.splice(+el.dataset.i, 1); }),
  foodMove: el => { const d = +el.dataset.d; if (!d) S.form.foodDate = null; else { const t = new Date((S.form.foodDate || ymd()) + 'T12:00:00'); t.setDate(t.getDate() + d); const k = ymd(t); S.form.foodDate = k >= ymd() ? null : k; } S.form.foodTime = nowHM(); rerender(); },
  skipEx: () => { if (confirm('이 운동을 건너뛸까요?')) advanceItem(); },
  endEarly: () => {
    if (!confirm('운동을 여기서 끝내고 요약으로 갈까요?')) return;
    const c = S.workout.cardio;
    if (c && !c.finished && c.runStart) { c.elapsedMs += Date.now() - c.runStart; c.runStart = null; }
    if (c && !c.finished && (num(c.res && c.res.min) || cardioElapsed(c) >= 60)) { c.finished = true; c.rating = c.rating || 'ok'; }
    S.workout.phase = 'done'; saveDraft(); go('summary');
  },
  restAdj: el => { if (S.rest) { S.rest.end += (+el.dataset.d) * 1000; S.rest.total = Math.max(S.rest.total, (S.rest.end - Date.now()) / 1000); if (S.rest.end < Date.now()) endRest(false); else updateRestRing(); } },
  restSkip: () => endRest(false),
  rate: el => { const it = curItem(); it.rating = el.dataset.val; it.override = null; saveDraft(); rerender(); },
  toggleDrop: () => { const it = curItem(); it.applyDrop = !it.applyDrop; saveDraft(); rerender(); },
  evalNext,
  cardioSkip: () => { S.workout.cardio.skipped = true; S.workout.phase = 'done'; saveDraft(); go('summary'); },
  cardioForce: () => { const c = S.workout.cardio; c.force = true; c.fitMin = Math.max(c.fitMin, rules().cardioMinMinutes); autoMinutes(); saveDraft(); rerender(); },
  cardioEx: el => { const c = S.workout.cardio; if (c.exId !== el.dataset.val) c.res = { min: (c.res || {}).min }; c.exId = el.dataset.val; loadCardioSettings(); saveDraft(); rerender(); },
  cSet: el => {
    const c = S.workout.cardio; const k = el.dataset.k;
    const min = k === 'incline' || k === 'watts' ? 0 : 1;
    c.set[k] = Math.max(min, Math.round(((c.set[k] || 0) + (+el.dataset.d) * (+el.dataset.step)) * 10) / 10);
    autoMinutes(); saveDraft(); rerender();
  },
  cMin: el => { const c = S.workout.cardio; c.minutes = Math.max(5, c.minutes + (+el.dataset.d) * 5); c.manualMin = true; saveDraft(); rerender(); },
  cardioToggle: () => { unlockAudio(); const c = S.workout.cardio; if (c.runStart) { c.elapsedMs += Date.now() - c.runStart; c.runStart = null; } else c.runStart = Date.now(); saveDraft(); rerender(); },
  cardioDone: () => {
    const c = S.workout.cardio;
    if (c.runStart) { c.elapsedMs += Date.now() - c.runStart; c.runStart = null; }
    const typed = num(c.res && c.res.min);
    if (!typed && cardioElapsed(c) < 60) { toast('운동한 시간(분)을 입력해 주세요'); const f = $('#cr-min'); if (f) f.focus(); return; }
    const r = cardioResult(c);
    if (EX[c.exId].ctl === 'speed') { if (r.avg) c.set.speed = r.avg; if (r.incline != null) c.set.incline = r.incline; }
    if (c.exId === 'stair' && r.level) c.set.level = r.level;
    c.rating = c.rating || 'ok';
    c.finished = true; S.workout.phase = 'done'; saveDraft(); go('summary');
  },
  // 끝낸 유산소는 그때 계산한 값으로 묶어 두고 새 유산소를 시작
  cardioMore: () => {
    const w = S.workout, c = w.cardio;
    if (c && c.finished) w.cardios = [...(w.cardios || []), Object.assign({}, c, { fixed: cardioResult(c) })];
    w.cardio = null; w.phase = 'cardio'; initCardio(); go('cardio');
  },
  cardioMoreCancel: () => {
    const w = S.workout, c = w.cardio;
    if ((num(c.res && c.res.min) || cardioElapsed(c) >= 60) && !confirm('입력한 유산소를 지우고 요약으로 갈까요?')) return;
    w.cardio = w.cardios.pop(); w.phase = 'done'; saveDraft(); go('summary');
  },
  cardioEnd: () => { const c = S.workout.cardio; if (c.runStart) { c.elapsedMs += Date.now() - c.runStart; c.runStart = null; } c.finished = true; saveDraft(); rerender(); window.scrollTo(0, 0); },
  cardioKg: async el => { S.profile.machineKg = el.dataset.val === '1'; await DB.put('profile', S.profile); rerender(); },
  cardioGrip: async el => { const p = S.profile; p.grip = Object.assign({}, p.grip, { [S.workout.cardio.exId]: el.dataset.val }); await DB.put('profile', p); rerender(); },
  cardioRate: el => { S.workout.cardio.rating = el.dataset.val; saveDraft(); rerender(); },
  toSummary: () => { S.workout.phase = 'done'; saveDraft(); go('summary'); },
  saveSession,
  discardSession: () => { if (confirm('이번 운동을 저장하지 않고 나갈까요?')) { S.workout = null; saveDraft(); keepAwake(false); go('home'); } },
  wStep: el => { S.form.wInput = Math.max(20, Math.round((S.form.wInput + (+el.dataset.d) * 0.1) * 10) / 10); rerender(); },
  saveWeight,
  delWeight: async el => { if (!confirm(`${el.dataset.date} 체중 기록을 지울까요?`)) return; await DB.del('weight', el.dataset.date); await loadAll(); rerender(); },
  theme: async el => {
    try { localStorage.setItem('theme', el.dataset.val); } catch (e) { /* 무시 */ }
    if (S.profile) { S.profile.theme = el.dataset.val; await DB.put('profile', S.profile); }
    else document.documentElement.dataset.theme = el.dataset.val;
    applyTheme();
    // 처음 설정 화면은 입력한 값이 지워지지 않게 버튼만 바꿈
    if (S.screen === 'setup') { const b = document.querySelector('[data-act=toggleTheme]'); if (b) b.outerHTML = themeToggle(); }
    else rerender();
  },
  toggleTheme: el => { el.dataset.val = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; ACT.theme(el); },
  saveRules: async () => {
    const r = {};
    document.querySelectorAll('[data-rule]').forEach(i => { const v = num(i.value); if (v != null && v >= 0) r[i.dataset.rule] = v; });
    S.profile.rules = r; await DB.put('profile', S.profile); toast('추천 기준을 저장했어요'); rerender();
  },
  resetRules: async () => { if (!confirm('추천 기준 수치를 기본값으로 되돌릴까요?')) return; S.profile.rules = {}; await DB.put('profile', S.profile); toast('기본값으로 되돌렸어요'); rerender(); },
  exportBackup, importBackup,
  clearAll: async () => {
    if (!confirm('정말 모든 기록과 설정을 지울까요? 되돌릴 수 없어요.')) return;
    if (!confirm('마지막 확인: 백업 파일을 내보내 두셨나요? 지우기를 계속할까요?')) return;
    await DB.clearAll(); S.workout = null; saveDraft();
    await loadAll(); S.editMode = false; applyTheme(); go('setup');
  },
};

document.addEventListener('click', e => {
  const tab = e.target.closest('[data-tab]');
  if (tab) { if (tab.dataset.tab === 'food') S.form.foodTime = nowHM(); go(tab.dataset.tab); return; }
  const el = e.target.closest('[data-act]');
  if (!el || el.disabled) return;
  const fn = ACT[el.dataset.act];
  if (fn) fn(el, e);
});

// 숫자 직접 입력칸
const INPUT = {
  inSetW: (el, v) => setSetValue('w', +el.dataset.i, v),
  inSetP: (el, v) => { const s = curItem().sets[+el.dataset.i]; setSetValue('w', +el.dataset.i, (s.bar || 0) + Math.max(0, v)); },
  inDoneP: (el, v) => { const x = curItem().sets[+el.dataset.i]; x.w = Math.round(((x.bar || 0) + Math.max(0, v)) * 10) / 10; saveDraft(); rerender(); },
  inBarKg: async (el, v) => setBarKg(Math.max(0, Math.round(v * 10) / 10)),
  inSetR: (el, v) => setSetValue('r', +el.dataset.i, v),
  inDoneW: (el, v) => { curItem().sets[+el.dataset.i].w = Math.max(0, Math.round(v * 10) / 10); saveDraft(); rerender(); },
  inDoneR: (el, v) => { curItem().sets[+el.dataset.i].r = Math.max(1, Math.round(v)); saveDraft(); rerender(); },
  inNextW: (el, v) => { const it = curItem(); const r = computeResult(it); it.override = { weight: Math.max(0, Math.round(v * 10) / 10), reps: r.reps }; saveDraft(); rerender(); },
  inNextR: (el, v) => { const it = curItem(); const r = computeResult(it); it.override = { weight: r.weight, reps: Math.max(1, Math.round(v)) }; saveDraft(); rerender(); },
  inRtW: (el, v) => { S.form.rtEdit.w = Math.max(0, Math.round(v * 10) / 10); rerender(); },
  inRtR: (el, v) => { S.form.rtEdit.r = Math.max(1, Math.round(v)); rerender(); },
  inCSet: (el, v) => { const c = S.workout.cardio; c.set[el.dataset.k] = Math.max(0, Math.round(v * 10) / 10); autoMinutes(); saveDraft(); rerender(); },
  inCMin: (el, v) => { const c = S.workout.cardio; c.minutes = Math.max(1, Math.round(v)); c.manualMin = true; saveDraft(); rerender(); },
  inWeight: (el, v) => { S.form.wInput = Math.max(20, Math.round(v * 10) / 10); rerender(); },
};
document.addEventListener('change', e => {
  const el = e.target.closest('[data-input]');
  if (!el) return;
  const v = num(el.value);
  if (v == null) { rerender(); return; }
  INPUT[el.dataset.input](el, v);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-rec]'); if (!el || !S.form.recEdit) return;
  const k = el.dataset.rec;
  if (k === 'min') S.form.recEdit.minutes = el.value;
  else if (['level', 'km', 'kcal'].includes(k)) S.form.recEdit[k] = el.value;
  else S.form.recEdit.sets[+el.dataset.i][k] = el.value;
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-wres]'); if (!el || !S.workout || !S.workout.warm) return;
  (S.workout.warm.res || (S.workout.warm.res = {}))[el.dataset.wres] = el.value; saveDraft();
  const t = $('#w-calc'); if (t) t.innerHTML = warmCalcText(S.workout);
});
document.addEventListener('input', e => {
  const el = e.target.closest('[data-cres]'); if (!el || !S.workout || !S.workout.cardio) return;
  S.workout.cardio.res[el.dataset.cres] = el.value; saveDraft();
  const t = $('#c-calc'); if (t) t.innerHTML = cardioCalcText(S.workout.cardio);
});
document.addEventListener('change', async e => {
  if (!e.target.matches('[data-cmodel]') || !S.workout || !S.workout.cardio) return;
  const p = S.profile; p.machines = Object.assign({}, p.machines, { [S.workout.cardio.exId]: e.target.value }); await DB.put('profile', p); rerender();
});
document.addEventListener('focusin', e => { if (e.target.classList && e.target.classList.contains('val-input')) e.target.select(); });

setInterval(() => { if (S.screen === 'food' && !document.querySelector('#scr-food input:focus')) rerender(); }, 60000);
// 타이머 화면 갱신 (0.25초마다)
setInterval(() => {
  if (S.rest) {
    updateRestRing();
    const left = S.rest.end - Date.now();
    if (!S.rest.warned && left <= 10000) { S.rest.warned = true; if (!phoneAlarm()) { vibrate(200); beep(1); } }   // 10초 전 예고 (앱 소리 모드만)
    if (left <= 0) endRest(true);
  }
  timerNotify();   // 상태표시줄 남은 시간 (1초마다)
  const w = S.workout;
  if (!w) return;
  if (w.phase === 'warmup' && w.warm.start) {
    const t = $('#warm-timer'); if (t && S.screen === 'workout') t.textContent = mmss((Date.now() - w.warm.start) / 1000);
    if (!w.warm.alerted && Date.now() - w.warm.start >= 5 * 60000) { w.warm.alerted = true; saveDraft(); strongAlert('준비운동 5분 완료!', '준비운동 완료를 누르고 근력 운동을 시작하세요'); }
  }
  if (S.screen === 'workout' && w.phase === 'strength' && !S.rest) swTick();
  if (w.cardio && w.cardio.runStart) {   // 다른 화면을 보고 있어도 목표 시간 알림
    const c = w.cardio, el = cardioElapsed(c);
    const t = S.screen === 'cardio' && $('#c-timer'); if (t) t.textContent = mmss(el);
    if (c.intensity === 'high') {
      const ph = intervalPhase(el);
      const pe = S.screen === 'cardio' && $('#c-phase'); if (pe) pe.textContent = ph.name;
      if (c.lastPhase && c.lastPhase !== ph.key) ringOnce(ph.name, '인터벌 구간이 바뀌었어요', ph.fast ? 1.5 : 1);
      c.lastPhase = ph.key;
    }
    if (!c.goalAlerted && el >= c.minutes * 60) { c.goalAlerted = true; strongAlert('목표 시간 완료!', '유산소 끝 버튼을 눌러 평가해 주세요'); saveDraft(); }
  }
}, 250);

// =========================================================
// 식단: 먹은 것 대략 입력 → 하루 칼로리·단백질, 공복 시간
// =========================================================
const nowHM = () => { const d = new Date(); return `${pad2(d.getHours())}:${pad2(d.getMinutes())}`; };
const foodDay = date => (S.food || []).find(f => f.date === date) || { date, items: [] };
const itemKcal = x => Math.round(x.kcal * (x.q || 1));
// 예전 기록(food)과 새 기록(mealLogs)을 합친 하루 합계 — mealDayTotals는 meals.js
const dayKcal = date => mealDayTotals(date).kcal.sum;
const dayProtein = date => Math.round(mealDayTotals(date).protein_g.sum);
// 모든 식사 시각(시간순)
function mealTimes() {
  const out = [];
  (S.food || []).forEach(f => f.items.forEach(x => out.push(new Date(`${f.date}T${x.t}:00`).getTime())));
  (S.meals || []).forEach(m => out.push(new Date(`${m.date}T${m.time}:00`).getTime()));
  return [...new Set(out)].sort((a, b) => a - b);
}
const hm = ms => { const m = Math.max(0, Math.round(ms / 60000)); return `${Math.floor(m / 60)}시간${m % 60 ? ` ${m % 60}분` : ''}`; };
// 고른 날의 공복: 전날 마지막 식사 → 이날 첫 식사
function fastInfo(date) {
  const ts = mealTimes(), d0 = new Date(date + 'T00:00:00').getTime(), d1 = d0 + 86400000;
  const first = ts.find(t => t >= d0 && t < d1);
  const before = [...ts].reverse().find(t => t < (first || d0));
  const last = ts.length ? ts[ts.length - 1] : null;
  return { first, before, gap: first && before ? first - before : null, last };
}
function foodTargets() {
  const g = goal();
  const body = latestBody(), f = body ? Logic.fatPlan(body, S.profile) : null;
  return { intake: g.intake, maintain: g.maintain, protein: f ? Math.round(f.protein[0] / 10) * 10 : Math.round(S.profile.weight * 1.6) };
}
function foodStatus(k, T) {
  if (k <= T.intake) return { lv: 'good', t: `목표까지 ${kc(T.intake - k)}kcal 남았어요` };
  if (k <= T.maintain) return { lv: 'caution', t: `목표보다 ${kc(k - T.intake)}kcal 많아요 · 살은 안 쪄도 감량이 느려져요` };
  return { lv: 'bad', t: `유지 칼로리보다 ${kc(k - T.maintain)}kcal 많아요 · 이대로면 살이 찌는 쪽이에요` };
}
// 홈에 보이는 작은 식단 카드
function foodMini() {
  const today = ymd(), k = dayKcal(today), T = foodTargets(), st = foodStatus(k, T), fi = fastInfo(today);
  const fasting = fi.last && fi.last <= Date.now() ? Date.now() - fi.last : null;
  return `<div class="card"><div class="card-title">오늘 식단 <button class="btn small" data-tab="food">＋ 먹은 것 넣기</button></div>
    <div class="kv"><span>먹은 칼로리</span><span><b class="lv-${st.lv}">${kc(k)}</b> / 목표 ${kc(T.intake)}kcal</span>
      ${fasting != null && fasting > 3600000 ? `<span>지금 공복</span><span><b>${hm(fasting)}</b>째</span>` : ''}
      ${fi.gap ? `<span>어젯밤~오늘 첫 끼</span><span>${hm(fi.gap)} 공복</span>` : ''}</div></div>`;
}
// 식단 화면(RENDER.food)은 js/meals.js에 있습니다.
async function foodSave(fn) {
  const date = S.form.foodDate || ymd();
  const day = foodDay(date); const items = day.items.map(x => Object.assign({}, x));
  fn(items); items.sort((a, b) => a.t.localeCompare(b.t));
  if (items.length) await DB.put('food', { date, items }); else await DB.del('food', date);
  await loadAll(); rerender();
}
document.addEventListener('input', e => {
  const el = e.target;
  if (el.matches && el.matches('[data-foodtime]')) { S.form.foodTime = el.value; return; }
});

// 홈: 맞춤 운동 플랜 (profile.plan에 저장된 내용)
function planCard() {
  const pl = S.profile.plan; if (!pl) return '';
  const today = ymd(), days = Math.floor((new Date(today) - new Date(pl.start)) / 86400000);
  const wk = days >= 0 ? Math.floor(days / 7) + 1 : 0;
  const cp = (pl.checkpoints || []).find(c => c.date >= today);
  return `<details class="card" ${S.form.planOpen ? 'open' : ''} data-plan>
    <summary><span><b>내 운동 플랜</b> <span class="small muted">${wk > 0 ? `${wk}주차 / ${pl.weeks}주` : `${pl.start.slice(5).replace('-', '/')} 시작`}</span></span></summary>
    ${cp ? `<div class="notice info slim">다음 점검 <b>${cp.date.slice(5).replace('-', '/')}</b> · 목표 체중 약 <b>${cp.kg}kg</b> · 인바디 다시 재기</div>` : ''}
    ${pl.sections.map(sec => `<div class="small bold" style="margin-top:var(--sp-3)">${sec.t}</div><ul class="small" style="margin:var(--sp-1) 0 0">${sec.l.map(x => `<li>${x}</li>`).join('')}</ul>`).join('')}
    <p class="xs muted" style="margin-bottom:0">${pl.note || ''}</p>
  </details>`;
}
document.addEventListener('toggle', e => { if (e.target.matches && e.target.matches('[data-plan]')) S.form.planOpen = e.target.open; }, true);

// 1회만: 2026-12-02 시작 맞춤 플랜 (백업 분석 결과를 이 사용자 기록에만 적용 · 수치는 기기 안 기록으로 계산)
async function fixOnce20261202Plan() {
  const p = S.profile;
  if (p.plan20261202 || p.createdAt !== '2026-11-19T13:42:10.640Z') return;
  const kg = p.weight;
  // ① 트레드밀 경사 30·40% → 3·4%로 바로잡고 칼로리 다시 계산 (트레드밀 경사는 0~15%)
  for (const r of S.cardio.filter(x => x.exId === 'treadmill' && ((x.incline || 0) > 15 || (x.set && x.set.incline > 15)))) {
    const inc = Math.round(((r.incline > 15 ? r.incline : r.set.incline)) / 10 * 10) / 10;
    r.set = Object.assign({}, r.set, { incline: inc }); if (r.incline != null) r.incline = inc;
    const met = Logic.cardioMET('treadmill', r.intensity || 'low', { speed: r.avgSpeed || r.set.speed, incline: inc }, kg).met;
    r.met = met; r.kcal = Math.round(Logic.kcal(met, kg, r.minutes)); r.net = Math.round(Logic.netKcal(met, kg, r.minutes));
    if (r.kcalSource) r.kcalSource = `계산값 (MET ${met})`;
    await DB.put('cardio', r);
  }
  const tn = S.next['cardio:treadmill:low'];
  if (tn && tn.set && tn.set.incline > 15) { tn.set.incline = Math.round(tn.set.incline / 10 * 10) / 10; await DB.put('next', tn); }
  // ② '쉬움'이었거나 목표 횟수 끝(15회)에 닿은 운동은 무게를 올림
  const bump = { squat: [25, 10], lat_pulldown: [25, 10], one_arm_row: [6, 10], leg_curl: [20, 10], standing_calf: [10, 12], db_shoulder: [6, 12], side_lateral: [2, 12] };
  for (const [id, [w, r]] of Object.entries(bump)) {
    const n = S.next[id];
    if (n && n.updated > '2026-12-01T23:59') continue;   // 그 뒤에 직접 바꾼 건 그대로
    await DB.put('next', { key: id, weight: w, reps: r, hardStreak: 0, manual: true, updated: new Date().toISOString() });
  }
  // ③ 목표: 인바디 기준 체지방률 표준 가운데까지, 하루 섭취가 기초대사량 밑으로 안 내려가는 속도 (값은 기기 안 기록으로 계산)
  const body = latestBody(), f = body && Logic.fatPlan(body, p);
  if (!f || f.mode !== 'loss') return;
  const W0 = f.W;
  p.target = f.targetW; p.weeks = f.weeks;
  p.rules = Object.assign({}, p.rules, { cardioMinMinutes: f.cardioMin });
  p.fatGoal = { from: body.date, pct: f.mid, finalPct: f.mid };
  const g = Logic.goalCheck(p, Logic.rules(p));
  const start = new Date(2026, 11, 2), dAt = w => ymd(new Date(start.getTime() + w * 7 * 86400000 - 86400000));
  const sd = s2 => `${+s2.slice(5, 7)}/${+s2.slice(8)}`;
  const cps = [4, 8, 12, 16].filter(w => w <= f.weeks).map(w => ({ date: dAt(w), kg: Math.round((W0 - f.weekly * w) * 10) / 10 }));
  if (f.weeks % 4) cps.push({ date: dAt(f.weeks), kg: f.targetW });
  const end = dAt(f.weeks);
  const sess = new Set([...S.strength, ...S.cardio].map(x => x.sessionId)).size;
  const firstDay = S.weights.length ? S.weights[0] : null, lastDay = S.weights.length ? S.weights[S.weights.length - 1] : null;
  const gain = firstDay && lastDay ? Math.round((lastDay.kg - firstDay.kg) * 10) / 10 : 0;
  const goodAbd = (body.visceral == null || body.visceral < 10) && (body.whr == null || body.whr < 0.9);
  p.plan = {
    start: ymd(start), weeks: f.weeks, checkpoints: cps,
    sections: [
      { t: `목표 (${sd(ymd(start))} ~ ${end.slice(0, 4)}/${sd(end)}, ${f.weeks}주)`, l: [
        `체중 <b>${fmt(W0)}kg → ${fmt(f.targetW)}kg</b> · 체지방률 <b>${f.pct}% → 약 ${f.mid}%</b> (체지방 약 ${fmt(f.loss)}kg만 빼고 근육은 지키기)`,
        `주당 약 ${fmt(f.weekly)}kg씩 천천히 — 하루 섭취가 기초대사량(약 ${kc(g.bmr)}kcal) 밑으로 안 내려가는 속도예요`,
        goodAbd ? '내장지방·복부지방률은 정상이라, 지금은 <b>체지방률</b>만 낮추면 돼요' : '내장지방·복부지방도 높아요. 유산소와 식단을 꾸준히 지키세요'] },
      { t: `주 ${p.freq}회 순서 (앱이 차례대로 알려 줘요)`, l: [
        currentCycle().slice(S.routine.pointer % currentCycle().length).concat(currentCycle().slice(0, S.routine.pointer % currentCycle().length)).map(k => Logic.DAYS[k].name).join(' → '),
        `이틀 연속 하면 하루 쉬기 · 바쁜 주에도 <b>최소 ${Math.max(3, p.freq - 1)}회</b>${sess ? ` (지난 기록은 ${sess}회였어요)` : ''}`,
        `매번: 준비운동 5분 → 근력 20~35분 → 유산소 <b>최소 ${f.cardioMin}분</b> (총 1시간 안쪽)`] },
      { t: '근력 강도', l: [
        '무게는 2~3회 여유(RPE 7~8)로 · 목표 횟수 끝(15회)을 채우면 다음엔 무게 한 칸 올리기',
        `쉬움이었던 운동은 무게를 올려 두었어요: <b>${Object.keys(bump).filter(id => !['db_shoulder', 'side_lateral'].includes(id)).map(id => `${EX[id].name} ${bump[id][0]}kg`).join(' · ')}</b>`,
        '감량 중에도 무게를 줄이지 않는 게 근육을 지키는 핵심이에요'] },
      { t: '유산소', l: [
        '트레드밀: 시속 6~6.5km, <b>경사 4~8%</b> 빠르게 걷기 (경사는 0~15% 사이 숫자예요)',
        '천국의 계단(주로): 기계 화면의 <b>METs 6~7</b>(분당 약 3~3.5층)로 · 숨이 차지만 대화는 되는 정도 · 끝나면 시간·레벨·층수·METs 입력',
        `1회 운동 목표 순소모 약 <b>${kc(g.sessionTarget)}kcal</b> — 앱이 근력·유산소로 나눠 시간을 정해요`] },
      { t: '식단', l: [
        `하루 섭취 약 <b>${kc(g.intake)}kcal</b> (유지 칼로리 약 ${kc(g.maintain)}kcal에서 하루 약 ${kc(g.dailyDelta)}kcal 덜 먹기)`,
        `단백질 하루 <b>${Math.round(f.protein[0] / 10) * 10}g 이상</b> (끼니마다 손바닥 1~2개 크기 고기·생선·달걀·두부)`,
        `물 하루 ${(Math.round(W0 * 0.03 * 10) / 10)}~${(Math.round(W0 * 0.035 * 10) / 10)}L · 술·야식 줄이기`] },
      { t: '점검', l: [
        `체중: 아침 공복·화장실 다녀온 뒤 주 2~3회${gain >= 1 ? ` (최근 +${fmt(gain)}kg은 운동 시작 직후 생기는 수분 변화일 수 있어요)` : ''}`,
        `인바디: 4주마다 같은 조건 (${cps.map(c => sd(c.date)).join(' · ')})${body.smm ? ` — 골격근량 ${fmt(body.smm)}kg 유지가 목표` : ''}`] },
    ],
    note: `${sd(body.date)} 기록(운동 ${sess}회·인바디)을 분석해 만든 플랜이에요. 트레드밀 경사가 15%를 넘게 들어간 기록은 10으로 나눠 바로잡고 칼로리를 다시 계산했어요. 설정에서 목표를 바꾸면 계획도 따라 바뀌어요.`,
  };
  p.plan20261202 = true; p.cardioPref = 'stair'; p.stairPref1 = true;
  S.form.planOpen = true;
  await DB.put('profile', p);
  await loadAll();
}

// 1회만: 새 헬스장에서 천국의 계단을 주로 하기로 함 → 유산소 기본 기구를 계단으로, 플랜 문구 갱신
async function fixOnceStairPref() {
  const p = S.profile;
  if (p.stairPref1 || p.createdAt !== '2026-11-19T13:42:10.640Z') return;
  p.cardioPref = 'stair'; p.stairPref1 = true;
  if (p.plan) p.plan.sections.forEach(sec => { sec.l = sec.l.map(x => x.startsWith('천국의 계단') ? '천국의 계단(주로): 기계 화면의 <b>METs 6~7</b>(분당 약 3~3.5층)로 · 숨이 차지만 대화는 되는 정도 · 끝나면 시간·레벨·층수·METs 입력' : x); });
  await DB.put('profile', p);
}

// 1회만: 2026-12-01에 건너뛰고 따로 한 '레그 스쿼트 머신 15kg × 12·13·15회'를 그날 기록에 넣음 (사용자 요청)
async function fixOnce20261201() {
  if (S.profile.fix20261201 || !EX.leg_squat) return;
  const day = '2026-12-01', want = [12, 13, 15];
  const same = r => r.sets && r.sets.length === 3 && r.sets.every((x, i) => x.w === 15 && x.r === want[i]);
  const dayRows = [...S.strength, ...S.cardio].filter(x => dayKeyOf(x.date) === day);
  if (dayRows.length && !S.strength.some(x => x.exId === 'leg_squat' && dayKeyOf(x.date) === day)) {
    const typed = S.strength.find(x => dayKeyOf(x.date) === day && same(x) && x.manual);
    if (typed) { typed.exId = 'leg_squat'; await DB.put('strength', typed); }   // 직접 넣은 스쿼트 기록이 있으면 운동만 바꿈
    else {
      const base = dayRows[0], ex = EX.leg_squat, kg = S.profile.weight, met = Logic.strengthMET(ex, 'ok', 15).met;
      await DB.put('strength', { date: base.date, sessionId: base.sessionId, dayKey: base.dayKey, sessionMin: base.sessionMin, exId: 'leg_squat', sets: want.map(r => ({ w: 15, r })), unit: '회', rating: null, calib: false, minutes: 8, kcal: Math.round(Logic.kcal(met, kg, 8)), net: Math.round(Logic.netKcal(met, kg, 8)), met, manual: true });
    }
    if (!S.next.leg_squat) await DB.put('next', { key: 'leg_squat', weight: 15, reps: 15, hardStreak: 0, manual: true, updated: new Date().toISOString() });
  }
  if (dayRows.length || Date.now() > new Date(2026, 11, 20).getTime()) { S.profile.fix20261201 = true; await DB.put('profile', S.profile); }
  await loadAll();
}

// ---------- 시작 ----------
(async function boot() {
  try {
    await loadAll();
  } catch (e) {
    document.body.innerHTML = '<p style="padding:24px">이 브라우저에서는 저장소를 열 수 없어요. 사생활 보호(시크릿) 모드라면 일반 모드로 열어 주세요.</p>';
    return;
  }
  applyTheme();
  if (!S.profile) { go('setup'); }
  else {
    if (S.profile.rules && (S.profile.rulesVersion || 1) < 2) {
      for (const [k, old] of Object.entries(OLD_RULE_DEFAULTS)) if (S.profile.rules[k] === old) delete S.profile.rules[k];
    }
    if ((S.profile.rulesVersion || 1) < 2) { S.profile.rulesVersion = 2; await DB.put('profile', S.profile); }
    if (!S.routine) { S.routine = { key: 'me', subs: {}, pointer: 0, sig: currentCycle().join(',') }; await DB.put('routine', S.routine); }
    // 분할 구성이 바뀌었으면(앱 업데이트 등) 첫 차례부터
    const sig = currentCycle().join(',');
    if (S.routine.sig !== sig) { S.routine.sig = sig; S.routine.pointer = 0; S.routine.ahead = []; await DB.put('routine', S.routine); }
    try { await fixOnce20261201(); } catch (e) { /* 다음에 다시 시도 */ }
    try { await fixOnce20261202Plan(); } catch (e) { /* 다음에 다시 시도 */ }
    try { await fixOnceStairPref(); } catch (e) { /* 다음에 다시 시도 */ }
    S.workout = loadDraft();
    go('home');
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* 오프라인 기능 없이 동작 */ });
  }
})();
