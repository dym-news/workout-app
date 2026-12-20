/* =========================================================
   레시피 (SPEC v2.1 §6, 단계 5·6)
   - 데이터: js/data/recipes.js (tools/build_recipes.py로 만든 1·2·3·4인분 표, 읽기 전용)
   - 앱은 인분을 계산하지 않고, 고른 인분의 표를 그대로 보여 줍니다.
   - 영양은 재료 g × 식재료 성분표(js/data/foods-ingr.js)로 계산한 '산출값'입니다.
     성분표 값이 없는(null) 재료가 하나라도 있으면 그 영양소는 "일부 재료 데이터 없음"으로 보여 주고,
     기록할 때는 null(모름)로 저장합니다. 0으로 바꾸지 않습니다.
   - 식단 탭의 '기록/분석' 옆에 '레시피' 작은 탭을 얹습니다. 기존 화면 코드는 건드리지 않습니다.
   ========================================================= */
const Recipe = (() => {
  const DB = typeof RECIPE_DB !== 'undefined' ? RECIPE_DB : { recipes: [] };
  const list = DB.recipes;
  const byId = new Map(list.map(r => [r.id, r]));
  const norm = t => (t || '').toLowerCase().replace(/[\s·()\-_,/]/g, '');

  // 요리명·다른 이름·재료 이름으로 찾기
  function search(q) {
    const k = norm(q);
    if (!k) return list.slice();
    const hit = [];
    list.forEach(r => {
      const nm = norm(r.name), al = (r.aliases || []).map(norm);
      const ing = r.servings['2'].ingredients.map(i => norm(i.name)).join('|');
      let s = -1;
      if (nm === k || al.includes(k)) s = 100; else if (nm.includes(k) || al.some(a => a.includes(k))) s = 60; else if (ing.includes(k)) s = 20;
      if (s >= 0) hit.push([s, r]);
    });
    return hit.sort((a, b) => b[0] - a[0]).map(x => x[1]);
  }

  // n인분 표의 영양 합계: { k: { v, have, total, skip } }  have = 값이 있는 재료 수, total = 계산 대상 재료 수
  function nutrition(r, n) {
    const ings = r.servings[String(n)].ingredients, out = {};
    Nutri.KEYS.forEach(k => { out[k] = { v: 0, have: 0, total: 0 }; });
    const skipped = [];
    ings.forEach(i => {
      if (i.g == null) { skipped.push(`${i.name}(${i.display})`); return; }      // '약간'은 계산에서 뺌
      if (!i.foodId) { skipped.push(i.name); return; }                           // 물
      const f = Nutri.get(i.foodId);
      Nutri.KEYS.forEach(k => {
        const o = out[k]; o.total++;
        const v = f && f.per[k];
        if (v != null) { o.v += v * i.g / 100; o.have++; }
      });
    });
    return { per: out, skipped };
  }
  // 기록용 1인분 값 (일부 재료 값이 없는 영양소는 null)
  function perServing(r, n) {
    const { per } = nutrition(r, n), o = {};
    Nutri.KEYS.forEach(k => {
      const x = per[k];
      o[k] = x.total && x.have === x.total ? Math.round(x.v / n * 100) / 100 : null;
    });
    if (o.kcal != null) o.kcal = Math.round(o.kcal);
    return o;
  }
  // 식사 기록에서 id로 다시 찾을 수 있게 음식으로 등록 (인분 표마다 1개)
  const foods = [];
  list.forEach(r => [1, 2, 3, 4].forEach(n => foods.push({
    id: `recipe:${r.id}:${n}`, name: `${r.name} (레시피)`, basis: 'serving', servingLabel: `${n}인분 표 기준 1인분`,
    per: perServing(r, n), source: 'recipe', kind: 'recipe', tier: 'd', place: 'home', unit: 'g', serving: null, recipeId: r.id,
  })));
  if (typeof Nutri !== 'undefined') Nutri.register(foods);

  return { list, get: id => byId.get(id) || null, search, nutrition, food: (id, n) => Nutri.get(`recipe:${id}:${n}`), built: DB.built };
})();

// ---------- 화면 ----------
const rcpPrevRender = RENDER.food;
RENDER.food = () => {
  const F = S.form;
  if (F.foodView !== 'rcp') {
    rcpPrevRender();
    const row = document.querySelector('#scr-food > .choice');
    if (row) row.insertAdjacentHTML('beforeend', '<button type="button" data-act="foodView" data-val="rcp">레시피</button>');
    return;
  }
  $('#scr-food').innerHTML = `<div class="choice" style="margin-bottom:var(--sp-3)">
      <button type="button" data-act="foodView" data-val="rec">기록</button>
      <button type="button" data-act="foodView" data-val="ana">분석</button>
      <button type="button" data-act="foodView" data-val="rcp" class="on">레시피</button></div>
    ${F.rcpId && Recipe.get(F.rcpId) ? rcpDetail(Recipe.get(F.rcpId)) : rcpListView()}`;
};

function rcpListView() {
  const q = S.form.rcpQ || '';
  return `<div class="eyebrow">식사</div><h1 style="margin:0">레시피</h1>
    <input type="search" class="rcp-search" placeholder="요리·재료 검색 (예: 찌개, 두부)" aria-label="레시피 검색" value="${esc(q)}" style="margin-top:var(--sp-3)">
    <div class="rcp-res">${rcpResults()}</div>
    <p class="xs muted">요리마다 여러 출처를 비교해 정한 표준 레시피예요(지금 ${Recipe.list.length}개). 영양은 재료 양으로 계산한 '산출값'이에요.</p>`;
}
function rcpResults() {
  const hit = Recipe.search(S.form.rcpQ || '');
  if (!hit.length) return '<p class="small muted" style="margin-top:var(--sp-2)">찾는 요리가 없어요.</p>';
  const item = (r, cat) => {
    const kcal = (Recipe.food(r.id, 2) || { per: {} }).per.kcal;
    return `<button class="btn meal-hit" data-act="rcpOpen" data-id="${esc(r.id)}"><span class="nm">${esc(r.name)}<span class="xs muted meta">${r.kind === 'variant' ? '별미' : '정석'} · ${cat ? esc(r.category) + ' · ' : ''}출처 ${r.sourceCount || r.sources.length}곳 비교</span></span><span class="small muted">${kcal == null ? '' : `1인분 약 ${kc(kcal)}kcal`}</span></button>`;
  };
  if ((S.form.rcpQ || '').trim()) return hit.map(r => item(r, true)).join('');
  const cats = [...new Set(hit.map(r => r.category))];               // 검색어가 없으면 분류별로 묶어 보여 줌
  return cats.map(c => `<div class="eyebrow" style="margin-top:var(--sp-4)">${esc(c)}</div>${hit.filter(r => r.category === c).map(r => item(r, false)).join('')}`).join('');
}

function rcpDetail(r) {
  const F = S.form, n = F.rcpN || 2, T = r.servings[String(n)], fv = x => x >= 100 ? Math.round(x).toLocaleString() : Nutri.fmtN(x);
  const { per, skipped } = Recipe.nutrition(r, n);
  const one = k => { const x = per[k]; return x.total ? x.v / n : null; };
  const part = k => per[k].have < per[k].total;
  const cell = (k, unit) => {
    const x = per[k];
    if (!x.have) return '<span class="muted">모름</span>';
    return `${part(k) ? '<span class="xs muted">일부만</span> ' : ''}<b>${k === 'kcal' ? kc(one(k)) : fv(one(k))}</b>${unit}`;
  };
  const rows = [['kcal', '칼로리', 'kcal'], ['carb_g', '탄수화물', 'g'], ['protein_g', '단백질', 'g'], ['fat_g', '지방', 'g'], ['sodium_mg', '나트륨', 'mg'],
    ['sugar_g', '당류', 'g'], ['fiber_g', '식이섬유', 'g'], ['calcium_mg', '칼슘', 'mg'], ['potassium_mg', '칼륨', 'mg'], ['cholesterol_mg', '콜레스테롤', 'mg']];
  const partial = Nutri.KEYS.filter(k => per[k].have && per[k].have < per[k].total).map(k => Nutri.LABEL[k][0]);
  const eat = F.rcpEat || 1;
  const role = { main: '', seasoning: '양념', liquid: '국물', garnish: '' };
  return `<div class="row between"><button class="btn small" data-act="rcpBack">‹ 목록</button><span class="xs muted">${r.kind === 'variant' ? '별미' : '정석'} · ${esc(r.category)}</span></div>
    <h1 style="margin:var(--sp-3) 0 0">${esc(r.name)}</h1>
    <div class="card" style="margin-top:var(--sp-3)">
      <div class="field"><label>인분</label><div class="choice">${[1, 2, 3, 4].map(k => `<button type="button" data-act="rcpN" data-val="${k}" class="${k === n ? 'on' : ''}">${k}인분</button>`).join('')}</div></div>
      <div class="kv"><span>시간</span><span>약 ${T.time_min}분</span><span>조리 도구</span><span>${esc(T.pan_note)}</span></div>
    </div>
    <div class="card">
      <div class="card-title">재료 (${n}인분)</div>
      <div class="ana-tbl"><table><tbody>
        ${T.ingredients.map(i => `<tr><td>${esc(i.name)}${role[i.role] ? ` <span class="xs muted">${role[i.role]}</span>` : ''}</td><td style="text-align:right">${esc(i.display)}${i.origin === 'reviewed' ? ' <span class="xs muted" title="출처에 이 인분 값이 없어 검수로 정한 값">검수</span>' : ''}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="xs muted" style="margin-bottom:0">${n === 2 ? '2인분은 출처들의 값(중앙값)을 계량 단위로 맞춘 거예요.' : "'검수'는 출처에 이 인분 값이 없어 정한 값이에요. 주재료는 인분에 맞춰 늘리고, 양념·국물은 덜 늘렸어요."} 큰술 = 15ml 계량스푼.</p>
    </div>
    <div class="card">
      <div class="card-title">만드는 순서</div>
      <ol class="small" style="margin:0;padding-left:1.2em">${r.steps.map(s => `<li style="margin-bottom:var(--sp-2)">${esc(s)}</li>`).join('')}</ol>
      ${r.notes ? `<p class="xs muted" style="margin-bottom:0">${esc(r.notes)}</p>` : ''}
    </div>
    <div class="card">
      <div class="card-title">1인분 영양 <span class="xs muted">(산출값)</span></div>
      <div class="kv">${rows.map(([k, t, u]) => `<span>${t}</span><span>${cell(k, u)}</span>`).join('')}</div>
      <p class="xs muted" style="margin-bottom:0">재료 g × 국가표준식품성분표로 계산했어요. 끓이며 줄어드는 양·국물을 남기는 양은 반영하지 않았어요.${skipped.length ? ` 계산에서 뺀 것: ${esc(skipped.join(', '))}.` : ''}${rows.some(([k]) => per[k].total && !per[k].have) ? ' 모름 = 성분표에 그 영양소 값이 없는 것.' : ''}${partial.length ? ` 일부 재료 데이터 없음: ${esc(partial.join(', '))}.` : ''}</p>
    </div>
    <div class="card">
      <div class="card-title">이 요리 먹었어요</div>
      <div class="field"><label>먹은 양</label>${stepper('rcpEat', eat, '인분')}</div>
      <button class="btn primary" style="margin-top:var(--sp-3)" data-act="rcpAte">${n}인분 표 기준 ${eat}인분 기록하기</button>
      <p class="xs muted" style="margin-bottom:0">지금 시각으로 오늘 식사 기록에 넣어요. 값이 없는 영양소는 '모름'으로 남아요.</p>
    </div>
    <div class="card">
      <div class="card-title">비교한 출처 ${r.sourceCount || r.sources.length}곳</div>
      <ul class="xs" style="margin:0;padding-left:1.2em">${r.sources.map(s => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${esc(s.title)}</a> ${s.servings_in_source ? `<span class="muted">(${s.servings_in_source}인분)</span>` : ''}</li>`).join('')}</ul>
      <p class="xs muted" style="margin-bottom:0">재료·분량은 출처를 비교해 정했고, 순서는 직접 쓴 요약이에요. 사진·글은 옮기지 않았어요.</p>
    </div>`;
}

document.addEventListener('input', e => {
  const el = e.target;
  if (el.classList && el.classList.contains('rcp-search')) {
    S.form.rcpQ = el.value;
    const res = document.querySelector('.rcp-res'); if (res) res.innerHTML = rcpResults();
  }
});

Object.assign(ACT, {
  rcpOpen: el => { S.form.rcpId = el.dataset.id; S.form.rcpN = 2; S.form.rcpEat = 1; rerender(); window.scrollTo(0, 0); },
  rcpBack: () => { S.form.rcpId = null; rerender(); },
  rcpN: el => { S.form.rcpN = +el.dataset.val; rerender(); },
  rcpEat: el => { S.form.rcpEat = Math.min(4, Math.max(0.5, (S.form.rcpEat || 1) + +el.dataset.d * 0.5)); rerender(); },
  rcpAte: async () => {
    const F = S.form, r = Recipe.get(F.rcpId), n = F.rcpN || 2, f = r && Recipe.food(r.id, n);
    if (!f) return;
    const log = makeLog(f, { servings: F.rcpEat || 1, amount: null }, 'recipe');
    log.date = ymd(); log.time = nowHM(); log.meal = Nutri.mealOf(log.time); log.place = 'home'; log.nameSnapshot = r.name;
    await mealSaveLog(log);
    toast(`${r.name} ${F.rcpEat || 1}인분을 오늘 기록에 넣었어요`);
    rerender();
  },
});
