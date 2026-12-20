/* =========================================================
   식단 계획 + 장보기 (SPEC v2.1 §7-8·7-9, 단계 7)
   - 구조 기준: 식사구성안 2020판(js/data/food-guide-2020.js). 2025판이 나오면 그 파일만 바꿉니다.
   - 만드는 방식: AI 없이 규칙으로
       하루 목표 kcal(앱 계산 그대로) → 가장 가까운 권장식사패턴 → 식품군 횟수를 끼니에 나눔
       → 식품별 1회 분량 표로 g을 정함 → 최근 기록에서 낮았던 영양소가 많은 식품을 먼저 고름
   - 영양 값은 국가표준식품성분표(foods-ingr) 값 × g 으로만 계산합니다. 값이 없으면 모름(null) 그대로.
   - 저장: IndexedDB mealPlans(계획), groceryLists(장보기). 백업 파일에 함께 들어갑니다.
   - 식단 탭의 '기록/분석/레시피' 옆에 '식단 계획' 작은 탭을 얹습니다. 기존 화면 코드는 건드리지 않습니다.
   - 일반 건강 목적의 참고 식단입니다. 질환·복용약·임신 등은 대상이 아니며 진단·치료 표현을 쓰지 않습니다.
   ========================================================= */
const Plan = (() => {
  const G = FOOD_GUIDE, GR = G.groups;
  const MEALS = ['breakfast', 'lunch', 'snack', 'dinner'];
  const MEAL_NAME = { breakfast: '아침', lunch: '점심', snack: '간식', dinner: '저녁' };
  const MAIN = ['breakfast', 'lunch', 'dinner'];
  const WKEY = { breakfast: 'b', lunch: 'l', dinner: 'd' };
  const TIME = { breakfast: '08:00', lunch: '12:30', snack: '15:30', dinner: '18:30' };
  const IDX = {};
  GR.forEach(g => G.foods[g].forEach(f => { IDX[f.id] = Object.assign({ group: g }, f); }));
  const perServ = f => f.g / f.serv;                    // 1회 분량의 g
  const STEP = { grain: 0.5, protein: 0.5, veg: 1, fruit: 1, milk: 0.5, fat: 1 };

  // 같은 씨앗이면 같은 식단 (다시 그려도 바뀌지 않게)
  function rng(seed) { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; }
  const addDays = (d, n) => { const t = new Date(d + 'T12:00:00'); t.setDate(t.getDate() + n); return ymd(t); };

  // 패턴: 19세 미만은 A(우유 2회), 그 외 B (표42)
  const patternType = p => (p && p.age != null && p.age < 19) ? 'A' : 'B';
  function pickRow(kcal, type) {
    const rows = type === 'A' ? G.patternA : G.patternB;
    return rows.reduce((b, r) => Math.abs(r[0] - kcal) < Math.abs(b[0] - kcal) ? r : b, rows[0]);
  }
  const rowServ = r => ({ grain: r[1], protein: r[2], veg: r[3], fruit: r[4], milk: r[5], fat: r[6] });

  // total을 비중대로 unit 단위로 나눔 (큰 나머지 순)
  function split(total, weights, unit) {
    const n = Math.round(total / unit), ws = weights.reduce((a, b) => a + b, 0);
    if (!ws) return weights.map(() => 0);
    const raw = weights.map(w => n * w / ws), fl = raw.map(Math.floor);
    const order = raw.map((r, i) => [r - fl[i], i]).filter((x, i) => weights[i] > 0).sort((a, b) => b[0] - a[0]);
    for (let k = 0, left = n - fl.reduce((a, b) => a + b, 0); k < left; k++) fl[order[k % order.length][1]]++;
    return fl.map(x => x * unit);
  }

  // 식품군 횟수 → 끼니별 횟수
  function allocate(serv, outMeals, outDiff) {
    const A = {}; MEALS.forEach(m => { A[m] = { grain: 0, protein: 0, veg: 0, fruit: 0, milk: 0, fat: 0 }; });
    const mains = MAIN.filter(m => !outMeals.includes(m));
    const W = { grain: [.3, .35, .35], protein: [.25, .375, .375], veg: [.2, .4, .4], fat: [0, .5, .5] };
    // 외식 끼니는 빼고, 외식으로 더(덜) 먹는 만큼 남은 끼니의 곡류를 줄임(늘림): 곡류 1회 = 300kcal (표43)
    let grain = serv.grain;
    if (outMeals.length) {
      const share = MAIN.reduce((s, m, i) => s + (outMeals.includes(m) ? W.grain[i] : 0), 0);
      grain = serv.grain * (1 - share) - (outDiff || 0) / G.groupKcal.grain;
      grain = Math.max(0.5 * mains.length, grain);
    }
    ['grain', 'protein', 'veg', 'fat'].forEach(g => {
      const ws = MAIN.map((m, i) => outMeals.includes(m) ? 0 : W[g][i]);
      const tot = g === 'grain' ? grain : outMeals.length ? serv[g] * ws.reduce((a, b) => a + b, 0) / W[g].reduce((a, b) => a + b, 0) : serv[g];
      split(tot, ws, STEP[g]).forEach((v, i) => { A[MAIN[i]][g] = v; });
    });
    A.snack.fruit = serv.fruit;
    if (serv.milk >= 2 && !outMeals.includes('breakfast')) { A.breakfast.milk = 1; A.snack.milk = serv.milk - 1; } else A.snack.milk = serv.milk;
    return A;
  }

  // ---------- 고르기 ----------
  function lowNutrients(p) {
    if (typeof Ana === 'undefined') return [];
    const t = ymd();
    let sm = Ana.summary('week', t);
    if (sm.days < 3) sm = Ana.summary('month', t);
    if (sm.days < 3) return [];
    return Ana.MICRO.map(k => ({ k, R: Ana.ref(k, p) })).map(x => Object.assign(x, { j: Ana.judge(x.k, sm.avg[x.k], x.R) }))
      .filter(x => x.j.lv === 'caution' && x.j.pct != null).sort((a, b) => a.j.pct - b.j.pct).slice(0, 3)
      .map(x => ({ k: x.k, base: x.j.base }));
  }
  function freqMap() {
    const fr = {}; (S.meals || []).forEach(m => { if (m.foodId) fr[m.foodId] = (fr[m.foodId] || 0) + 1; }); return fr;
  }
  const okFood = (f, ctx) => !ctx.excluded.includes(f.id) && (!f.months || f.months.includes(ctx.month)) && Nutri.get(f.id);
  function score(f, meal, ctx) {
    const hasW = f.b != null || f.l != null || f.d != null;      // 과일·우유·기름은 끼니 비중 없이 고름
    const w = meal === 'snack' || !hasW ? (f.w || 1) : (f[WKEY[meal]] || 0);
    if (!w) return 0;
    const food = Nutri.get(f.id); let boost = 1;
    ctx.lows.forEach(l => { const v = food.per[l.k]; if (v != null && l.base) boost += Math.min(0.5, v * perServ(f) / 100 / l.base); });
    const fr = ctx.freq[f.id] ? 1.3 : 1;
    const last = ctx.used[f.id];
    const rep = last == null ? 1 : last === ctx.day ? 0.05 : last === ctx.day - 1 ? 0.4 : 1;
    return w * boost * fr * rep * (0.6 + 0.8 * ctx.rand());
  }
  function pick(group, meal, ctx, not = [], serv = 1) {
    let best = null, bs = 0;
    G.foods[group].forEach(f => {
      if (f.kimchi || not.includes(f.id) || !okFood(f, ctx)) return;
      if (f.piece && Math.abs(serv * perServ(f) / f.piece[0] - Math.round(serv * perServ(f) / f.piece[0])) > 0.01) return;   // 반 개는 빼기
      const s = score(f, meal, ctx); if (s > bs) { bs = s; best = f; }
    });
    return best;
  }
  function gramsOf(f, serv) { const g = serv * perServ(f); return g >= 20 ? Math.round(g / 5) * 5 : Math.round(g); }
  function foodItem(f, serv, date, meal) {
    return { date, meal, group: IDX[f.id].group, id: f.id, name: f.name, serv, g: gramsOf(f, serv), place: 'home' };
  }

  // 레시피 1인분이 식품군 몇 회인지: 재료 kcal ÷ 식품군 1회 kcal (표43). 2인분 표(출처값)의 절반
  function recipeServ(r) {
    const out = { grain: 0, protein: 0, veg: 0, fruit: 0, milk: 0, fat: 0 };
    r.servings['2'].ingredients.forEach(i => {
      if (i.g == null || !i.foodId) return;
      const f = Nutri.get(i.foodId), grp = f && G.catGroup[f.cat];
      if (!grp || f.per.kcal == null) return;
      out[grp] += f.per.kcal * i.g / 100 / 2 / G.groupKcal[grp];
    });
    GR.forEach(g => { out[g] = Math.round(out[g] * 10) / 10; });
    return out;
  }
  const recipes = () => (typeof Recipe !== 'undefined' ? Recipe.list : []);

  // 하루 식단
  function genDay(plan, date, dayIdx, ctx) {
    const serv = rowServ(plan.pattern.row);
    const outs = plan.constraints.outMeals.filter(o => o.date === date).map(o => o.meal);
    const outDiff = outs.reduce((s, m) => { const o = outKcal(m); return s + (o == null ? 0 : o - planMealKcal(serv, m)); }, 0);
    const A = allocate(serv, outs, outDiff);
    Object.assign(ctx, { day: dayIdx });
    const items = [];
    const use = it => { items.push(it); if (it.id) ctx.used[it.id] = dayIdx; };
    // 저녁: 이틀에 한 번 레시피 1인분 (레시피에 든 식품군 횟수만큼 반찬을 덜 넣음)
    const rs = recipes().filter(r => r.category !== '나물·무침' && !plan.constraints.excludedFoods.includes('recipe:' + r.id));   // 나물은 곁반찬이라 저녁 한 끼 몫에서 뺌
    if (rs.length && dayIdx % 2 === 0 && !outs.includes('dinner')) {
      const r = rs[Math.floor(dayIdx / 2 + plan.seed) % rs.length], rv = recipeServ(r);
      use({ date, meal: 'dinner', group: 'recipe', recipeId: r.id, id: `recipe:${r.id}:2`, name: r.name, servings: 1, place: 'home', groupServ: rv });
      // 레시피가 저녁 몫보다 많으면 넘친 만큼 점심 → 아침에서 덜어 하루 횟수를 맞춤
      ['grain', 'protein', 'veg', 'fat'].forEach(g => {
        let over = rv[g] - A.dinner[g];
        A.dinner[g] = Math.max(0, Math.round((A.dinner[g] - rv[g]) / STEP[g]) * STEP[g]);
        // 단, 끼니마다 최소한은 남김(점심 단백질 1회·채소 2회, 아침 0.5회·1회, 곡류 0.5회). 그래도 넘치면 그만큼은 하루 횟수를 넘김
        ['lunch', 'breakfast'].forEach(m => {
          if (over < STEP[g] / 2 || outs.includes(m)) return;
          const keep = Math.min(A[m][g], { grain: 0.5, protein: m === 'lunch' ? 1 : 0.5, veg: m === 'lunch' ? 2 : 1, fat: 0 }[g]);
          const cut = Math.max(0, Math.min(A[m][g] - keep, Math.round(over / STEP[g]) * STEP[g]));
          if (cut > 0) { A[m][g] -= cut; over -= cut; }
        });
      });
    }
    MEALS.forEach(meal => {
      if (outs.includes(meal)) {
        const k = outKcal(meal);
        items.push({ date, meal, place: 'out', name: '외식', kcal: k, planKcal: planMealKcal(serv, meal) });
        return;
      }
      const a = A[meal];
      if (a.grain > 0) { const f = pick('grain', meal, ctx); if (f) use(foodItem(f, a.grain, date, meal)); }
      if (a.protein > 0) {
        const parts = a.protein >= 2 ? split(a.protein, [1, 1], 0.5) : [a.protein], got = [];
        parts.forEach(s => { const f = pick('protein', meal, ctx, got, s); if (f) { got.push(f.id); use(foodItem(f, s, date, meal)); } });
      }
      if (a.veg > 0) {
        let rest = a.veg; const got = [];
        if (meal !== 'breakfast') {
          const k = G.foods.veg.filter(f => f.kimchi && okFood(f, ctx));
          if (k.length) { const f = k[(dayIdx + (meal === 'dinner' ? 1 : 0)) % k.length]; use(foodItem(f, 1, date, meal)); rest--; }
        }
        if (rest > 0) split(rest, Array(Math.min(rest, meal === 'breakfast' ? 2 : 3)).fill(1), 1)
          .forEach(s => { const f = pick('veg', meal, ctx, got); if (f) { got.push(f.id); use(foodItem(f, s, date, meal)); } });
      }
      if (a.fruit > 0) {
        const got = [];
        split(a.fruit, Array(Math.min(a.fruit, 2)).fill(1), 1).forEach(s => { const f = pick('fruit', meal, ctx, got); if (f) { got.push(f.id); use(foodItem(f, s, date, meal)); } });
      }
      if (a.milk > 0) { const f = pick('milk', meal, ctx); if (f) use(foodItem(f, a.milk, date, meal)); }
      if (a.fat > 0) { const f = pick('fat', meal === 'breakfast' ? 'lunch' : meal, Object.assign({}, ctx, { used: {} })); if (f) use(foodItem(f, a.fat, date, meal)); }
    });
    return items;
  }
  // 식사구성안 기준(표43)의 끼니 kcal
  function planMealKcal(serv, meal) {
    const A = allocate(serv, [], 0);
    return GR.reduce((s, g) => s + A[meal][g] * G.groupKcal[g], 0);
  }
  // 외식 평균 kcal: 지금까지 '외식'으로 넣은 끼니(날짜·끼니별 합)의 평균. 같은 끼니 기록이 없으면 모든 외식 끼니
  function outKcal(meal) {
    const by = {};
    (S.meals || []).filter(m => m.place === 'out').forEach(m => {
      const k = m.date + '|' + m.meal, v = m.nutrients_snapshot && m.nutrients_snapshot.kcal;
      by[k] = by[k] || { meal: m.meal, kcal: 0, ok: true };
      if (v == null) by[k].ok = false; else by[k].kcal += v;
    });
    const all = Object.values(by).filter(x => x.ok), same = all.filter(x => x.meal === meal), xs = same.length ? same : all;
    return xs.length ? Math.round(xs.reduce((s, x) => s + x.kcal, 0) / xs.length) : null;
  }
  function ctxOf(plan) {
    return { rand: rng(plan.seed), used: {}, excluded: plan.constraints.excludedFoods, lows: plan.lows || [], freq: freqMap(), month: new Date(plan.startDate + 'T12:00:00').getMonth() + 1, day: 0 };
  }

  function create({ start, days, prev }) {
    const p = S.profile, target = foodTargets().intake, type = patternType(p), row = pickRow(target, type);
    const plan = {
      startDate: start, days, targetKcal: target, guide: G.edition, pattern: { type, kcal: row[0], row },
      macroRange: typeof KDRI_2025 !== 'undefined' ? KDRI_2025.amdr : null, status: 'draft', seed: (Date.now() % 100000) + 1,
      constraints: { excludedFoods: prev ? prev.constraints.excludedFoods.slice() : [], outMeals: [] },
      lows: lowNutrients(p), items: [], createdAt: new Date().toISOString(),
    };
    const ctx = ctxOf(plan);
    for (let i = 0; i < days; i++) plan.items.push(...genDay(plan, addDays(start, i), i, ctx));
    return plan;
  }
  // 하루만 다시 (외식 지정·해제 때). 다른 날은 그대로
  function regenDay(plan, date) {
    const i = Math.round((new Date(date + 'T12:00:00') - new Date(plan.startDate + 'T12:00:00')) / 86400000);
    const ctx = ctxOf(plan); ctx.rand = rng(plan.seed + i * 7919 + plan.constraints.outMeals.length);
    plan.items.filter(x => x.date === addDays(date, -1) && x.id).forEach(x => { ctx.used[x.id] = i - 1; });
    const keepEaten = plan.items.filter(x => x.date === date && x.eaten);
    const fresh = genDay(plan, date, i, ctx).filter(x => !keepEaten.some(e => e.meal === x.meal));
    plan.items = plan.items.filter(x => x.date !== date || x.eaten).concat(fresh);
    sortItems(plan);
  }
  function sortItems(plan) {
    const gi = g => g === 'recipe' ? -1 : GR.indexOf(g);
    plan.items.sort((a, b) => a.date.localeCompare(b.date) || MEALS.indexOf(a.meal) - MEALS.indexOf(b.meal) || gi(a.group) - gi(b.group));
  }

  // ---------- 영양 ----------
  function itemNut(it) {
    if (it.place === 'out') { const o = {}; Nutri.KEYS.forEach(k => { o[k] = null; }); o.kcal = it.kcal == null ? it.planKcal : it.kcal; return o; }
    const f = Nutri.get(it.id); if (!f) return null;
    return it.group === 'recipe' ? Nutri.portion(f.per, 'serving', { servings: it.servings }) : Nutri.portion(f.per, f.basis, { amount: it.g });
  }
  function daySum(plan, date, meal) {
    const rows = plan.items.filter(x => x.date === date && (!meal || x.meal === meal)).map(x => ({ nut: itemNut(x) || {} }));
    return Nutri.sum(rows);
  }
  // 식품군 횟수 합 (레시피는 재료로 센 값)
  function dayGroups(plan, date) {
    const o = { grain: 0, protein: 0, veg: 0, fruit: 0, milk: 0, fat: 0 };
    plan.items.filter(x => x.date === date && x.place !== 'out').forEach(x => {
      if (x.group === 'recipe') GR.forEach(g => { o[g] += (x.groupServ[g] || 0) * x.servings; }); else o[x.group] += x.serv;
    });
    GR.forEach(g => { o[g] = Math.round(o[g] * 10) / 10; });
    return o;
  }

  // ---------- 고치기 ----------
  function swap(plan, it) {
    if (it.group === 'recipe') {
      const rs = recipes().filter(r => r.category !== '나물·무침' && !plan.constraints.excludedFoods.includes('recipe:' + r.id));   // 나물은 곁반찬이라 저녁 한 끼 몫에서 뺌
      if (rs.length < 2) return false;
      const r = rs[(rs.findIndex(x => x.id === it.recipeId) + 1) % rs.length];
      Object.assign(it, { recipeId: r.id, id: `recipe:${r.id}:2`, name: r.name, groupServ: recipeServ(r) });
      return true;
    }
    const ctx = ctxOf(plan), list = G.foods[it.group].filter(f => okFood(f, ctx) && !!f.kimchi === !!IDX[it.id].kimchi);
    const inMeal = plan.items.filter(x => x.date === it.date && x.meal === it.meal && x !== it).map(x => x.id);
    const usable = list.filter(f => !inMeal.includes(f.id) && (it.meal === 'snack' || IDX[it.id].kimchi || (f.b == null && f.l == null && f.d == null) || f[WKEY[it.meal]] > 0));
    const pool = usable.length ? usable : list.filter(f => !inMeal.includes(f.id));
    if (!pool.length) return false;
    const cur = pool.findIndex(f => f.id === it.id), f = pool[(cur + 1) % pool.length];
    if (f.id === it.id) return false;
    Object.assign(it, { id: f.id, name: f.name, g: gramsOf(f, it.serv) });
    return true;
  }
  function setServ(it, d) {
    if (it.group === 'recipe') { it.servings = Math.max(0.5, Math.min(3, it.servings + d * 0.5)); return; }
    it.serv = Math.max(0.5, Math.min(6, it.serv + d * 0.5)); it.g = gramsOf(IDX[it.id], it.serv);
  }
  function exclude(plan, it) {
    const key = it.group === 'recipe' ? 'recipe:' + it.recipeId : it.id, name = it.name;
    if (!plan.constraints.excludedFoods.includes(key)) plan.constraints.excludedFoods.push(key);
    plan.items.filter(x => (x.group === 'recipe' ? 'recipe:' + x.recipeId : x.id) === key && !x.eaten).forEach(x => {
      if (!swap(plan, x)) plan.items.splice(plan.items.indexOf(x), 1);
    });
    return name;
  }
  const exName = key => key.startsWith('recipe:') ? ((typeof Recipe !== 'undefined' && Recipe.get(key.slice(7))) || { name: key }).name : (IDX[key] || { name: key }).name;

  // ---------- 장보기 ----------
  // 쌀밥은 마른 쌀로 바꿔 적음: 쌀밥 210g = 백미 90g = 1회 (표44)
  const BUY = { 'rda:62': { name: '쌀(백미)', perServ: 90 } };
  const GROC_ORDER = ['grain', 'protein', 'veg', 'fruit', 'milk', 'fat', 'etc'];
  const GROC_NAME = Object.assign({}, G.groupName, { etc: '양념·기타' });
  function grocery(plan) {
    const map = new Map();
    const add = (key, name, group, g, unit, piece) => {
      const x = map.get(key) || { key, name, group, g: 0, unit: unit || 'g', some: false, piece };
      if (g == null) x.some = true; else x.g += g; map.set(key, x);
    };
    plan.items.filter(x => x.place === 'home').forEach(it => {
      if (it.group === 'recipe') {
        const r = Recipe.get(it.recipeId); if (!r) return;
        r.servings['2'].ingredients.forEach(i => {
          if (!i.foodId) return;   // 물
          const f = Nutri.get(i.foodId), side = i.role === 'seasoning' || i.role === 'liquid';
          const base = IDX[i.foodId], grp = base ? base.group : side ? 'etc' : (f && G.catGroup[f.cat]) || 'etc';
          add(i.foodId, base ? base.name : i.name, grp, i.g == null ? null : i.g * it.servings / 2, base ? base.unit : i.role === 'liquid' ? 'ml' : 'g', base && base.piece);
        });
        return;
      }
      const b = BUY[it.id], f = IDX[it.id];
      if (b) add(it.id, b.name, it.group, it.serv * b.perServ);
      else add(it.id, it.name, it.group, it.g, f.unit, f.piece);
    });
    return [...map.values()].map(x => ({
      key: x.key, name: x.name, group: x.group, unit: x.unit, checked: false, some: x.some && !x.g,
      g: x.g ? (x.g >= 50 ? Math.ceil(x.g / 10) * 10 : Math.ceil(x.g)) : null,
      count: x.piece && x.g ? Math.ceil(x.g / x.piece[0]) + x.piece[1] : null,
    })).sort((a, b) => GROC_ORDER.indexOf(a.group) - GROC_ORDER.indexOf(b.group) || a.name.localeCompare(b.name, 'ko'));
  }
  const qtyText = l => l.g == null ? '약간' : (l.g >= 1000 ? `${Math.round(l.g / 100) / 10}${l.unit === 'ml' ? 'L' : 'kg'}` : `${l.g}${l.unit}`) + (l.count ? ` (약 ${l.count})` : '');
  function groceryText(plan, list) {
    const head = `장보기 ${md(plan.startDate)}${plan.days > 1 ? '~' + md(addDays(plan.startDate, plan.days - 1)) : ''} (${plan.days}일)`;
    const lines = [head];
    GROC_ORDER.forEach(g => {
      const ls = list.lines.filter(l => l.group === g); if (!ls.length) return;
      lines.push(`[${GROC_NAME[g]}]`); ls.forEach(l => lines.push(`${l.checked ? '☑' : '☐'} ${l.name} ${qtyText(l)}`));
    });
    return lines.join('\n');
  }
  const md = d => { const t = new Date(d + 'T12:00:00'); return `${t.getMonth() + 1}/${t.getDate()}`; };

  return { MEALS, MEAL_NAME, MAIN, TIME, IDX, G, create, regenDay, sortItems, itemNut, daySum, dayGroups, swap, setServ, exclude, exName,
    grocery, groceryText, qtyText, GROC_ORDER, GROC_NAME, outKcal, planMealKcal, rowServ, pickRow, patternType, recipeServ, addDays, md, allocate, split };
})();

// ---------- 저장 (IndexedDB mealPlans · groceryLists) ----------
const PLAN = { plans: null, lists: null };
async function planLoad() {
  PLAN.plans = await DB.all('mealPlans'); PLAN.lists = await DB.all('groceryLists');
}
// 백업 불러오기·기록 저장 뒤 다시 읽기: 기존 loadAll 뒤에 계획도 읽음
const planPrevLoadAll = loadAll;
loadAll = async function () { await planPrevLoadAll(); await planLoad(); };
const curPlan = () => (PLAN.plans || []).filter(p => p.status !== 'done').sort((a, b) => (b.id || 0) - (a.id || 0))[0] || null;
const curList = p => p && (PLAN.lists || []).filter(l => l.planId === p.id).sort((a, b) => b.id - a.id)[0] || null;
async function planSave(p) { const id = await DB.put('mealPlans', p); if (p.id == null) p.id = id; await planLoad(); }

// ---------- 화면 ----------
const planPrevRender = RENDER.food;
RENDER.food = () => {
  const F = S.form;
  if (F.foodView !== 'plan') {
    planPrevRender();
    const row = document.querySelector('#scr-food > .choice');
    if (row) row.insertAdjacentHTML('beforeend', '<button type="button" data-act="foodView" data-val="plan">식단 계획</button>');
    return;
  }
  if (!PLAN.plans) { planLoad().then(() => { if (S.form.foodView === 'plan') rerender(); }); }
  const p = curPlan();
  $('#scr-food').innerHTML = `<div class="choice" style="margin-bottom:var(--sp-3)">
      <button type="button" data-act="foodView" data-val="rec">기록</button>
      <button type="button" data-act="foodView" data-val="ana">분석</button>
      <button type="button" data-act="foodView" data-val="rcp">레시피</button>
      <button type="button" data-act="foodView" data-val="plan" class="on">식단 계획</button></div>
    ${!PLAN.plans ? '<p class="small muted">불러오는 중…</p>' : (!p || F.planNew) ? planSetupView(p) : F.planView === 'groc' ? planGrocView(p) : planView(p)}`;
};

function planBasisText(row, type, target) {
  return `식사구성안 ${Plan.G.edition}판 · 권장식사패턴 ${type} ${kc(row[0])}kcal 표 <span class="xs muted">(하루 목표 ${kc(target)}kcal에 가장 가까운 표)</span>`;
}
function planSetupView(prev) {
  const F = S.form, T = foodTargets(), type = Plan.patternType(S.profile), row = Plan.pickRow(T.intake, type), sv = Plan.rowServ(row);
  const days = F.planDays || 7, start = F.planStart || 'today';
  return `<div class="eyebrow">식사</div><h1 style="margin:0">식단 계획 만들기</h1>
    <div class="card" style="margin-top:var(--sp-3)">
      <div class="card-title">기준</div>
      <p class="small" style="margin-top:0">${planBasisText(row, type, T.intake)}</p>
      <div class="ana-tbl"><table><thead><tr><th>식품군</th><th>하루 횟수</th><th>1회 대략</th></tr></thead><tbody>
        ${Plan.G.groups.map(g => `<tr><td>${Plan.G.groupName[g]}</td><td>${sv[g]}회</td><td>${Plan.G.groupKcal[g]}kcal</td></tr>`).join('')}
      </tbody></table></div>
      <p class="xs muted" style="margin-bottom:0">하루 목표 칼로리는 앱이 이미 계산한 값을 그대로 써요. ${type === 'B' ? '성인은 우유·유제품 1회인 패턴 B' : '19세 미만은 우유·유제품 2회인 패턴 A'}를 써요.</p>
    </div>
    <div class="card">
      <div class="field"><label>기간</label><div class="choice">${[[1, '하루'], [7, '7일']].map(([v, t]) => `<button type="button" data-act="planOpt" data-k="planDays" data-val="${v}" class="${days === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <div class="field"><label>시작</label><div class="choice">${[['today', '오늘부터'], ['tomorrow', '내일부터']].map(([v, t]) => `<button type="button" data-act="planOpt" data-k="planStart" data-val="${v}" class="${start === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
      <button class="btn primary big" style="margin-top:var(--sp-3)" data-act="planMake">식단 만들기</button>
      ${prev ? '<button class="btn ghost" style="margin-top:var(--sp-2)" data-act="planCancelNew">지금 계획으로 돌아가기</button>' : ''}
      <p class="xs muted" style="margin-bottom:0">아침·점심·저녁 + 간식으로 짜요. 만든 뒤 음식 바꾸기·양 조절·빼기, 외식 끼니 지정을 할 수 있어요.${prev && prev.constraints.excludedFoods.length ? ` 지금 계획에서 뺀 음식 ${prev.constraints.excludedFoods.length}개는 새 계획에서도 빼요.` : ''}</p>
    </div>
    <p class="xs muted">일반 건강 목적의 참고 식단이에요. 질환이 있거나 약을 먹는 중, 임신 중이면 이 계획 대신 담당 의료진과 상의하세요.</p>
    ${planSourceNote()}`;
}
function planSourceNote() {
  const G = Plan.G;
  return `<p class="xs muted">기준: <a href="${esc(G.url)}" target="_blank" rel="noopener noreferrer">${esc(G.title)}</a> ${esc(G.pages)} (보건복지부·한국영양학회, ${esc(G.license)}). 2025판 식사구성안이 나오면 바꿀 예정이에요. 영양은 국가표준식품성분표 값으로 계산한 거예요.</p>`;
}

function planView(p) {
  const F = S.form, dates = Array.from({ length: p.days }, (_, i) => Plan.addDays(p.startDate, i));
  const date = dates.includes(F.planDate) ? F.planDate : (dates.includes(ymd()) ? ymd() : dates[0]);
  F.planDate = date;
  const sm = Plan.daySum(p, date), gs = Plan.dayGroups(p, date), sv = Plan.rowServ(p.pattern.row), T = foodTargets();
  const full = ['carb_g', 'protein_g', 'fat_g'].every(k => sm[k].have === sm[k].total && sm[k].total);
  const e = full ? { c: 4 * sm.carb_g.sum, p: 4 * sm.protein_g.sum, f: 9 * sm.fat_g.sum } : null, es = e ? e.c + e.p + e.f : 0;
  const am = p.macroRange, pct = v => Math.round(v / es * 100);
  const inR = (v, r) => v >= r[0] && v <= r[1];
  const hasOut = p.items.some(x => x.date === date && x.place === 'out');
  const list = curList(p);
  const lowTxt = (p.lows || []).map(l => Nutri.LABEL[l.k][0]).join('·');
  return `<div class="eyebrow">식단 계획 · ${p.status === 'active' ? '확정' : '초안'}</div>
    <h1 style="margin:0">${Plan.md(p.startDate)}${p.days > 1 ? ' ~ ' + Plan.md(dates[dates.length - 1]) : ''} 식단</h1>
    <p class="small" style="margin:var(--sp-2) 0 0">${planBasisText(p.pattern.row, p.pattern.type, p.targetKcal)}</p>
    <div class="row" style="gap:var(--sp-2);margin-top:var(--sp-3);flex-wrap:wrap">
      ${p.status === 'active' ? `<button class="btn primary" data-act="planGroc">장보기 목록${list ? ` (${list.lines.filter(l => !l.checked).length})` : ''}</button>` : '<button class="btn primary" data-act="planConfirm">확정하고 장보기 목록 만들기</button>'}
      <button class="btn" data-act="planNew">새로 만들기</button>
    </div>
    ${p.days > 1 ? `<div class="chips">${dates.map(d => { const t = new Date(d + 'T12:00:00'); return `<button type="button" class="chip ${d === date ? 'on' : ''}" data-act="planDay" data-val="${d}">${t.getMonth() + 1}/${t.getDate()} ${'일월화수목금토'[t.getDay()]}</button>`; }).join('')}</div>` : ''}
    <div class="card" style="margin-top:var(--sp-3)">
      <div class="card-title">${korDate(date + 'T12:00:00')} 합계</div>
      ${[
        ['칼로리', `<b>${kc(sm.kcal.sum)}</b> / 목표 ${kc(p.targetKcal)}kcal`, hasOut ? '외식 포함' : ''],
        ['탄·단·지 비율', e ? `${[['c', 'carb'], ['p', 'protein'], ['f', 'fat']].map(([k, r]) => `<b class="${inR(pct(e[k]), am[r]) ? '' : 'lv-caution'}">${pct(e[k])}</b>`).join(' : ')}%` : '<span class="muted">계산 안 함</span>',
          e ? `기준 ${am.carb.join('~')} : ${am.protein.join('~')} : ${am.fat.join('~')}%` : '외식 끼니는 칼로리만 알아서 비율은 빼요'],
        ['단백질', sm.protein_g.have ? `<b>${Math.round(sm.protein_g.sum)}</b>g` : '모름', `앱 단백질 목표 ${T.protein}g${sm.protein_g.have < sm.protein_g.total ? ' · 외식 빼고' : ''}`],
        ['식이섬유', sm.fiber_g.have ? `<b>${Math.round(sm.fiber_g.sum)}</b>g` : '모름', ''],
        ['나트륨', sm.sodium_mg.have ? `<b>${kc(sm.sodium_mg.sum)}</b>mg` : '모름', `조리 때 넣는 소금·간장은 빠짐${p.items.some(x => x.date === date && x.group === 'recipe') ? ' (레시피는 포함)' : ''}`],
      ].map(([t, v, n]) => `<div style="padding:6px 0;border-top:1px solid var(--line)"><div class="row between small"><span>${t}</span><span>${v}</span></div>${n ? `<div class="xs muted" style="text-align:right">${n}</div>` : ''}</div>`).join('')}
      <details class="xs" style="margin-top:var(--sp-2)"><summary>식품군 횟수 (계획 / 표)</summary>
        <div class="ana-tbl"><table><tbody>${Plan.G.groups.map(g => `<tr><td>${Plan.G.groupName[g]}</td><td>${gs[g]} / ${sv[g]}회</td></tr>`).join('')}</tbody></table></div>
        <p class="muted" style="margin-bottom:0">레시피는 재료 칼로리를 식품군 1회 칼로리로 나눠 센 값이에요.${hasOut ? ' 외식 끼니는 횟수에서 빠지고, 그만큼 다른 끼니 밥 양을 맞췄어요.' : ''}</p></details>
    </div>
    ${Plan.MEALS.map(m => planMealCard(p, date, m)).join('')}
    <div class="card">
      <div class="card-title">이렇게 골랐어요</div>
      <ul class="xs" style="margin:0;padding-left:1.2em">
        <li>칼로리는 표에 맞춰 식품군 횟수를 끼니에 나눈 뒤, 식품별 1회 분량(원문 표)으로 g을 정했어요. 실제 칼로리는 성분표로 다시 계산해서 표 값과 조금 달라요.</li>
        <li>${lowTxt ? `최근 기록에서 기준보다 낮았던 <b>${esc(lowTxt)}</b>이 많은 식품을 먼저 골랐어요.` : '최근 기록이 3일보다 적거나 낮은 영양소가 없어서, 보완할 영양소는 따로 정하지 않았어요.'}</li>
        <li>같은 날 같은 식품은 피하고, 전날 먹은 것도 덜 고르게 했어요. 저녁은 이틀에 한 번 레시피 요리를 넣어요.</li>
      </ul>
    </div>
    ${p.constraints.excludedFoods.length ? `<div class="card"><div class="card-title">뺀 음식</div><div class="chips">${p.constraints.excludedFoods.map(k => `<button type="button" class="chip" data-act="planUnex" data-val="${esc(k)}">${esc(Plan.exName(k))} ✕</button>`).join('')}</div><p class="xs muted" style="margin-bottom:0">누르면 다시 넣을 수 있는 음식으로 돌아가요.</p></div>` : ''}
    <p class="xs muted">일반 건강 목적의 참고 식단이에요. 질환이 있거나 약을 먹는 중, 임신 중이면 담당 의료진과 상의하세요.</p>
    ${planSourceNote()}`;
}

function planMealCard(p, date, meal) {
  const F = S.form, its = p.items.map((x, i) => [x, i]).filter(([x]) => x.date === date && x.meal === meal);
  const out = its.find(([x]) => x.place === 'out');
  const sm = Plan.daySum(p, date, meal), allEaten = its.length && its.every(([x]) => x.eaten || x.place === 'out');
  const head = `<div class="card-title">${Plan.MEAL_NAME[meal]} <span class="small muted">${its.length ? `약 ${kc(sm.kcal.sum)}kcal` : ''}</span></div>`;
  const outBtn = Plan.MAIN.includes(meal) ? `<button class="btn small ${out ? 'on' : ''}" data-act="planOut" data-meal="${meal}">${out ? '외식 취소' : '외식으로'}</button>` : '';
  if (out) {
    const x = out[0];
    return `<div class="card">${head}
      <p class="small" style="margin-top:0">외식 끼니 · ${x.kcal != null ? `지금까지 외식 기록 평균 <b>${kc(x.kcal)}</b>kcal로 잡았어요.` : `외식 기록이 아직 없어 이 끼니 계획량(약 ${kc(x.planKcal)}kcal)으로 잡았어요.`}</p>
      <p class="xs muted">먹은 뒤 '기록' 탭에서 실제 메뉴를 넣어 주세요.</p>
      <div class="row" style="gap:var(--sp-2)">${outBtn}</div></div>`;
  }
  const rows = its.map(([x, i]) => {
    const n = Plan.itemNut(x), sel = F.planSel === i;
    const f = x.group !== 'recipe' && Plan.IDX[x.id];
    const amt = x.group === 'recipe' ? `${x.servings}인분` : `${x.g}${(f && f.unit) || 'g'}${f && f.piece ? ` (약 ${Math.round(x.g / f.piece[0] * 10) / 10}${f.piece[1]})` : ''} · ${x.serv}회`;
    return `<div class="food-row" data-act="planSel" data-i="${i}" style="cursor:pointer">
        <span class="nm">${x.eaten ? '✓ ' : ''}${esc(x.name)}${x.group === 'recipe' ? ' <span class="xs muted">레시피</span>' : ''}<br><span class="xs muted">${amt}</span></span>
        <span class="kc">${n && n.kcal != null ? kc(n.kcal) : '–'}</span></div>
      ${sel && !x.eaten ? `<div class="row" style="gap:6px;flex-wrap:wrap;padding:0 0 var(--sp-2)">
        <button class="btn small" data-act="planSwap" data-i="${i}">다른 음식으로</button>
        <button class="btn small" data-act="planAmt" data-i="${i}" data-d="-1" aria-label="양 줄이기">− 양</button>
        <button class="btn small" data-act="planAmt" data-i="${i}" data-d="1" aria-label="양 늘리기">+ 양</button>
        <button class="btn small" data-act="planDel" data-i="${i}">이 끼니에서 지우기</button>
        <button class="btn small" data-act="planEx" data-i="${i}">앞으로 빼기</button>
        ${x.group === 'recipe' ? `<button class="btn small" data-act="planRcp" data-id="${esc(x.recipeId)}">레시피 보기</button>` : ''}</div>` : ''}`;
  }).join('');
  return `<div class="card">${head}
    ${its.length ? rows : '<p class="small muted">이 끼니에 넣은 음식이 없어요.</p>'}
    <div class="row" style="gap:var(--sp-2);margin-top:var(--sp-2);flex-wrap:wrap">
      ${its.length ? `<button class="btn small primary" data-act="planAte" data-meal="${meal}" ${allEaten ? 'disabled' : ''}>${allEaten ? '기록함' : '먹었어요 (기록에 넣기)'}</button>` : ''}
      ${outBtn}</div></div>`;
}

function planGrocView(p) {
  const L = curList(p);
  if (!L) return '<p class="small muted">장보기 목록이 없어요.</p><button class="btn" data-act="planBack">‹ 식단으로</button>';
  const left = L.lines.filter(l => !l.checked).length;
  const days = p.days > 1 ? `${Plan.md(p.startDate)}~${Plan.md(Plan.addDays(p.startDate, p.days - 1))}` : Plan.md(p.startDate);
  return `<div class="row between"><button class="btn small" data-act="planBack">‹ 식단으로</button><span class="xs muted">${days} · ${p.days}일</span></div>
    <h1 style="margin:var(--sp-3) 0 0">장보기 목록</h1>
    <p class="small muted" style="margin:var(--sp-2) 0 0">남은 ${left}개 / 전체 ${L.lines.length}개 · 외식 끼니는 빠져 있어요.</p>
    ${Plan.GROC_ORDER.map(g => {
    const ls = L.lines.map((l, i) => [l, i]).filter(([l]) => l.group === g);
    if (!ls.length) return '';
    return `<div class="card"><div class="card-title">${Plan.GROC_NAME[g]}</div>${ls.map(([l, i]) => `<div class="row between" style="align-items:center">
        <label class="check-line" style="flex:1"><input type="checkbox" data-groc="${i}" ${l.checked ? 'checked' : ''}><span class="small" style="${l.checked ? 'text-decoration:line-through;opacity:.6' : ''}">${esc(l.name)} <b>${esc(Plan.qtyText(l))}</b></span></label>
        <button class="btn small ghost" data-act="grocDel" data-i="${i}" aria-label="${esc(l.name)} 지우기">✕</button></div>`).join('')}</div>`;
  }).join('')}
    <div class="row" style="gap:var(--sp-2);flex-wrap:wrap">
      <button class="btn primary" data-act="grocCopy">글자로 복사</button>
      <button class="btn" data-act="grocRebuild">식단에서 다시 만들기</button></div>
    <p class="xs muted">양은 계획한 g을 모두 더하고 10g 단위로 올린 값이에요. 쌀밥은 마른 쌀로 바꿔 적었어요(쌀밥 210g = 백미 90g, 식사구성안 표44). 레시피는 2인분 표 재료를 먹을 양만큼 나눠 더했어요. 가격은 넣지 않았어요.</p>`;
}

document.addEventListener('change', async e => {
  const el = e.target; if (!el.dataset || el.dataset.groc == null) return;
  const L = curList(curPlan()); if (!L) return;
  L.lines[+el.dataset.groc].checked = el.checked; await DB.put('groceryLists', L); await planLoad(); rerender();
});

async function planRebuildList(p, keepChecks) {
  const old = curList(p), lines = Plan.grocery(p);
  if (old && keepChecks) lines.forEach(l => { const o = old.lines.find(x => x.key === l.key); if (o) l.checked = o.checked; });
  const L = old ? Object.assign(old, { lines, createdAt: new Date().toISOString() }) : { planId: p.id, createdAt: new Date().toISOString(), lines };
  await DB.put('groceryLists', L); await planLoad();
}
const planItem = el => { const p = curPlan(); return p ? [p, p.items[+el.dataset.i]] : [null, null]; };

Object.assign(ACT, {
  planOpt: el => { S.form[el.dataset.k] = el.dataset.k === 'planDays' ? +el.dataset.val : el.dataset.val; rerender(); },
  planNew: () => { S.form.planNew = true; rerender(); window.scrollTo(0, 0); },
  planCancelNew: () => { S.form.planNew = false; rerender(); },
  planMake: async () => {
    const F = S.form, prev = curPlan(), start = F.planStart === 'tomorrow' ? Plan.addDays(ymd(), 1) : ymd();
    if (prev) { prev.status = 'done'; await DB.put('mealPlans', prev); }
    const p = Plan.create({ start, days: F.planDays || 7, prev });
    Plan.sortItems(p); await planSave(p);
    Object.assign(F, { planNew: false, planDate: start, planSel: null, planView: null });
    toast('식단을 만들었어요'); rerender(); window.scrollTo(0, 0);
  },
  planDay: el => { S.form.planDate = el.dataset.val; S.form.planSel = null; rerender(); },
  planSel: el => { S.form.planSel = S.form.planSel === +el.dataset.i ? null : +el.dataset.i; rerender(); },
  planSwap: async el => { const [p, it] = planItem(el); if (!it) return; if (!Plan.swap(p, it)) toast('바꿀 다른 음식이 없어요'); await planSave(p); rerender(); },
  planAmt: async el => { const [p, it] = planItem(el); if (!it) return; Plan.setServ(it, +el.dataset.d); await planSave(p); rerender(); },
  planDel: async el => { const [p, it] = planItem(el); if (!it) return; p.items.splice(p.items.indexOf(it), 1); S.form.planSel = null; await planSave(p); rerender(); },
  planEx: async el => {
    const [p, it] = planItem(el); if (!it) return;
    const name = Plan.exclude(p, it); Plan.sortItems(p); S.form.planSel = null; await planSave(p);
    toast(`${name}은(는) 앞으로 계획에서 빼요`); rerender();
  },
  planUnex: async el => { const p = curPlan(); p.constraints.excludedFoods = p.constraints.excludedFoods.filter(k => k !== el.dataset.val); await planSave(p); rerender(); },
  planRcp: el => { Object.assign(S.form, { foodView: 'rcp', rcpId: el.dataset.id, rcpN: 2, rcpEat: 1 }); rerender(); window.scrollTo(0, 0); },
  planOut: async el => {
    const p = curPlan(), date = S.form.planDate, meal = el.dataset.meal, O = p.constraints.outMeals;
    const i = O.findIndex(o => o.date === date && o.meal === meal);
    if (p.items.some(x => x.date === date && x.meal === meal && x.eaten)) { toast('이미 먹은 것으로 기록한 끼니예요'); return; }
    if (i >= 0) O.splice(i, 1); else O.push({ date, meal });
    Plan.regenDay(p, date); S.form.planSel = null; await planSave(p);
    toast(i >= 0 ? '외식을 취소하고 그날 계획을 다시 맞췄어요' : '외식 끼니로 바꾸고 그날 다른 끼니 양을 맞췄어요'); rerender();
  },
  // 계획 → 먹음: 그 끼니의 음식을 계획한 양 그대로 식사 기록에 넣음 (how: 'plan')
  planAte: async el => {
    const p = curPlan(), date = S.form.planDate, meal = el.dataset.meal;
    const its = p.items.filter(x => x.date === date && x.meal === meal && x.place === 'home' && !x.eaten);
    if (date > ymd()) { toast('아직 오지 않은 날이에요'); return; }
    let n = 0;
    for (const x of its) {
      const f = Nutri.get(x.id); if (!f) continue;
      const log = makeLog(f, x.group === 'recipe' ? { servings: x.servings, amount: null } : { servings: null, amount: x.g }, 'plan');
      Object.assign(log, { date, time: date === ymd() && meal === Nutri.mealOf(nowHM()) ? nowHM() : Plan.TIME[meal], meal, place: 'home', nameSnapshot: x.name });
      await DB.put('mealLogs', log); x.eaten = true; n++;
    }
    await planSave(p); await loadAll();
    toast(`${Plan.MEAL_NAME[meal]} ${n}가지를 기록에 넣었어요`); rerender();
  },
  planConfirm: async () => {
    const p = curPlan(); p.status = 'active'; await planSave(p); await planRebuildList(p, false);
    S.form.planView = 'groc'; toast('확정했어요. 장보기 목록을 만들었어요'); rerender(); window.scrollTo(0, 0);
  },
  planGroc: async () => { const p = curPlan(); if (!curList(p)) await planRebuildList(p, false); S.form.planView = 'groc'; rerender(); window.scrollTo(0, 0); },
  planBack: () => { S.form.planView = null; rerender(); },
  grocDel: async el => { const L = curList(curPlan()); L.lines.splice(+el.dataset.i, 1); await DB.put('groceryLists', L); await planLoad(); rerender(); },
  grocRebuild: async () => { await planRebuildList(curPlan(), true); toast('지금 식단으로 다시 만들었어요 (체크는 유지)'); rerender(); },
  grocCopy: async () => {
    const p = curPlan(), t = Plan.groceryText(p, curList(p));
    try { await navigator.clipboard.writeText(t); toast('복사했어요. 메모·메신저에 붙여 넣으세요'); }
    catch (e) { prompt('아래 글을 길게 눌러 복사하세요', t); }
  },
});
