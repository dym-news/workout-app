/* =========================================================
   사진 입력 (SPEC v2.1 단계 3, §7-1·§7-5·§8)
   - 음식 사진 → 중계 함수 → 이름 후보(최대 5개)만 받음 → 도영님이 골라 검색·양 정하기 → 넣기
     (칼로리·영양 숫자는 AI가 만들지 않고 식품 DB 값만 씀)
   - 영양성분표 사진 → 라벨에 인쇄된 숫자 읽기 → 앱이 점검 → 도영님이 고치고 확인해야 '내 음식'에 등록
   - 보내기 전에 사진을 다시 그려(JPEG) 위치·촬영 정보(EXIF)를 지우고 줄임. 사진 말고는 아무것도 보내지 않음
   - 설정(켜기·중계 주소·기기 토큰)은 이 기기에만 저장(localStorage). 백업 파일에도 들어가지 않음
   meals.js·analysis.js 다음에 불러옵니다.
   ========================================================= */
const AI = (() => {
  const KEY_SET = 'ai-settings', KEY_TOKEN = 'ai-device-token';
  const MAX_SIDE = 1280, MAX_B64 = 1_400_000;
  const get = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : v; } catch (e) { return d; } };
  const set = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { /* 저장 불가 */ } };
  const settings = () => { try { return Object.assign({ on: false, url: '' }, JSON.parse(get(KEY_SET, '{}'))); } catch (e) { return { on: false, url: '' }; } };
  const save = s => set(KEY_SET, JSON.stringify({ on: !!s.on, url: s.url || '' }));
  const token = () => get(KEY_TOKEN, '');
  const ready = () => { const s = settings(); return s.on && /^https:\/\/[^\s/]+/.test(s.url) && token().length >= 32; };

  function newToken() {
    const b = new Uint8Array(32); crypto.getRandomValues(b);
    const t = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    set(KEY_TOKEN, t); return t;
  }
  async function hashOf(t) {
    const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, '0')).join('');
  }

  // 사진 → JPEG(base64). 캔버스에 다시 그리면 EXIF(위치·기기·시각)가 남지 않음
  async function prepare(file) {
    if (!file || !/^image\//.test(file.type)) throw new Error('not_image');
    const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
    let scale = Math.min(1, MAX_SIDE / Math.max(bmp.width, bmp.height)), q = 0.82, b64 = '';
    for (let i = 0; i < 5; i++) {
      const c = document.createElement('canvas');
      c.width = Math.round(bmp.width * scale); c.height = Math.round(bmp.height * scale);
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      const url = c.toDataURL('image/jpeg', q); b64 = url.slice(url.indexOf(',') + 1);
      if (b64.length <= MAX_B64) break;
      scale *= 0.8; q = Math.max(0.6, q - 0.08);
    }
    if (bmp.close) bmp.close();
    if (b64.length > MAX_B64) throw new Error('too_big');
    return b64;
  }

  async function send(kind, b64) {
    const s = settings();
    let r;
    try {
      r = await fetch(s.url.replace(/\/+$/, '') + '/' + kind, {
        method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token() },
        body: JSON.stringify({ image: b64 }), cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer',
      });
    } catch (e) { throw new Error('network'); }
    let j = null; try { j = await r.json(); } catch (e) { /* 형식 오류 */ }
    if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || 'http_' + r.status);
    if (j.kind !== kind || typeof j.data !== 'object') throw new Error('bad_answer');
    return j;
  }

  const ERR = {
    network: '중계 함수에 연결하지 못했어요. 인터넷과 중계 주소를 확인해 주세요.',
    token: '기기 확인값이 중계 함수에 넣은 값과 달라요. 설정의 확인값을 다시 넣어 주세요.',
    origin: '이 앱 주소는 중계 함수에서 허용되지 않았어요(ALLOWED_ORIGINS).',
    daily_limit: '오늘 사진 분석 횟수를 다 썼어요. 검색으로 넣어 주세요.',
    too_big: '사진이 너무 커요. 다시 찍어 주세요.', not_image: '사진 파일이 아니에요.',
    refused: '이 사진은 읽지 못했어요. 검색으로 넣어 주세요.', no_answer: '사진을 읽지 못했어요. 다시 찍거나 검색으로 넣어 주세요.',
    bad_answer: '답의 형식이 맞지 않아 버렸어요. 다시 해 주세요.', ai_busy: 'AI가 잠시 바빠요. 조금 뒤에 다시 해 주세요.',
    ai_error: '사진을 읽지 못했어요. 다시 찍거나 검색으로 넣어 주세요.',
  };
  const errText = e => ERR[e && e.message] || `문제가 생겼어요 (${esc(e && e.message)}). 검색으로 넣어 주세요.`;

  // ---------- 음식 사진 답 점검 (형식이 다르면 버림) ----------
  function cleanMeal(d) {
    if (!d || !Array.isArray(d.foods)) throw new Error('bad_answer');
    return d.foods.filter(f => f && typeof f.name === 'string' && f.name.trim())
      .slice(0, 5).map(f => ({ name: f.name.trim().slice(0, 40), hint: typeof f.portion_hint === 'string' ? f.portion_hint.slice(0, 30) : '' }));
  }

  // ---------- 라벨 값 점검 (§7-5) ----------
  const LABEL_KEYS = ['kcal', 'carb_g', 'sugar_g', 'protein_g', 'fat_g', 'sat_fat_g', 'trans_fat_g', 'cholesterol_mg', 'sodium_mg'];
  function cleanLabel(d) {
    if (!d || typeof d !== 'object') throw new Error('bad_answer');
    const n = v => (typeof v === 'number' && Number.isFinite(v)) ? v : null;
    const out = { readable: d.readable === true, name: typeof d.product_name === 'string' ? d.product_name.slice(0, 60) : '',
      basis: ['per_100g', 'per_100ml', 'per_serving', 'per_package'].includes(d.basis) ? d.basis : '',
      amount: n(d.basis_amount), unit: d.basis_unit === 'ml' ? 'ml' : 'g', pkg: n(d.package_amount), v: {} };
    if (out.basis === 'per_100ml') out.unit = 'ml';
    LABEL_KEYS.forEach(k => { out.v[k] = n(d[k]); });
    return out;
  }
  function checkLabel(L) {
    const w = [], v = L.v, per100 = L.basis === 'per_100g' || L.basis === 'per_100ml' ? 1 : (L.amount ? 100 / L.amount : null);
    if (!L.basis) w.push('기준량(100g당 / 1회 제공량 / 총 내용량)을 골라 주세요.');
    if (v.kcal == null) w.push('칼로리가 비어 있어요. 라벨을 보고 넣어 주세요.');
    LABEL_KEYS.forEach(k => { if (v[k] != null && v[k] < 0) w.push(`${Nutri.LABEL[k][0]} 값이 음수예요.`); });
    if (v.kcal != null && v.carb_g != null && v.protein_g != null && v.fat_g != null) {
      const est = 4 * v.carb_g + 4 * v.protein_g + 9 * v.fat_g, diff = Math.abs(est - v.kcal);
      if (diff > Math.max(20, v.kcal * 0.2)) w.push(`칼로리(${kc(v.kcal)})와 탄·단·지로 계산한 값(약 ${kc(est)})이 많이 달라요. 숫자를 다시 봐 주세요.`);
    }
    if (v.sugar_g != null && v.carb_g != null && v.sugar_g > v.carb_g) w.push('당류가 탄수화물보다 많아요. 단위나 숫자를 확인해 주세요.');
    if (v.sat_fat_g != null && v.fat_g != null && v.sat_fat_g > v.fat_g) w.push('포화지방이 지방보다 많아요. 숫자를 확인해 주세요.');
    if (per100 != null) {
      if (v.kcal != null && v.kcal * per100 > 900) w.push('100g당 900kcal가 넘어요. 기준량이나 숫자를 확인해 주세요.');
      if (v.sodium_mg != null && v.sodium_mg * per100 > 10000) w.push('나트륨이 지나치게 많아요. mg인지 확인해 주세요.');
    }
    if ((L.basis === 'per_serving' || L.basis === 'per_package') && !L.amount) w.push('1회 제공량(또는 총 내용량)의 g·ml을 모르면 "1개" 단위로만 기록돼요.');
    return w;
  }
  // 확인한 라벨 → 내 음식
  function labelFood(L) {
    const per = Object.fromEntries(Nutri.KEYS.map(k => [k, null]));
    let basis = 'serving', serving = null, mul = 1;
    if (L.basis === 'per_100g' || L.basis === 'per_100ml') basis = '100';
    else if (L.amount > 0) { basis = '100'; serving = L.amount; mul = 100 / L.amount; }
    LABEL_KEYS.forEach(k => { if (L.v[k] != null) per[k] = Math.round(L.v[k] * mul * 100) / 100; });
    return { id: 'label:' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), name: L.name.trim(), basis, unit: L.unit, serving, per,
      source: 'label', tier: 'mine', place: 'store', created: new Date().toISOString() };
  }

  return { settings, save, token, ready, newToken, hashOf, prepare, send, errText, cleanMeal, cleanLabel, checkLabel, labelFood, LABEL_KEYS };
})();

// ---------- 식단 탭: 사진 버튼과 결과 (meals.js의 넣기 카드 안에 들어감) ----------
function aiPhotoBlock() {
  if (!AI.ready()) return '';
  const F = S.form, A = F.ai || {};
  return `<div class="ai-box">
    <div class="row" style="gap:var(--sp-2)">
      <button class="btn small" data-act="aiShoot" data-kind="analyze-meal" ${A.busy ? 'disabled' : ''}>음식 사진으로 찾기</button>
      <button class="btn small" data-act="aiShoot" data-kind="read-label" ${A.busy ? 'disabled' : ''}>영양성분표 사진 등록</button>
    </div>
    <input type="file" accept="image/*" capture="environment" id="ai-file" hidden>
    ${A.busy ? `<p class="small muted">사진을 줄이고 위치 정보를 지운 뒤 보내는 중이에요…</p>` : ''}
    ${A.err ? `<div class="notice warn slim">${A.err}</div>` : ''}
    ${A.meal ? aiMealResult(A.meal) : ''}
    ${A.label ? aiLabelForm(A.label) : ''}
  </div>`;
}
function aiMealResult(foods) {
  if (!foods.length) return '<div class="notice info slim">사진에서 음식을 찾지 못했어요. 검색으로 넣어 주세요.</div>';
  return `<div class="small bold" style="margin-top:var(--sp-3)">사진에서 찾은 이름 <span class="xs muted">(눌러서 검색 → 골라서 넣어야 저장돼요)</span></div>
    <div class="chips">${foods.map((f, i) => `<button class="chip" data-act="aiChip" data-i="${i}">${esc(f.name)}${f.hint ? ` <span class="muted">${esc(f.hint)}</span>` : ''}</button>`).join('')}
      <button class="chip" data-act="aiClose">닫기</button></div>
    <p class="xs muted" style="margin:4px 0 0">AI는 이름만 알려 줘요. 칼로리·영양은 식품 DB 값이에요.</p>`;
}
function aiLabelForm(L) {
  const bs = [['per_100g', '100g당'], ['per_100ml', '100ml당'], ['per_serving', '1회 제공량'], ['per_package', '총 내용량']];
  const field = (k) => `<div class="field"><label for="al-${k}">${Nutri.LABEL[k][0]} <span class="muted">(${k === 'kcal' ? 'kcal' : Nutri.LABEL[k][1]})</span></label><input type="number" inputmode="decimal" id="al-${k}" data-al="${k}" value="${L.v[k] ?? ''}" placeholder="모름"></div>`;
  if (!L.readable && !L.edit) return `<div class="notice warn slim">영양성분표를 읽지 못했어요. 라벨이 잘 보이게 다시 찍어 주세요.</div>`;
  return `<div class="pick" style="margin-top:var(--sp-3)">
    <div class="row between"><b>영양성분표 확인</b><button class="btn small" data-act="aiClose">취소</button></div>
    <p class="xs muted" style="margin:4px 0 var(--sp-3)">라벨에서 읽은 숫자예요. 라벨과 같은지 보고, 다르면 고쳐 주세요. '확인하고 등록'을 눌러야 저장돼요.</p>
    <div class="field"><label for="al-name">제품 이름</label><input type="text" id="al-name" data-al="name" value="${esc(L.name)}" placeholder="예: OO 초코과자"></div>
    <div class="field"><label>기준량</label><div class="choice wrap2">${bs.map(([v, t]) => `<button type="button" data-act="aiBasis" data-val="${v}" class="${L.basis === v ? 'on' : ''}">${t}</button>`).join('')}</div></div>
    ${L.basis === 'per_serving' || L.basis === 'per_package' ? `<div class="grid2"><div class="field"><label for="al-amount">그 양 <span class="muted">(${L.unit})</span></label><input type="number" inputmode="decimal" id="al-amount" data-al="amount" value="${L.amount ?? ''}" placeholder="예: 30"></div>
      <div class="field"><label>단위</label><div class="choice"><button type="button" data-act="aiUnit" data-val="g" class="${L.unit === 'g' ? 'on' : ''}">g</button><button type="button" data-act="aiUnit" data-val="ml" class="${L.unit === 'ml' ? 'on' : ''}">ml</button></div></div></div>` : ''}
    <div class="grid2">${AI.LABEL_KEYS.map(field).join('')}</div>
    <div class="ai-warn">${aiWarnHtml(L)}</div>
    <button class="btn primary" data-act="aiLabelSave" id="ai-save" ${aiCanSave(L) ? '' : 'disabled'}>확인하고 등록</button>
  </div>`;
}

const aiCanSave = L => !!(L.name.trim() && L.v.kcal != null && L.basis);
function aiWarnHtml(L) {
  const w = AI.checkLabel(L);
  return w.length ? `<div class="notice warn slim">${w.map(esc).join('<br>')}</div>` : '<div class="notice info slim">점검에서 이상한 점을 찾지 못했어요. 그래도 라벨과 한 번 비교해 주세요.</div>';
}
// 사진 고르기 → 줄이기 → 보내기
document.addEventListener('change', async e => {
  if (e.target.id !== 'ai-file') return;
  const file = e.target.files && e.target.files[0], kind = e.target.dataset.kind; e.target.value = '';
  if (!file || !kind) return;
  const A = S.form.ai = { busy: true }; rerender();
  try {
    const b64 = await AI.prepare(file);
    const j = await AI.send(kind, b64);
    if (kind === 'analyze-meal') S.form.ai = { meal: AI.cleanMeal(j.data) };
    else S.form.ai = { label: AI.cleanLabel(j.data) };
  } catch (err) { S.form.ai = { err: AI.errText(err) }; }
  A.busy = false; rerender();
  const box = document.querySelector('.ai-box'); if (box) box.scrollIntoView({ block: 'nearest' });
});
// 라벨 칸 고치기 (전체를 다시 그리지 않음 → 입력이 끊기지 않게, 점검 문구는 바깥으로 나갈 때 갱신)
document.addEventListener('input', e => {
  const k = e.target.dataset && e.target.dataset.al; if (!k) return;
  const L = S.form.ai && S.form.ai.label; if (!L) return;
  if (k === 'name') L.name = e.target.value;
  else if (k === 'amount') L.amount = num(e.target.value);
  else L.v[k] = num(e.target.value);
  L.edit = true;
  const w = document.querySelector('.ai-warn'); if (w) w.innerHTML = aiWarnHtml(L);
  const b = $('#ai-save'); if (b) b.disabled = !aiCanSave(L);
});

Object.assign(ACT, {
  aiShoot: el => { const f = $('#ai-file'); if (!f) return; f.dataset.kind = el.dataset.kind; S.form.ai = {}; f.click(); },
  aiClose: () => { S.form.ai = null; rerender(); },
  aiChip: el => {
    const f = S.form.ai && S.form.ai.meal && S.form.ai.meal[+el.dataset.i]; if (!f) return;
    S.form.mealQ = f.name; rerender();
    const r = document.querySelector('.meal-res'); if (r) r.scrollIntoView({ block: 'nearest' });
  },
  aiBasis: el => { const L = S.form.ai && S.form.ai.label; if (!L) return; L.basis = el.dataset.val; if (L.basis === 'per_100ml') L.unit = 'ml'; if (L.basis === 'per_100g') L.unit = 'g'; rerender(); },
  aiUnit: el => { const L = S.form.ai && S.form.ai.label; if (!L) return; L.unit = el.dataset.val; rerender(); },
  aiLabelSave: async () => {
    const L = S.form.ai && S.form.ai.label; if (!L || !L.name.trim() || L.v.kcal == null || !L.basis) return;
    if (AI.LABEL_KEYS.some(k => L.v[k] != null && L.v[k] < 0)) { toast('음수 값은 등록할 수 없어요'); return; }
    const f = AI.labelFood(L);
    await DB.put('myFoods', f); await loadAll();
    S.form.ai = null; toast(`${f.name} 등록했어요`);
    openPick(f.id);
  },
  // 설정
  aiToggle: () => { const s = AI.settings(); s.on = !s.on; AI.save(s); rerender(); },
  aiTokenNew: async () => {
    if (AI.token() && !confirm('새 토큰을 만들면 중계 함수에 넣은 확인값도 바꿔야 해요. 만들까요?')) return;
    AI.newToken(); S.form.aiHash = await AI.hashOf(AI.token()); rerender();
  },
  aiCopyHash: async () => { try { await navigator.clipboard.writeText(S.form.aiHash || ''); toast('확인값을 복사했어요'); } catch (e) { toast('복사하지 못했어요. 길게 눌러 복사해 주세요'); } },
  aiCheck: async () => {
    const s = AI.settings(); S.form.aiCheckMsg = '확인 중…'; rerender();
    try {
      const r = await fetch(s.url.replace(/\/+$/, '') + '/analyze-meal', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + AI.token() }, body: JSON.stringify({ image: 'x' }), cache: 'no-store', credentials: 'omit' });
      const j = await r.json().catch(() => ({}));
      S.form.aiCheckMsg = j.error === 'bad_image' ? '연결됐어요 (토큰·주소 모두 맞아요). 사진은 보내지 않았어요.'
        : j.error === 'token' ? '기기 확인값이 달라요.' : j.error === 'origin' ? '이 앱 주소가 허용되지 않았어요.' : `응답: ${r.status} ${esc(j.error || '')}`;
    } catch (e) { S.form.aiCheckMsg = '연결하지 못했어요. 주소를 확인해 주세요.'; }
    rerender();
  },
});
document.addEventListener('change', e => {
  if (e.target.id !== 'ai-url') return;
  const s = AI.settings(), v = e.target.value.trim();
  if (v && !/^https:\/\//.test(v)) { toast('https:// 로 시작하는 주소만 쓸 수 있어요'); return; }
  s.url = v; AI.save(s); S.form.aiCheckMsg = ''; rerender();
});

// 설정 화면에 카드 하나 붙이기
const aiSettingsRender = RENDER.settings;
RENDER.settings = () => {
  aiSettingsRender();
  const s = AI.settings(), t = AI.token(), F = S.form;
  if (t && !F.aiHash) { AI.hashOf(t).then(h => { F.aiHash = h; if (S.screen === 'settings') rerender(); }); }
  const scr = $('#scr-settings'), last = scr.lastElementChild;
  const at = last && last.tagName === 'P' ? (h => last.insertAdjacentHTML('beforebegin', h)) : (h => scr.insertAdjacentHTML('beforeend', h));
  at(`<div class="card" id="ai-card">
    <div class="card-title">사진으로 넣기 (AI) <button class="btn small ${s.on ? 'on' : ''}" data-act="aiToggle">${s.on ? '켜짐' : '꺼짐'}</button></div>
    ${s.on ? `<div class="field"><label for="ai-url">중계 함수 주소</label><input type="text" inputmode="url" id="ai-url" value="${esc(s.url)}" placeholder="https://….workers.dev" autocomplete="off"></div>
      <div class="kv"><span>기기 토큰</span><span>${t ? '이 기기에 있음' : '<span class="muted">없음</span>'}</span></div>
      <button class="btn small" data-act="aiTokenNew" style="margin-top:var(--sp-2)">${t ? '토큰 새로 만들기' : '토큰 만들기'}</button>
      ${t && F.aiHash ? `<div class="field" style="margin-top:var(--sp-3)"><label>확인값 <span class="muted">(Cloudflare의 DEVICE_TOKEN_SHA256에 넣기)</span></label>
        <input type="text" readonly value="${F.aiHash}" style="font-family:monospace;font-size:var(--fs-xs)"><button class="btn small" data-act="aiCopyHash" style="margin-top:var(--sp-2)">확인값 복사</button></div>` : ''}
      ${t && s.url ? `<button class="btn small" data-act="aiCheck" style="margin-top:var(--sp-3)">연결 확인</button>${F.aiCheckMsg ? `<p class="small">${F.aiCheckMsg}</p>` : ''}` : ''}
      <p class="xs muted" style="margin-bottom:0">토큰은 이 기기에만 있고 화면에 보이지 않아요. 중계 함수에는 토큰이 아니라 확인값(바꿔 계산할 수 없는 값)만 넣어요. 사진은 보내기 전에 줄이고 위치 정보를 지워요. 체중·식단 기록은 보내지 않아요.</p>`
      : '<p class="small muted" style="margin:0">켜면 식사 탭에 사진 버튼이 생겨요. 꺼 두면 사진은 어디에도 보내지 않아요.</p>'}
  </div>`);
};
