/* =========================================================
   식단 탭 › 분석 (SPEC v2.1 단계 2)
   - 일·주·월 평균을 2025 한국인 영양소 섭취기준(js/data/kdri-2025.js)과 비교
   - 영양소마다 '반영률'(값이 있는 기록 비율)을 같이 보여 주고, 낮으면 판정 보류
   - 콜레스테롤 높은 음식, 기준보다 낮은 영양소를 채우는 음식(규칙 기반), 주별 몸 변화
   - 진단·치료 표현 없이 "기준 대비 낮음/높음"과 숫자만
   meals.js 다음에 불러옵니다. 기존 RENDER.food(기록 화면)는 그대로 두고 위에 '기록/분석' 작은 탭만 얹습니다.
   ========================================================= */
const Ana = (() => {
  const K = KDRI_2025;
  const HOLD = 0.7;            // 반영률이 이보다 낮으면 판정 보류
  const MICRO = ['fiber_g', 'calcium_mg', 'iron_mg', 'potassium_mg', 'magnesium_mg', 'zinc_mg', 'phosphorus_mg',
    'vitA_ugRAE', 'vitC_mg', 'vitD_ug', 'vitE_mg', 'vitK_ug', 'vitB1_mg', 'vitB2_mg', 'niacin_mg', 'vitB6_mg', 'folate_ugDFE', 'vitB12_ug'];
  const ageIdx = age => (age == null || age < 19) ? -1 : age < 30 ? 0 : age < 50 ? 1 : age < 65 ? 2 : age < 75 ? 3 : 4;
  const sexKey = p => (p && p.sex === 'female') ? 'female' : 'male';

  // 내 나이·성별의 기준값
  function ref(key, p) {
    const d = K.n[key], i = ageIdx(p && p.age); if (!d || i < 0) return null;
    const s = sexKey(p), pick = o => (o && o[s]) ? o[s][i] : null;
    const ul = typeof d.ul === 'number' ? d.ul : (d.ul && d.ul[s]) ? d.ul[s][i] : null;
    return { ear: pick(d.ear), rni: pick(d.rni), ai: pick(d.ai), cdrr: pick(d.cdrr), ul, ulFood: !!d.ulFood, page: d.page };
  }

  // 기간: day / week(월~일) / month. 오늘 이후 날짜는 뺌
  function dates(view, date) {
    const d0 = new Date(date + 'T12:00:00'), out = [], today = ymd();
    let a, b;
    if (view === 'day') { a = new Date(d0); b = new Date(d0); }
    else if (view === 'week') { a = new Date(d0); a.setDate(a.getDate() - ((a.getDay() + 6) % 7)); b = new Date(a); b.setDate(b.getDate() + 6); }
    else { a = new Date(d0.getFullYear(), d0.getMonth(), 1, 12); b = new Date(d0.getFullYear(), d0.getMonth() + 1, 0, 12); }
    for (const t = new Date(a); t <= b; t.setDate(t.getDate() + 1)) { const k = ymd(t); if (k <= today) out.push(k); }
    return { list: out, from: ymd(a), to: ymd(b) };
  }

  // 기간 합계 → 기록한 날 평균
  function summary(view, date) {
    const D = dates(view, date), byDay = D.list.map(d => ({ d, rows: mealDayRows(d) })).filter(x => x.rows.length);
    const rows = byDay.flatMap(x => x.rows.map(r => Object.assign({ date: x.d }, r)));
    const days = byDay.length, tot = Nutri.sum(rows), avg = {};
    Nutri.KEYS.forEach(k => { const t = tot[k]; avg[k] = { v: t.have && days ? t.sum / days : null, have: t.have, total: t.total, rate: t.total ? t.have / t.total : 0 }; });
    // 탄·단·지 에너지 비율: 세 값이 모두 있는 기록만
    const full = rows.filter(r => ['carb_g', 'protein_g', 'fat_g'].every(k => r.nut[k] != null));
    const e = { carb: 0, protein: 0, fat: 0, sat: 0, sugar: 0, satN: 0, sugarN: 0 };
    full.forEach(r => {
      e.carb += 4 * r.nut.carb_g; e.protein += 4 * r.nut.protein_g; e.fat += 9 * r.nut.fat_g;
    });
    const eSum = e.carb + e.protein + e.fat;
    const satRows = full.filter(r => r.nut.sat_fat_g != null), sugRows = full.filter(r => r.nut.sugar_g != null);
    const eOf = rs => rs.reduce((s, r) => s + 4 * r.nut.carb_g + 4 * r.nut.protein_g + 9 * r.nut.fat_g, 0);
    const pct = (x, y) => y > 0 ? x / y * 100 : null;
    const ratio = {
      n: full.length, total: rows.length,
      carb: pct(e.carb, eSum), protein: pct(e.protein, eSum), fat: pct(e.fat, eSum),
      sat: pct(satRows.reduce((s, r) => s + 9 * r.nut.sat_fat_g, 0), eOf(satRows)), satN: satRows.length,
      sugar: pct(sugRows.reduce((s, r) => s + 4 * r.nut.sugar_g, 0), eOf(sugRows)), sugarN: sugRows.length,
    };
    return { D, days, rows, avg, ratio };
  }

  // 영양소 하나 판정 → { lv, t, pct, base, baseName }
  function judge(key, a, R) {
    if (!R) return { lv: 'hold', t: '19세 이상만 기준이 있어요' };
    const base = R.rni || R.ai, baseName = R.rni ? '권장섭취량' : '충분섭취량';
    if (a.v == null || a.rate < HOLD) return { lv: 'hold', t: '판정 보류', base, baseName };
    const pct = base ? a.v / base * 100 : null;
    if (R.ul != null && R.ulFood && a.v > R.ul) return { lv: 'bad', t: `상한섭취량(${fmtV(R.ul)}) 넘음`, pct, base, baseName };
    if (a.v >= base) return { lv: 'good', t: '기준 이상', pct, base, baseName };
    if (R.ear && a.v >= R.ear) return { lv: 'caution', t: '기준보다 조금 낮음', pct, base, baseName };
    return { lv: 'caution', t: '기준보다 낮음', pct, base, baseName };
  }

  // 낮은 영양소를 채우는 음식 (1인분 기준, 자주 먹은 것 먼저)
  function foodsFor(key, base, freq) {
    const out = [];
    for (const f of Nutri.pool()) {
      if (f.kind === 'brand' || f.per[key] == null || f.per.kcal == null) continue;
      if (!(f.basis === 'serving' || Nutri.hasServing(f))) continue;
      const mul = f.basis === 'serving' ? 1 : f.serving / 100, v = f.per[key] * mul, kcal = f.per.kcal * mul;
      if (!(v > 0) || kcal > 700) continue;
      const share = v / base;
      if (share < 0.15 || share > 2) continue; // 2배 넘는 1인분 값은 자료 오류일 수 있어 뺌
      out.push({ f, v, kcal, share, fr: freq[f.id] || 0, rank: (f.tier === 'a' || f.source === 'mine') ? 0 : f.tier === 'c' ? 1 : 2 });
    }
    out.sort((a, b) => (b.fr > 0) - (a.fr > 0) || b.fr - a.fr || a.rank - b.rank || b.share - a.share);
    const seen = new Set(), res = [];
    for (const x of out) { if (seen.has(x.f.name)) continue; seen.add(x.f.name); res.push(x); if (res.length >= 5) break; }
    return res;
  }

  // 주별 몸 변화 + 평균 섭취 (최근 8주)
  function weeks(n = 8) {
    const out = [], t = new Date(); t.setHours(12, 0, 0, 0); t.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    for (let i = 0; i < n; i++) {
      const s = new Date(t); s.setDate(s.getDate() - 7 * i);
      const D = dates('week', ymd(s)), sm = summary('week', ymd(s));
      const inW = arr => arr.filter(x => x.date >= D.from && x.date <= D.to);
      const w = inW(S.weights || []), b = inW(S.body || []);
      const kg = w.length ? w[w.length - 1].kg : (b.filter(x => x.weight).slice(-1)[0] || {}).weight;
      const fat = (b.filter(x => x.fatPct != null).slice(-1)[0] || {}).fatPct;
      out.push({ from: D.from, days: sm.days, kcal: sm.avg.kcal.v, protein: sm.avg.protein_g.v, kg: kg == null ? null : kg, fat: fat == null ? null : fat });
    }
    return out;
  }

  const fmtV = v => v == null ? '–' : (Math.abs(v) >= 100 ? Math.round(v).toLocaleString() : String(Math.round(v * 10) / 10));
  return { K, HOLD, MICRO, ref, dates, summary, judge, foodsFor, weeks, fmtV, ageIdx };
})();

// ---------- 화면 ----------
const mealRecordRender = RENDER.food;
RENDER.food = () => {
  const F = S.form;
  if (F.foodView === 'ana') anaRender(); else mealRecordRender();
  $('#scr-food').insertAdjacentHTML('afterbegin', `<div class="choice" style="margin-bottom:var(--sp-3)">
    <button type="button" data-act="foodView" data-val="rec" class="${F.foodView !== 'ana' ? 'on' : ''}">기록</button>
    <button type="button" data-act="foodView" data-val="ana" class="${F.foodView === 'ana' ? 'on' : ''}">분석</button></div>`);
};

function anaRender() {
  const F = S.form, p = S.profile, view = F.anaView || 'week';
  const date = F.anaDate || ymd(), sm = Ana.summary(view, date), T = foodTargets(), fv = Ana.fmtV;
  const D = sm.D, today = ymd();
  const title = view === 'day' ? (date === today ? '오늘' : korDate(new Date(date + 'T00:00:00')))
    : view === 'week' ? `${+D.from.slice(5, 7)}월 ${+D.from.slice(8)}일 ~ ${+D.to.slice(5, 7)}월 ${+D.to.slice(8)}일`
    : `${D.from.slice(0, 4)}년 ${+D.from.slice(5, 7)}월`;
  const atEnd = D.to >= today;
  const unitOf = k => Nutri.LABEL[k][1];
  const rateTxt = a => a.total ? `${a.total}개 중 ${a.have}개 (${Math.round(a.rate * 100)}%)` : '기록 없음';
  const bar = (pct, lv) => `<div class="food-bar ana-bar"><span class="fill ${lv === 'good' ? '' : lv}" style="width:${Math.min(100, Math.max(0, pct || 0))}%"></span><i class="mk" style="left:${Math.min(100, 100 / 1.5)}%"></i></div>`;
  const hasAge = Ana.ageIdx(p.age) >= 0;

  // 1) 칼로리·탄단지
  const a = sm.avg, r = sm.ratio, am = Ana.K.amdr;
  const inRange = (v, [lo, hi]) => v == null ? 'hold' : v < lo || v > hi ? 'caution' : 'good';
  const rangeTxt = (v, rg) => v == null ? '<span class="muted">모름</span>' : `<b class="lv-${inRange(v, rg) === 'good' ? 'good' : 'caution'}">${Math.round(v)}%</b> <span class="xs muted">기준 ${rg[0]}~${rg[1]}%</span>`;
  const ratioHold = !r.total || r.n / r.total < Ana.HOLD;
  const eer = hasAge ? Ana.K.eer[p.sex === 'female' ? 'female' : 'male'][Ana.ageIdx(p.age)] : null;
  const pRef = Ana.ref('protein_g', p);
  const prot = a.protein_g;

  // 2) 비타민·무기질·식이섬유
  const micro = Ana.MICRO.map(k => ({ k, a: a[k], R: Ana.ref(k, p) })).map(x => Object.assign(x, { j: Ana.judge(x.k, x.a, x.R) }));
  // 나트륨: 줄이면 좋은 기준(만성질환위험감소섭취량)과 비교
  const naR = Ana.ref('sodium_mg', p), na = a.sodium_mg;
  const naJ = !naR ? null : (na.v == null || na.rate < Ana.HOLD) ? { lv: 'hold', t: '판정 보류' }
    : na.v > naR.cdrr ? { lv: 'caution', t: `줄이면 좋은 기준(${fv(naR.cdrr)}mg) 넘음` } : { lv: 'good', t: `줄이면 좋은 기준(${fv(naR.cdrr)}mg) 안 넘음` };
  const ch = a.cholesterol_mg;

  // 3) 콜레스테롤 높은 음식 (1회 기록 기준)
  const chMap = new Map();
  sm.rows.filter(x => x.nut.cholesterol_mg != null && x.nut.cholesterol_mg > 0).forEach(x => {
    const c = chMap.get(x.name) || { name: x.name, mg: 0, n: 0, date: x.date };
    c.n++; if (x.nut.cholesterol_mg > c.mg) { c.mg = x.nut.cholesterol_mg; c.date = x.date; } chMap.set(x.name, c);
  });
  const chTop = [...chMap.values()].sort((x, y) => y.mg - x.mg).slice(0, 5);

  // 4) 채우면 좋은 음식: 기준보다 낮은 영양소 3개
  const low = micro.filter(x => x.j.lv === 'caution' && x.j.pct != null).sort((x, y) => x.j.pct - y.j.pct).slice(0, 3);
  const freq = mealFreq();

  const W = Ana.weeks(8);

  $('#scr-food').innerHTML = `
    <div class="eyebrow">식단 분석</div>
    <div class="choice" style="margin:var(--sp-2) 0 var(--sp-3)">${[['day', '일'], ['week', '주'], ['month', '월']].map(([v, t]) =>
      `<button type="button" data-act="anaView" data-val="${v}" class="${view === v ? 'on' : ''}">${t}</button>`).join('')}</div>
    <div class="row between"><h1 style="margin:0;font-size:var(--fs-xl)">${title}</h1>
      <span class="row" style="gap:6px"><button class="btn small" data-act="anaMove" data-d="-1" aria-label="이전">‹</button>${atEnd ? '' : '<button class="btn small" data-act="anaMove" data-d="0">오늘</button>'}<button class="btn small" data-act="anaMove" data-d="1" aria-label="다음" ${atEnd ? 'disabled' : ''}>›</button></span></div>
    <p class="small muted" style="margin:var(--sp-2) 0">${sm.days ? `기록한 날 ${sm.days}일의 하루 평균이에요.` : '이 기간에는 기록이 없어요.'}${!hasAge ? ' 섭취기준은 19세 이상만 넣어 두었어요.' : ''}</p>
    ${sm.days ? `
    <div class="card">
      <div class="card-title">칼로리와 탄·단·지</div>
      <div class="kv">
        <span>하루 평균 칼로리</span><span><b>${kc(a.kcal.v || 0)}</b> kcal</span>
        <span>앱 목표 (감량)</span><span>${kc(T.intake)} kcal</span>
        ${eer ? `<span>2025 에너지필요추정량</span><span class="muted">${kc(eer)} kcal</span>` : ''}
        <span>단백질 하루 평균</span><span>${prot.v == null ? '<span class="muted">모름</span>' : `<b class="${prot.v >= T.protein ? 'lv-good' : 'lv-caution'}">${fv(prot.v)}g</b> / 앱 목표 ${T.protein}g`}</span>
        ${pRef ? `<span>2025 권장섭취량</span><span class="muted">${pRef.rni}g</span>` : ''}
      </div>
      <div class="card-title" style="margin-top:var(--sp-4)">에너지 비율 ${ratioHold ? '<span class="xs muted">· 판정 보류</span>' : ''}</div>
      <div class="kv">
        <span>탄수화물</span><span>${rangeTxt(r.carb, am.carb)}</span>
        <span>단백질</span><span>${rangeTxt(r.protein, am.protein)}</span>
        <span>지방</span><span>${rangeTxt(r.fat, am.fat)}</span>
        <span>포화지방</span><span>${r.sat == null ? '<span class="muted">모름</span>' : `<b class="lv-${r.sat < am.satFatMax ? 'good' : 'caution'}">${fv(r.sat)}%</b> <span class="xs muted">기준 ${am.satFatMax}% 미만</span>`}</span>
        <span>당류</span><span>${r.sugar == null ? '<span class="muted">모름</span>' : `<b class="lv-${r.sugar <= am.sugarMax ? 'good' : 'caution'}">${fv(r.sugar)}%</b> <span class="xs muted">기준 ${am.sugarMax}% 이내</span>`}</span>
      </div>
      <p class="xs muted" style="margin-bottom:0">탄·단·지 값이 모두 있는 기록 ${r.total}개 중 ${r.n}개로 계산했어요.${ratioHold ? ` ${Math.round(Ana.HOLD * 100)}%보다 적어서 판정은 보류해요.` : ''} 단백질은 근력운동 목표(앱 목표)로 판정하고, 2025 기준은 참고로 보여 드려요.</p>
    </div>

    <div class="card">
      <div class="card-title">비타민·무기질·식이섬유</div>
      <p class="xs muted" style="margin-top:0">막대는 기준값 대비 %예요(세로선 = 기준값). 값 있는 기록이 ${Math.round(Ana.HOLD * 100)}%보다 적으면 '판정 보류'로 두고 낮다고 하지 않아요.</p>
      ${micro.map(x => `<div class="ana-row">
        <div class="row between"><span><b>${Nutri.LABEL[x.k][0]}</b> <span class="xs muted">${x.j.lv === 'hold' ? '–' : fv(x.a.v)} / ${fv(x.j.base)}${unitOf(x.k)}</span></span>
          <span class="xs ${x.j.lv === 'hold' ? 'muted' : 'lv-' + x.j.lv}">${x.j.pct != null && x.j.lv !== 'hold' ? Math.round(x.j.pct) + '% · ' : ''}${x.j.t}</span></div>
        ${x.j.lv === 'hold' ? '' : bar((x.j.pct || 0) / 1.5, x.j.lv)}
        <div class="xs muted">반영률 ${rateTxt(x.a)} · ${x.j.baseName || ''}</div></div>`).join('')}
      <div class="ana-row">
        <div class="row between"><span><b>나트륨</b> <span class="xs muted">${fv(na.v)}mg</span></span><span class="xs ${naJ && naJ.lv !== 'hold' ? 'lv-' + naJ.lv : 'muted'}">${naJ ? naJ.t : ''}</span></div>
        <div class="xs muted">반영률 ${rateTxt(na)}${naR ? ` · 충분섭취량 ${fv(naR.ai)}mg` : ''}</div></div>
      <div class="ana-row">
        <div class="row between"><span><b>콜레스테롤</b> <span class="xs muted">${fv(ch.v)}mg</span></span><span class="xs ${ch.v == null || ch.rate < Ana.HOLD ? 'muted' : ch.v < Ana.K.cholesterolMax ? 'lv-good' : 'lv-caution'}">${ch.v == null || ch.rate < Ana.HOLD ? '판정 보류' : ch.v < Ana.K.cholesterolMax ? '300mg 미만' : '300mg 넘음'}</span></div>
        <div class="xs muted">반영률 ${rateTxt(ch)}</div></div>
    </div>

    <div class="card">
      <div class="card-title">콜레스테롤 높은 음식</div>
      ${chTop.length ? `<ul class="list small">${chTop.map(x => `<li><div class="item"><span>${esc(x.name)} <span class="xs muted">${x.n > 1 ? x.n + '번' : x.date.slice(5).replace('-', '/')}</span></span><span class="side"><b style="color:var(--text)">${fv(x.mg)}mg</b> <span class="xs muted">하루 기준치의 ${Math.round(x.mg / Ana.K.cholesterolMax * 100)}%</span></span></div></li>`).join('')}</ul>`
        : '<p class="small muted" style="margin:0">콜레스테롤 값이 있는 기록이 없어요.</p>'}
      <p class="xs muted" style="margin-bottom:0">한 번 먹은 양 기준이에요(여러 번 먹었으면 가장 많았던 때). 하루 기준치 300mg은 2025 섭취기준(19세 이상 300mg 미만 권고)이에요. 식재료 성분표 음식에는 콜레스테롤 값이 없어요.</p>
    </div>

    <div class="card">
      <div class="card-title">더 먹으면 좋은 음식</div>
      ${low.length ? low.map(x => { const fs = Ana.foodsFor(x.k, x.j.base, freq); return `<div class="ana-row">
        <div><b>${Nutri.LABEL[x.k][0]}</b> <span class="xs muted">기준의 ${Math.round(x.j.pct)}%</span></div>
        ${fs.length ? `<ul class="list small">${fs.map(y => `<li><div class="item"><span>${esc(y.f.name)}${y.fr ? ' <span class="xs" style="color:var(--primary)">자주 먹음</span>' : ''}</span><span class="side">1인분 ${fv(y.v)}${unitOf(x.k)} <span class="xs muted">(${Math.round(y.share * 100)}%)</span></span></div></li>`).join('')}</ul>` : '<p class="xs muted">1인분 값이 있는 음식을 찾지 못했어요.</p>'}</div>`; }).join('')
        : `<p class="small muted" style="margin:0">${micro.every(x => x.j.lv === 'hold') ? '판정할 수 있는 영양소가 아직 없어요. 검색해서 넣은 기록이 쌓이면 보여 드려요.' : '기준보다 낮은 영양소가 없어요.'}</p>`}
      <p class="xs muted" style="margin-bottom:0">기준보다 낮은 영양소 3개까지, 1인분에 기준의 15~200%가 들어 있는 음식을 보여 드려요(200%를 넘는 값은 자료 오류일 수 있어 뺐어요). 자주 먹은 음식, 실제로 잰 값(분석) 순서예요.</p>
    </div>` : ''}

    <div class="card">
      <div class="card-title">주별 몸 변화와 먹은 양</div>
      <div class="ana-tbl"><table><thead><tr><th>주 (월요일)</th><th>기록</th><th>kcal</th><th>단백질</th><th>체중</th><th>체지방</th></tr></thead><tbody>
        ${W.map(w => `<tr><td>${+w.from.slice(5, 7)}/${+w.from.slice(8)}</td><td>${w.days}일</td><td>${w.kcal == null ? '–' : kc(w.kcal)}</td><td>${w.protein == null ? '–' : fv(w.protein) + 'g'}</td><td>${w.kg == null ? '–' : fmt(w.kg)}</td><td>${w.fat == null ? '–' : fmt(w.fat) + '%'}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="xs muted" style="margin-bottom:0">kcal·단백질은 기록한 날 평균, 체중·체지방은 그 주 마지막 기록이에요. 그래프는 기록 탭에 있어요.</p>
    </div>
    <p class="xs muted">섭취기준: ${esc(Ana.K.source)} (${p.sex === 'female' ? '여자' : '남자'} ${p.age}세 기준). 이 화면은 기준과 비교한 숫자이고, 건강 상태를 판단하지 않아요.</p>`;
}

Object.assign(ACT, {
  foodView: el => { S.form.foodView = el.dataset.val; if (el.dataset.val === 'ana') S.form.anaDate = S.form.foodDate || null; rerender(); },
  anaView: el => { S.form.anaView = el.dataset.val; rerender(); },
  anaMove: el => {
    const d = +el.dataset.d, F = S.form, view = F.anaView || 'week';
    if (!d) { F.anaDate = null; rerender(); return; }
    const t = new Date((F.anaDate || ymd()) + 'T12:00:00');
    if (view === 'day') t.setDate(t.getDate() + d);
    else if (view === 'week') t.setDate(t.getDate() + 7 * d);
    else { t.setDate(1); t.setMonth(t.getMonth() + d); }
    const k = ymd(t); F.anaDate = k >= ymd() ? null : k; rerender();
  },
});
