/* =========================================================
   식단 탭: 식사 기록 (SPEC v2.1 단계 1, 단계1-설계.md)
   - 새 기록은 mealLogs 칸에, 예전 기록(food 칸)은 그대로 두고 함께 보여 줌
   - 검색 → 양(인분 또는 g/ml) → 넣기 / 직접 입력 / 달력으로 지난 날 보기
   app.js 다음에 불러옵니다 (S, $, kc, RENDER, ACT, INPUT 등을 씀).
   ========================================================= */
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// ---------- 하루 기록 (예전 + 새 기록을 한 줄 목록으로) ----------
// 반환: [{ kind: 'old'|'new', time, meal, name, nut, ... }]
function mealDayRows(date) {
  const rows = [];
  foodDay(date).items.forEach((x, i) => {
    const q = x.q || 1;
    const nut = {}; Nutri.KEYS.forEach(k => { nut[k] = null; });
    nut.kcal = Math.round(x.kcal * q);
    if (x.p != null) nut.protein_g = Math.round(x.p * q * 10) / 10;
    rows.push({ kind: 'old', i, x, time: x.t, meal: Nutri.mealOf(x.t), name: x.name, sub: x.unit || '', nut, q });
  });
  (S.meals || []).filter(m => m.date === date).forEach(m => {
    rows.push({ kind: 'new', log: m, time: m.time, meal: m.meal, name: m.nameSnapshot, nut: m.nutrients_snapshot || {} });
  });
  return rows.sort((a, b) => a.time.localeCompare(b.time));
}
const mealDayTotals = date => Nutri.sum(mealDayRows(date));

// 기록한 양 글자: "1.5인분" / "250g"
function amountText(m) {
  if (m.servings != null) return `${Nutri.fmtN(m.servings)}${m.place === 'store' ? '개' : '인분'}${m.amount != null ? ` (${Nutri.fmtN(m.amount)}${m.unit})` : ''}`;
  return m.amount != null ? `${Nutri.fmtN(m.amount)}${m.unit || 'g'}` : '';
}

// 자주 먹은 음식 횟수 (검색 순서에 씀)
function mealFreq() { const f = {}; (S.meals || []).forEach(m => { if (m.foodId) f[m.foodId] = (f[m.foodId] || 0) + 1; }); return f; }
// 최근 먹은 것 8개 (새 기록 먼저, 그다음 예전 기록 이름)
function mealRecent() {
  const out = [], seen = new Set();
  [...(S.meals || [])].sort((a, b) => (b.date + b.time).localeCompare(a.date + a.time)).forEach(m => {
    const key = m.foodId || 'n:' + m.nameSnapshot;
    if (seen.has(key) || out.length >= 8) return; seen.add(key); seen.add('n:' + m.nameSnapshot);
    out.push({ kind: 'new', m });
  });
  [...(S.food || [])].reverse().forEach(f => [...f.items].reverse().forEach(x => {
    if (seen.has('n:' + x.name) || out.length >= 8) return; seen.add('n:' + x.name);
    out.push({ kind: 'old', x });
  }));
  return out;
}

// ---------- 화면 ----------
RENDER.food = () => {
  const F = S.form;
  const date = F.foodDate || ymd(), isToday = date === ymd();
  if (!F.foodTime) F.foodTime = nowHM();
  if (!F.mealPlace) F.mealPlace = 'home';
  const rows = mealDayRows(date), tot = Nutri.sum(rows);
  const k = tot.kcal.sum, pr = Math.round(tot.protein_g.sum), T = foodTargets(), st = foodStatus(k, T), fi = fastInfo(date);
  const max = Math.max(T.maintain + 300, k), pct = v => Math.min(100, v / max * 100);
  const fasting = isToday && fi.last && fi.last <= Date.now() ? Date.now() - fi.last : null;
  const lastT = fi.last ? new Date(fi.last) : null;
  const macro = key => { const t = tot[key]; return t.have ? `<b>${Nutri.fmtN(t.sum)}g</b>${t.have < t.total ? ` <span class="xs muted">(${t.total}개 중 ${t.have}개)</span>` : ''}` : '<span class="muted">모름</span>'; };

  $('#scr-food').innerHTML = `
    <div class="eyebrow">식사</div>
    <div class="row between"><h1 style="margin:0">${isToday ? '오늘' : korDate(new Date(date + 'T00:00:00'))} 먹은 것</h1>
      <span class="row" style="gap:6px"><button class="btn small" data-act="foodMove" data-d="-1" aria-label="전날">‹</button>${isToday ? '' : '<button class="btn small" data-act="foodMove" data-d="0">오늘</button>'}<button class="btn small" data-act="foodMove" data-d="1" aria-label="다음 날" ${isToday ? 'disabled' : ''}>›</button><button class="btn small ${F.mealCal ? 'on' : ''}" data-act="mealCal" aria-label="달력 열기"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><rect x="3.5" y="5" width="17" height="15.5" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/></svg></button></span></div>
    ${F.mealCal ? mealCalendar(date) : ''}
    <div class="card" style="margin-top:var(--sp-3)">
      <div class="row between"><span class="small muted">먹은 칼로리</span><b style="font-size:var(--fs-xl)" class="lv-${st.lv}">${kc(k)}<small class="small muted"> kcal</small></b></div>
      <div class="food-bar"><span class="fill ${st.lv}" style="width:${pct(k)}%"></span>
        <i class="mk" style="left:${pct(T.intake)}%"></i><i class="mk" style="left:${pct(T.maintain)}%"></i></div>
      <div class="row between xs muted"><span>0</span><span>목표 ${kc(T.intake)}</span><span>유지 ${kc(T.maintain)}</span></div>
      <div class="notice ${st.lv === 'good' ? 'info' : st.lv === 'caution' ? 'warn' : 'danger'} slim">${st.t}</div>
      <div class="kv"><span>단백질</span><span><b class="${pr >= T.protein ? 'lv-good' : ''}">${pr}g</b> / ${T.protein}g 이상${tot.protein_g.have < tot.protein_g.total ? ` <span class="xs muted">(${tot.protein_g.total}개 중 ${tot.protein_g.have}개)</span>` : ''}</span>
        <span>탄수화물</span><span>${macro('carb_g')}</span>
        <span>지방</span><span>${macro('fat_g')}</span>
        <span>1,700 / 2,000</span><span>${k > 2000 ? '<b class="lv-bad">2,000 넘음</b>' : k > 1700 ? '<b class="lv-caution">1,700 넘음</b> · 2,000 안 넘음' : '1,700 안 넘음'}</span></div>
      <p class="xs muted" style="margin-bottom:0">'모름'은 값이 없는 기록이에요. 0으로 치지 않아요.</p>
    </div>
    <div class="card">
      <div class="card-title">공복 시간</div>
      <div class="kv">
        ${fasting != null ? `<span>지금 공복</span><span><b style="color:var(--primary)">${hm(fasting)}</b>째 <span class="xs muted">(마지막 ${korDate(lastT).split(' (')[0]} ${pad2(lastT.getHours())}:${pad2(lastT.getMinutes())})</span></span>
          <span>16시간 되는 때</span><span>${(() => { const t = new Date(fi.last + 16 * 3600000); return `${t.getDate() !== new Date().getDate() ? '내일 ' : ''}${pad2(t.getHours())}:${pad2(t.getMinutes())}`; })()}</span>` : ''}
        <span>${isToday ? '어젯밤 → 오늘' : '전날 → 이날'} 첫 끼</span><span>${fi.gap ? `<b>${hm(fi.gap)}</b> 공복` : '첫 끼를 넣으면 계산돼요'}</span>
      </div>
      <p class="xs muted" style="margin-bottom:0">마지막으로 먹은 시각부터 다음 첫 끼까지를 세요. 공복 시간보다 하루 총 칼로리가 감량에 더 중요해요.</p>
    </div>
    ${mealAddCard()}
    ${mealList(rows)}
    ${remindCard()}
    <p class="xs muted">영양 값: ${Nutri.META ? `${esc(Nutri.META.source)} · ${Nutri.META.fetched} 받음` : '식품 DB 없음'}${Nutri.META_INGR ? ` / 식재료: ${esc(Nutri.META_INGR.source)}` : ''}. '분석'은 실제로 잰 값, '수집'은 업체가 알려 준 값, '산출'은 재료 양으로 계산한 값이에요. 목표 ${kc(T.intake)}kcal는 감량 목표에서, 유지 ${kc(T.maintain)}kcal는 운동 포함 하루 소모에서 계산했어요.</p>`;
};

// 넣기 카드: 시각·끼니·집밥/외식 → 검색 → 양 → 넣기
function mealAddCard() {
  const F = S.form, meal = F.mealSel || Nutri.mealOf(F.foodTime);
  const seg = (act, cur, opts) => `<div class="choice">${opts.map(([v, t]) => `<button type="button" data-act="${act}" data-val="${v}" class="${cur === v ? 'on' : ''}">${t}</button>`).join('')}</div>`;
  const recent = mealRecent();
  return `<div class="card" id="meal-add">
    <div class="card-title">먹은 것 넣기</div>
    <div class="grid2"><div class="field"><label for="food-time">먹은 시각</label><input type="time" id="food-time" value="${F.foodTime}" data-foodtime></div>
      <div class="field"><label>어디서</label>${seg('mealPlace', F.mealPlace, [['home', '집밥'], ['out', '외식'], ['store', '편의점']])}</div></div>
    <div class="field"><label>끼니 <span class="muted">${F.mealSel ? '' : '(시각으로 자동)'}</span></label>${seg('mealSel', meal, Nutri.MEALS)}</div>
    ${F.mealPick ? mealPickPanel() : `
      ${recent.length ? `<div class="small bold">최근 먹은 것</div><div class="chips">${recent.map((r, i) => r.kind === 'new'
        ? `<button class="chip" data-act="mealRecent" data-i="${i}">${esc(r.m.nameSnapshot)} <span class="muted">${amountText(r.m)}</span></button>`
        : `<button class="chip" data-act="mealRecent" data-i="${i}">${esc(r.x.name)} <span class="muted">예전 ${kc(r.x.kcal)}</span></button>`).join('')}</div>` : ''}
      ${typeof aiPhotoBlock === 'function' ? aiPhotoBlock() : ''}
      <input type="search" class="meal-search" placeholder="음식 검색 (예: 김치찌개, 쌀밥, 아메리카노)" aria-label="음식 검색" value="${esc(F.mealQ || '')}" style="margin-top:var(--sp-3)">
      <label class="small check-line"><input type="checkbox" data-brand ${F.mealBrand ? 'checked' : ''}><span>프랜차이즈 메뉴도 찾기<br><span class="xs muted">빵집·카페·피자 등, 처음 켤 때 한 번 받아요</span></span></label>
      <div class="meal-res">${mealResults()}</div>
      <details style="margin-top:var(--sp-3)" ${F.mealManual ? 'open' : ''} data-manual><summary class="small">검색에 없으면 직접 입력</summary>${mealManualForm()}</details>
      <details style="margin-top:var(--sp-3)"><summary class="small">예전 간편 목록 (대략값)</summary><p class="xs muted" style="margin:var(--sp-2) 0 0">예전에 대략 정한 값이에요. 위 검색(식약처 값)을 먼저 써 주세요.</p>
        ${[...new Set(FOODS.map(f => f.cat))].map(c => `<div class="small bold" style="margin-top:var(--sp-3)">${c}</div><div class="chips">${FOODS.filter(f => f.cat === c).map(f => `<button class="chip" data-act="mealOldFood" data-id="${f.id}">${f.name} <span class="muted">${f.kcal}</span></button>`).join('')}</div>`).join('')}
      </details>`}
  </div>`;
}

function mealResults() {
  const F = S.form, q = (F.mealQ || '').trim();
  if (!q) return '';
  const st = F.mealPlace === 'store';
  const hit = Nutri.search(q, { place: F.mealPlace, withBrand: F.mealBrand && Nutri.brandReady(), withStore: st && Nutri.storeReady(), freq: mealFreq() });
  const wait = (F.mealBrand && !Nutri.brandReady() ? '<p class="small muted" style="margin-top:var(--sp-2)">프랜차이즈 메뉴를 받는 중이에요…</p>' : '')
    + (st && !Nutri.storeReady() ? '<p class="small muted" style="margin-top:var(--sp-2)">편의점 식품 목록을 받는 중이에요… (처음 한 번)</p>' : '');
  if (!hit.length) return wait + '<p class="small muted" style="margin-top:var(--sp-2)">찾는 음식이 없어요. 아래 "직접 입력"으로 넣어 주세요.</p>';
  return wait + hit.map(f => {
    const kcal = f.per.kcal == null ? null : Nutri.hasServing(f) && f.basis !== 'serving' ? Math.round(f.per.kcal * f.serving / 100) : Math.round(f.per.kcal);
    const kcalTxt = kcal == null ? '칼로리 모름' : f.basis === 'serving' ? `1인분 ${kc(kcal)}kcal` : Nutri.hasServing(f) ? `${f.servingWord || '1인분'} ${kc(kcal)}kcal` : `100${Nutri.unitOf(f)}당 ${kc(kcal)}kcal`;
    return `<button class="btn meal-hit" data-act="mealPick" data-id="${esc(f.id)}"><span class="nm">${f.brand ? `<span class="xs muted">${esc(f.brand)}</span> ` : ''}${esc(f.name)}<span class="xs muted meta">${esc(Nutri.sourceText(f))}</span></span><span class="small muted">${kcalTxt}</span></button>`;
  }).join('');
}

// 고른 음식의 양 정하기
function mealPickPanel() {
  const P = S.form.mealPick, f = Nutri.get(P.id);
  if (!f) { S.form.mealPick = null; return ''; }
  const unit = Nutri.unitOf(f), canServ = Nutri.hasServing(f), bySrv = P.servings != null;
  const nut = Nutri.portion(f.per, f.basis, P);
  const v = (k, u) => nut[k] == null ? '<span class="muted">모름</span>' : `<b>${Nutri.fmtN(nut[k])}</b>${u}`;
  return `<div class="pick">
    <div class="row between"><b>${f.brand ? esc(f.brand) + ' ' : ''}${esc(f.name)}</b><button class="btn small" data-act="mealPickClose">다른 음식</button></div>
    <p class="xs muted" style="margin:4px 0 var(--sp-3)">${esc(Nutri.sourceText(f))} · ${esc(Nutri.servingText(f))}${f.kcalRange && f.kcalRange[0] !== f.kcalRange[1] ? ` · 100${unit}당 ${f.kcalRange[0]}~${f.kcalRange[1]}kcal 중 가운데 값` : ''}</p>
    ${canServ && f.basis !== 'serving' ? `<div class="choice" style="margin-bottom:var(--sp-3)"><button type="button" data-act="mealMode" data-val="serv" class="${bySrv ? 'on' : ''}">${f.servingWord === '1개' ? '개수로' : '인분으로'}</button><button type="button" data-act="mealMode" data-val="amt" class="${bySrv ? '' : 'on'}">${unit}로</button></div>` : ''}
    <div class="row between">${bySrv ? stepper('mealServ', Nutri.fmtN(P.servings), f.servingWord === '1개' ? '개' : '인분', '', 'inMealServ') : stepper('mealAmt', Nutri.fmtN(P.amount), unit, '', 'inMealAmt')}
      <span class="small muted">${bySrv && P.amount != null ? `약 ${Nutri.fmtN(P.amount)}${unit}` : ''}</span></div>
    <div class="kv" style="margin-top:var(--sp-3)"><span>칼로리</span><span>${v('kcal', 'kcal')}</span><span>탄수화물</span><span>${v('carb_g', 'g')}</span><span>단백질</span><span>${v('protein_g', 'g')}</span><span>지방</span><span>${v('fat_g', 'g')}</span></div>
    <button class="btn primary" style="margin-top:var(--sp-3)" data-act="mealAdd">${Nutri.MEAL_NAME[S.form.mealSel || Nutri.mealOf(S.form.foodTime)]}으로 넣기</button>
  </div>`;
}

function mealManualForm() {
  const m = S.form.mealMan || {};
  return `<div class="grid2" style="margin-top:var(--sp-2)">
      <div class="field"><label for="mm-name">음식 이름</label><input type="text" id="mm-name" data-mm="name" value="${esc(m.name || '')}" placeholder="예: 회사 앞 샐러드"></div>
      <div class="field"><label>기준</label><div class="choice"><button type="button" data-act="mealManBasis" data-val="serving" class="${(m.basis || 'serving') === 'serving' ? 'on' : ''}">1인분</button><button type="button" data-act="mealManBasis" data-val="100" class="${m.basis === '100' ? 'on' : ''}">100g</button></div></div>
      <div class="field"><label for="mm-kcal">칼로리 <span class="muted">(kcal, 꼭)</span></label><input type="number" inputmode="decimal" id="mm-kcal" data-mm="kcal" value="${m.kcal ?? ''}" placeholder="예: 300"></div>
      <div class="field"><label for="mm-carb">탄수화물 <span class="muted">(g, 몰라도 됨)</span></label><input type="number" inputmode="decimal" id="mm-carb" data-mm="carb_g" value="${m.carb_g ?? ''}"></div>
      <div class="field"><label for="mm-prot">단백질 <span class="muted">(g, 몰라도 됨)</span></label><input type="number" inputmode="decimal" id="mm-prot" data-mm="protein_g" value="${m.protein_g ?? ''}"></div>
      <div class="field"><label for="mm-fat">지방 <span class="muted">(g, 몰라도 됨)</span></label><input type="number" inputmode="decimal" id="mm-fat" data-mm="fat_g" value="${m.fat_g ?? ''}"></div></div>
    <label class="small check-line" style="margin-bottom:var(--sp-3)"><input type="checkbox" data-mm-keep ${m.keep === false ? '' : 'checked'}><span>다음에도 검색되게 저장</span></label>
    <button class="btn" data-act="mealManNext">다음: 먹은 양 정하기</button>`;
}

// 끼니별 목록
function mealList(rows) {
  if (!rows.length) return '<div class="empty small">아직 넣은 음식이 없어요. 위에서 검색해 넣으세요.</div>';
  return Nutri.MEALS.map(([key, label]) => {
    const g = rows.filter(r => r.meal === key); if (!g.length) return '';
    const sub = g.reduce((a, r) => a + (r.nut.kcal || 0), 0);
    return `<div class="card tight"><div class="card-title">${label} <span class="side">${g[0].time}~ · ${kc(sub)}kcal</span></div>
      ${g.map(r => r.kind === 'old'
        ? `<div class="food-row"><span class="nm">${esc(r.name)} <span class="xs muted">${esc(r.sub)} · 예전 기록 ${r.time}</span></span>
          <span class="q"><button class="btn small" data-act="foodQ" data-i="${r.i}" data-d="-0.5" aria-label="줄이기">−</button><b>${fmt(r.q)}</b><button class="btn small" data-act="foodQ" data-i="${r.i}" data-d="0.5" aria-label="늘리기">+</button></span>
          <span class="kc">${kc(r.nut.kcal)}</span><button class="btn small" data-act="foodDel" data-i="${r.i}" aria-label="지우기">✕</button></div>`
        : `<div class="food-row"><span class="nm">${esc(r.name)} <span class="xs muted">${amountText(r.log)} · ${r.time}${r.log.tier && r.log.tier !== 'a' ? ` · ${Nutri.TIER[r.log.tier] || ''}` : ''}</span></span>
          <span class="q"><button class="btn small" data-act="mealQ" data-id="${r.log.id}" data-d="-1" aria-label="줄이기">−</button><button class="btn small" data-act="mealQ" data-id="${r.log.id}" data-d="1" aria-label="늘리기">+</button></span>
          <span class="kc">${r.nut.kcal == null ? '?' : kc(r.nut.kcal)}</span><button class="btn small" data-act="mealDel" data-id="${r.log.id}" aria-label="지우기">✕</button></div>`).join('')}</div>`;
  }).join('');
}

// 달력: 기록한 날 + 목표 대비 색 (초록 목표 이하 · 노랑 유지 이하 · 빨강 넘음)
function mealCalendar(selDate) {
  const now = new Date(), F = S.form;
  const cur = F.mealCalMonth || selDate.slice(0, 7);
  F.mealCalMonth = cur;
  const [Y, M] = cur.split('-').map(Number);
  const first = new Date(Y, M - 1, 1), days = new Date(Y, M, 0).getDate(), lead = (first.getDay() + 6) % 7, today = ymd(now);
  const T = foodTargets();
  const has = new Set([...(S.food || []).map(f => f.date), ...(S.meals || []).map(m => m.date)]);
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push('<span class="d empty"></span>');
  for (let d = 1; d <= days; d++) {
    const key = `${cur}-${pad2(d)}`, dow = (lead + d - 1) % 7, hol = Logic.HOLIDAYS[key];
    const k = has.has(key) ? mealDayTotals(key).kcal.sum : null, lv = k == null ? '' : foodStatus(k, T).lv;
    const cls = ['d', hol || dow === 6 ? 'sun' : dow === 5 ? 'sat' : '', key === today ? 'today' : '', key === selDate ? 'sel' : '', k != null ? 'has' : '', key > today ? 'future' : ''].join(' ');
    cells.push(`<button class="${cls}" data-act="mealCalDay" data-val="${key}" ${key > today ? 'disabled' : ''} aria-label="${M}월 ${d}일${k != null ? ` ${k}kcal` : ''}">
      <span class="n">${d}</span><span class="marks">${k != null ? `<i class="lv-dot ${lv}"></i>` : ''}</span></button>`);
  }
  return `<div class="card" style="margin-top:var(--sp-3)">
    <div class="card-title"><button class="btn small" data-act="mealCalMove" data-d="-1" aria-label="지난달">‹</button><span>${Y}년 ${M}월</span><button class="btn small" data-act="mealCalMove" data-d="1" aria-label="다음 달" ${cur >= today.slice(0, 7) ? 'disabled' : ''}>›</button></div>
    <div class="cal-head">${'월화수목금토일'.split('').map((x, i) => `<span class="${i === 6 ? 'sun' : i === 5 ? 'sat' : ''}">${x}</span>`).join('')}</div>
    <div class="cal">${cells.join('')}</div>
    <div class="legend" style="margin-top:var(--sp-2)"><span><i class="lv-dot good"></i>목표 이하</span><span><i class="lv-dot caution"></i>유지 이하</span><span><i class="lv-dot bad"></i>유지 넘음</span></div>
  </div>`;
}

// ---------- 기록 잊음 알림 (js/remind.js) ----------
const remindSet = () => Object.assign({ on: false, delay: 60 }, (S.profile && S.profile.mealRemind) || {});
function remindCard() {
  const R = remindSet(), av = Remind.averages(S.meals, S.food);
  const line = meal => { const a = av[meal]; return a.avg == null ? `<span>${Remind.MEALS[meal]}</span><span class="muted">기록 ${a.days}일 · 5일 이상 쌓이면 계산</span>`
    : `<span>${Remind.MEALS[meal]}</span><span>평균 <b>${Remind.hmOf(a.avg)}</b> → <b>${Remind.hmOf(a.avg + R.delay)}</b>까지 없으면 알림 <span class="xs muted">(${a.days}일)</span></span>`; };
  const perm = 'Notification' in window ? Notification.permission : 'none';
  return `<details class="card" ${S.form.remindOpen ? 'open' : ''} data-remind><summary><span><b>기록 잊음 알림</b> <span class="small muted">${R.on ? '켜짐' : '꺼짐'}</span></span></summary>
    <div class="kv" style="margin-top:var(--sp-3)">${line('lunch')}${line('dinner')}</div>
    <div class="row between" style="margin-top:var(--sp-3)"><span class="small">평균보다 늦어지면 알릴 시간</span>${stepper('remindDelay', R.delay, '분')}</div>
    <button class="btn ${R.on ? '' : 'primary'}" style="margin-top:var(--sp-3)" data-act="remindToggle">${R.on ? '알림 끄기' : '알림 켜기'}</button>
    ${perm === 'denied' ? '<div class="notice warn slim">휴대폰 설정에서 이 앱의 알림이 막혀 있어요. 설정 → 앱 → 알림에서 허용해 주세요.</div>' : ''}
    <p class="xs muted" style="margin-bottom:0">최근 30일 점심·저녁 첫 기록 시각의 평균이에요(오늘 제외). 끼니마다 하루 한 번만 알려요. 앱이 켜져 있거나 뒤에 열려 있을 때는 제시간에 알리고, 앱을 완전히 닫으면 안드로이드 크롬에 설치한 앱에서만 브라우저가 깨워 줄 때 알려요(시각이 늦을 수 있음).</p>
  </details>`;
}
async function remindCheck() {
  try {
    const R = remindSet();
    if (!R.on || !('Notification' in window) || Notification.permission !== 'granted' || !navigator.serviceWorker) return;
    const reg = await navigator.serviceWorker.ready;
    await Remind.notifyDue(reg, S.meals, S.food, R);
  } catch (e) { /* 알림 불가 */ }
}
async function remindPeriodic(on) {
  try {
    const reg = await navigator.serviceWorker.ready;
    if (!('periodicSync' in reg)) return false;
    if (!on) { await reg.periodicSync.unregister('meal-check'); return false; }
    const st = await navigator.permissions.query({ name: 'periodic-background-sync' });
    if (st.state !== 'granted') return false;
    await reg.periodicSync.register('meal-check', { minInterval: 60 * 60 * 1000 });
    return true;
  } catch (e) { return false; }
}
setInterval(remindCheck, 60000);
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(remindCheck, 2000); });
setTimeout(remindCheck, 5000);

// ---------- 저장 ----------
async function mealSaveLog(log) { await DB.put('mealLogs', log); await loadAll(); }
function makeLog(f, amt, how) {
  const F = S.form;
  return {
    date: F.foodDate || ymd(), time: F.foodTime || nowHM(), meal: F.mealSel || Nutri.mealOf(F.foodTime),
    foodId: f.source === 'old' ? null : f.id, nameSnapshot: (f.brand ? f.brand + ' ' : '') + f.name,
    servings: amt.servings, amount: amt.amount, unit: f.basis === 'serving' ? null : Nutri.unitOf(f), serving: f.basis === 'serving' ? null : (f.serving || null),
    base: f.basis, per: f.per, nutrients_snapshot: Nutri.portion(f.per, f.basis, amt),
    how, place: f.brand ? 'out' : (F.mealPlace || 'home'),
    tier: f.tier, n_sources: f.n || null, created: new Date().toISOString(),
  };
}
function mealAfterAdd(name) {
  const F = S.form; F.mealPick = null; F.mealQ = ''; F.mealMan = null; F.mealManual = false;
  toast(`${name} 넣었어요`); rerender();
}
function openPick(id, last) {
  const f = Nutri.get(id); if (!f) { toast('음식 정보를 찾지 못했어요'); return; }
  const amt = last ? Nutri.normalizeAmount(f, { servings: last.servings, amount: last.amount }) : Nutri.normalizeAmount(f, Nutri.hasServing(f) ? { servings: 1 } : {});
  S.form.mealPick = Object.assign({ id }, amt);
  rerender();
  const el = document.getElementById('meal-add'); if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
}
function setPickAmount(fn) {
  const P = S.form.mealPick, f = P && Nutri.get(P.id); if (!f) return;
  fn(P); Object.assign(P, Nutri.normalizeAmount(f, P.servings != null ? { servings: P.servings } : { amount: P.amount })); rerender();
}
// 기록 줄 양 바꾸기 (인분 ±0.5, g·ml ±10)
async function mealStep(id, dir) {
  const m = (S.meals || []).find(x => x.id === id); if (!m) return;
  if (m.servings != null) {
    m.servings = Math.max(0.5, Math.round((m.servings + dir * 0.5) * 10) / 10);
    if (m.base !== 'serving') m.amount = Nutri.round1(m.servings * m.serving);   // 100g(ml) 기준 음식은 인분 × 1인분 양
  } else m.amount = Math.max(10, Math.round((m.amount || 0) + dir * 10));
  m.nutrients_snapshot = Nutri.portion(m.per, m.base, m);
  await mealSaveLog(m); rerender();
}

Object.assign(ACT, {
  remindToggle: async () => {
    const R = remindSet();
    if (!R.on) {
      if (!('Notification' in window) || !navigator.serviceWorker) { toast('이 브라우저는 알림을 지원하지 않아요'); return; }
      const p = Notification.permission === 'default' ? await Notification.requestPermission() : Notification.permission;
      if (p !== 'granted') { toast('알림이 허용되지 않았어요'); S.form.remindOpen = true; rerender(); return; }
    }
    S.profile.mealRemind = Object.assign(R, { on: !R.on }); await DB.put('profile', S.profile);
    const bg = await remindPeriodic(S.profile.mealRemind.on);
    S.form.remindOpen = true;
    toast(S.profile.mealRemind.on ? (bg ? '알림을 켰어요 (앱을 닫아도 가끔 확인)' : '알림을 켰어요') : '알림을 껐어요');
    rerender(); remindCheck();
  },
  remindDelay: async el => {
    const R = remindSet(); R.delay = Math.min(180, Math.max(15, R.delay + +el.dataset.d * 15));
    S.profile.mealRemind = R; await DB.put('profile', S.profile); S.form.remindOpen = true; rerender();
  },
  mealCal: () => { S.form.mealCal = !S.form.mealCal; S.form.mealCalMonth = null; rerender(); },
  mealCalMove: el => { const [y, m] = S.form.mealCalMonth.split('-').map(Number); const d = new Date(y, m - 1 + +el.dataset.d, 1); S.form.mealCalMonth = `${d.getFullYear()}-${pad2(d.getMonth() + 1)}`; rerender(); },
  mealCalDay: el => { const k = el.dataset.val; S.form.foodDate = k >= ymd() ? null : k; S.form.mealCal = false; S.form.foodTime = nowHM(); rerender(); },
  mealPlace: el => {
    S.form.mealPlace = el.dataset.val; rerender();
    if (el.dataset.val === 'store' && !Nutri.storeReady()) {      // 편의점: 목록 파일을 처음 한 번 받기 (단계 4)
      Nutri.loadStore().then(() => { if (S.screen === 'food') { const res = document.querySelector('.meal-res'); if (res) res.innerHTML = mealResults(); } })
        .catch(err => { toast(err.message); });
    }
  },
  mealSel: el => { S.form.mealSel = el.dataset.val; rerender(); },
  mealPick: el => openPick(el.dataset.id),
  mealPickClose: () => { S.form.mealPick = null; rerender(); },
  mealMode: el => setPickAmount(P => { P.servings = el.dataset.val === 'serv' ? 1 : null; }),
  mealServ: el => setPickAmount(P => { P.servings = Math.max(0.5, Math.round((P.servings + +el.dataset.d * 0.5) * 10) / 10); }),
  mealAmt: el => setPickAmount(P => { P.amount = Math.max(5, Math.round((P.amount || 0) + +el.dataset.d * 10)); }),
  mealAdd: async () => {
    const P = S.form.mealPick, f = P && Nutri.get(P.id); if (!f) return;
    await mealSaveLog(makeLog(f, { servings: P.servings, amount: P.amount }, f.source === 'mine' ? 'manual' : 'search'));
    mealAfterAdd(f.name);
  },
  mealRecent: el => {
    const r = mealRecent()[+el.dataset.i]; if (!r) return;
    if (r.kind === 'new') {
      if (r.m.foodId && Nutri.get(r.m.foodId)) { openPick(r.m.foodId, r.m); return; }
      if (r.m.foodId && r.m.place === 'store' && !Nutri.storeReady()) {   // 편의점 목록을 아직 안 받았으면 받고 열기
        Nutri.loadStore().then(() => { if (Nutri.get(r.m.foodId)) openPick(r.m.foodId, r.m); }).catch(err => toast(err.message));
        return;
      }
      // 음식 정보가 없으면(예: 저장 안 한 직접 입력) 지난번 값 그대로 한 번 더
      const log = Object.assign({}, r.m); delete log.id;
      Object.assign(log, { date: S.form.foodDate || ymd(), time: S.form.foodTime || nowHM(), meal: S.form.mealSel || Nutri.mealOf(S.form.foodTime), created: new Date().toISOString() });
      mealSaveLog(log).then(() => mealAfterAdd(log.nameSnapshot));
    } else {
      const x = r.x, f = { id: null, name: x.name, basis: 'serving', per: Object.assign(Object.fromEntries(Nutri.KEYS.map(k => [k, null])), { kcal: x.kcal, protein_g: x.p == null ? null : x.p }), source: 'old', tier: 'old', place: S.form.mealPlace };
      mealSaveLog(makeLog(f, { servings: 1, amount: null }, 'manual')).then(() => mealAfterAdd(x.name));
    }
  },
  mealOldFood: el => {
    const x = FOODS.find(z => z.id === el.dataset.id); if (!x) return;
    const f = { id: null, name: `${x.name} (${x.unit})`, basis: 'serving', per: Object.assign(Object.fromEntries(Nutri.KEYS.map(k => [k, null])), { kcal: x.kcal, protein_g: x.p }), source: 'old', tier: 'old', place: S.form.mealPlace };
    mealSaveLog(makeLog(f, { servings: 1, amount: null }, 'manual')).then(() => mealAfterAdd(x.name));
  },
  mealManBasis: el => { S.form.mealMan = Object.assign(S.form.mealMan || {}, { basis: el.dataset.val }); S.form.mealManual = true; rerender(); },
  mealManNext: async () => {
    const m = S.form.mealMan || {}, name = (m.name || '').trim(), kcal = num(m.kcal);
    if (!name || kcal == null || kcal < 0) { toast('음식 이름과 칼로리를 넣어 주세요'); return; }
    const per = Object.fromEntries(Nutri.KEYS.map(k => [k, null]));
    per.kcal = kcal; ['carb_g', 'protein_g', 'fat_g'].forEach(k => { const v = num(m[k]); per[k] = v == null || v < 0 ? null : v; });
    const basis = m.basis === '100' ? '100' : 'serving';
    const f = { id: 'mine:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name, basis, unit: 'g', serving: null, per, source: 'mine', tier: 'mine', place: S.form.mealPlace, created: new Date().toISOString() };
    if (m.keep !== false) await DB.put('myFoods', f);
    await loadAll();
    if (m.keep === false) Nutri.setMine([...(S.myFoods || []), f]);   // 저장 안 해도 이번 한 번은 고를 수 있게
    S.form.mealMan = null; S.form.mealManual = false;
    openPick(f.id);
  },
  mealQ: el => mealStep(+el.dataset.id, +el.dataset.d),
  mealDel: async el => {
    const id = +el.dataset.id, m = (S.meals || []).find(x => x.id === id); if (!m) return;
    await DB.del('mealLogs', id); await loadAll(); toast(`${m.nameSnapshot} 지웠어요`); rerender();
  },
});
Object.assign(INPUT, {
  inMealServ: (el, v) => setPickAmount(P => { P.servings = Math.max(0.1, Math.round(v * 10) / 10); }),
  inMealAmt: (el, v) => setPickAmount(P => { P.amount = Math.max(1, Math.round(v)); }),
});

// 검색창·체크박스·직접 입력칸 (전체 다시 그리지 않고 결과만 바꿈 → 글자 입력이 끊기지 않게)
document.addEventListener('input', e => {
  const el = e.target;
  if (el.classList && el.classList.contains('meal-search')) {
    S.form.mealQ = el.value;
    const res = document.querySelector('.meal-res'); if (res) res.innerHTML = mealResults();
    return;
  }
  if (el.dataset && el.dataset.mm) { S.form.mealMan = Object.assign(S.form.mealMan || {}, { [el.dataset.mm]: el.value }); S.form.mealManual = true; }
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.matches && el.matches('[data-brand]')) {
    S.form.mealBrand = el.checked;
    if (el.checked && !Nutri.brandReady()) {
      Nutri.loadBrand().then(() => { if (S.screen === 'food') { const res = document.querySelector('.meal-res'); if (res) res.innerHTML = mealResults(); } })
        .catch(err => { S.form.mealBrand = false; toast(err.message); if (S.screen === 'food') rerender(); });
    }
    const res = document.querySelector('.meal-res'); if (res) res.innerHTML = mealResults();
    return;
  }
  if (el.matches && el.matches('[data-mm-keep]')) { S.form.mealMan = Object.assign(S.form.mealMan || {}, { keep: el.checked }); S.form.mealManual = true; }
  if (el.matches && el.matches('[data-foodtime]') && !S.form.mealSel && S.screen === 'food') rerender();   // 끼니 자동 표시 갱신
});
document.addEventListener('toggle', e => {
  if (e.target.matches && e.target.matches('details[data-manual]')) S.form.mealManual = e.target.open;
  if (e.target.matches && e.target.matches('details[data-remind]')) S.form.remindOpen = e.target.open;
}, true);
