/* =========================================================
   식사 기록 잊음 알림 (점심·저녁)
   - 최근 30일 기록으로 점심·저녁 평균 시각을 구하고,
     평균 + 설정한 시간(기본 60분)이 지나도 그 끼니 기록이 없으면 상태표시줄 알림 1번
   - 앱 화면(js/meals.js)과 서비스 워커(sw.js) 양쪽에서 씁니다 → DOM·S 같은 화면 변수를 쓰지 않음
   - 하루 끼니마다 한 번만: 'meal-remind' 캐시에 보낸 표시를 남김 (화면·서비스 워커 공용)
   ========================================================= */
const Remind = (() => {
  const MEALS = { lunch: '점심', dinner: '저녁' };
  const DAYS = 30, MIN_DAYS = 5, WINDOW_MIN = 180;   // 평균은 5일 이상 기록이 있을 때만, 알림은 3시간 안에서만
  const pad = n => String(n).padStart(2, '0');
  const ymdOf = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const toMin = hm => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
  const hmOf = min => `${pad(Math.floor(min / 60) % 24)}:${pad(Math.round(min % 60))}`;
  // 시각 → 끼니 (Nutri.mealOf와 같은 기준, 서비스 워커에는 Nutri가 없어서 따로 둠)
  function mealOf(hm) {
    const t = toMin(hm || '12:00');
    if (t >= 240 && t < 660) return 'breakfast';
    if (t >= 660 && t < 900) return 'lunch';
    if (t >= 900 && t < 1020) return 'snack';
    if (t >= 1020 && t < 1260) return 'dinner';
    return 'snack';
  }
  // 기록 모으기: 새 기록(mealLogs) + 예전 기록(food) → [{ date, time, meal }]
  function entries(meals, food) {
    const out = [];
    (meals || []).forEach(m => out.push({ date: m.date, time: m.time, meal: m.meal || mealOf(m.time) }));
    (food || []).forEach(f => (f.items || []).forEach(x => out.push({ date: f.date, time: x.t, meal: mealOf(x.t) })));
    return out;
  }
  // 끼니별 평균 시각 (날마다 그 끼니의 첫 기록 시각만 씀)
  function averages(meals, food, now = new Date()) {
    const from = new Date(now); from.setDate(from.getDate() - DAYS); const fromKey = ymdOf(from), today = ymdOf(now);
    const first = {};
    entries(meals, food).forEach(e => {
      if (!MEALS[e.meal] || e.date < fromKey || e.date >= today) return;   // 오늘은 빼고 계산
      const k = e.meal + '|' + e.date, t = toMin(e.time);
      if (first[k] == null || t < first[k]) first[k] = t;
    });
    const res = {};
    Object.keys(MEALS).forEach(meal => {
      const xs = Object.entries(first).filter(([k]) => k.startsWith(meal + '|')).map(([, v]) => v);
      res[meal] = xs.length >= MIN_DAYS ? { avg: Math.round(xs.reduce((a, b) => a + b, 0) / xs.length), days: xs.length } : { avg: null, days: xs.length };
    });
    return res;
  }
  // 지금 알려야 할 끼니 목록
  function due(meals, food, settings, now = new Date()) {
    if (!settings || !settings.on) return [];
    const delay = settings.delay == null ? 60 : settings.delay, today = ymdOf(now), nowMin = now.getHours() * 60 + now.getMinutes();
    const av = averages(meals, food, now), todays = entries(meals, food).filter(e => e.date === today);
    return Object.keys(MEALS).filter(meal => {
      const a = av[meal].avg; if (a == null) return false;
      const at = a + delay;
      if (nowMin < at || nowMin > at + WINDOW_MIN) return false;
      return !todays.some(e => e.meal === meal);
    });
  }
  // 오늘 이 끼니 알림을 이미 보냈는지 (Cache API: 화면과 서비스 워커가 같이 봄)
  const flagUrl = (meal, now) => `./__meal-remind/${ymdOf(now)}/${meal}`;
  async function sentToday(meal, now = new Date()) { try { const c = await caches.open('meal-remind'); return !!(await c.match(flagUrl(meal, now))); } catch (e) { return false; } }
  async function markSent(meal, now = new Date()) { try { const c = await caches.open('meal-remind'); await c.put(flagUrl(meal, now), new Response('1')); } catch (e) { /* 무시 */ } }
  // 알림 띄우기 (reg = ServiceWorkerRegistration)
  async function notifyDue(reg, meals, food, settings, now = new Date()) {
    const list = due(meals, food, settings, now), shown = [];
    for (const meal of list) {
      if (await sentToday(meal, now)) continue;
      const av = averages(meals, food, now)[meal];
      await reg.showNotification(`${MEALS[meal]} 기록을 아직 안 했어요`, {
        body: `평소 ${MEALS[meal]}은 ${hmOf(av.avg)}쯤 드셨어요. 드셨으면 식사 탭에서 넣어 주세요.`,
        tag: 'meal-remind-' + meal, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { tab: 'food' },
      });
      await markSent(meal, now); shown.push(meal);
    }
    return shown;
  }
  return { MEALS, averages, due, notifyDue, hmOf, mealOf };
})();
