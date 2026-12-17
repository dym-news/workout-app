/* =========================================================
   식품 영양 DB 읽기·검색·양 계산 (SPEC v2.1 §3·§5·§7, 단계 1)
   - 공공 DB: js/data/foods-dish.js (일반 음식, 앱에 포함)
              js/data/foods-ingr.js (농진청 식재료·기본 식품, 앱에 포함)
              js/data/foods-brand.js (프랜차이즈 메뉴, 처음 켤 때 한 번 받음)
              js/data/foods-store.js (편의점 판매형 가공식품, 처음 '편의점'을 고를 때 한 번 받음, 단계 4)
   - 내 음식: IndexedDB myFoods 칸 (직접 입력해 저장한 것)
   - 값이 없으면 null(모름). 0으로 바꾸지 않습니다.
   ========================================================= */
const Nutri = (() => {
  // 모든 파일의 영양소를 합친 목록 (파일에 없는 영양소는 null)
  const KEYS = ['kcal', 'carb_g', 'protein_g', 'fat_g', 'sugar_g', 'fiber_g', 'sat_fat_g', 'trans_fat_g', 'cholesterol_mg', 'sodium_mg',
    'calcium_mg', 'iron_mg', 'phosphorus_mg', 'potassium_mg', 'vitA_ugRAE', 'vitB1_mg', 'vitB2_mg', 'niacin_mg', 'vitC_mg', 'vitD_ug',
    'magnesium_mg', 'zinc_mg', 'vitB6_mg', 'folate_ugDFE', 'vitB12_ug', 'vitE_mg', 'vitK_ug'];
  // 화면에 보이는 이름·단위 (단계 1은 칼로리·탄단지만 화면에 씀, 나머지는 기록만)
  const LABEL = {
    kcal: ['칼로리', 'kcal'], carb_g: ['탄수화물', 'g'], protein_g: ['단백질', 'g'], fat_g: ['지방', 'g'],
    sugar_g: ['당류', 'g'], fiber_g: ['식이섬유', 'g'], sat_fat_g: ['포화지방', 'g'], trans_fat_g: ['트랜스지방', 'g'],
    cholesterol_mg: ['콜레스테롤', 'mg'], sodium_mg: ['나트륨', 'mg'], calcium_mg: ['칼슘', 'mg'], iron_mg: ['철', 'mg'],
    phosphorus_mg: ['인', 'mg'], potassium_mg: ['칼륨', 'mg'], vitA_ugRAE: ['비타민 A', '㎍RAE'], vitB1_mg: ['비타민 B1', 'mg'],
    vitB2_mg: ['비타민 B2', 'mg'], niacin_mg: ['니아신', 'mg'], vitC_mg: ['비타민 C', 'mg'], vitD_ug: ['비타민 D', '㎍'],
    magnesium_mg: ['마그네슘', 'mg'], zinc_mg: ['아연', 'mg'], vitB6_mg: ['비타민 B6', 'mg'], folate_ugDFE: ['엽산', '㎍DFE'],
    vitB12_ug: ['비타민 B12', '㎍'], vitE_mg: ['비타민 E', 'mg α-TE'], vitK_ug: ['비타민 K', '㎍'],
  };
  const TIER = { a: '분석', c: '수집', d: '산출', mine: '직접 입력', old: '대략값' };
  const PLACE = { home: '집밥', out: '외식', meal: '급식 자료', store: '편의점' };
  const MEALS = [['breakfast', '아침'], ['lunch', '점심'], ['dinner', '저녁'], ['snack', '간식']];
  const MEAL_NAME = Object.fromEntries(MEALS);

  // 공공 DB 행 → 음식 객체 (fileKeys: 그 파일의 영양소 순서)
  function fromRow(r, fileKeys, kind) {
    const [id, name, brand, group, cat, place, tier, unit, serving, n, nut, kcalRange, src] = r;
    const per = {}; KEYS.forEach(k => { per[k] = null; });
    fileKeys.forEach((k, i) => { per[k] = nut[i] == null ? null : nut[i]; });
    return { id, name, brand, group, cat, place, tier, unit, serving, n, kcalRange, src: src || '', kind, basis: '100', per, source: kind === 'ingr' ? 'rda' : 'mfds' };
  }
  const load = (db, kind) => (db ? db.items.map(r => fromRow(r, db.keys, kind)) : []);
  const dish = load(typeof FOOD_DB_DISH !== 'undefined' ? FOOD_DB_DISH : null, 'dish');
  const ingr = load(typeof FOOD_DB_INGR !== 'undefined' ? FOOD_DB_INGR : null, 'ingr');
  let brand = null, brandLoading = null;
  const byId = new Map([...dish, ...ingr].map(f => [f.id, f]));
  let mine = [];

  // 프랜차이즈 메뉴 파일: 처음 필요할 때 한 번 받기 (서비스 워커가 이후 폰에 보관)
  function loadBrand() {
    if (brand) return Promise.resolve(brand);
    if (brandLoading) return brandLoading;
    brandLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'js/data/foods-brand.js';
      s.onload = () => { brand = load(FOOD_DB_BRAND, 'brand'); brand.forEach(f => byId.set(f.id, f)); resolve(brand); };
      s.onerror = () => { brandLoading = null; reject(new Error('업체 메뉴 파일을 받지 못했어요. 인터넷 연결을 확인해 주세요.')); };
      document.head.appendChild(s);
    });
    return brandLoading;
  }
  const brandReady = () => !!brand;

  // 편의점·가공식품 파일 (단계 4): 처음 '편의점'을 고를 때 한 번 받기. 행 → 음식 객체로 풀기
  let store = null, storeLoading = null;
  function fromStore(db) {
    return db.items.map(([p, tail, name, m, g, serving, nut, tier]) => {
      const per = {}; KEYS.forEach(k => { per[k] = null; });
      db.keys.forEach((k, i) => { per[k] = nut[i] == null ? null : nut[i]; });
      return { id: 'mfds:' + db.idPrefix[p] + '-' + tail, name, brand: '', mfr: db.mfr[m], group: db.group[g % 100], cat: '편의점·가공식품',
        place: 'store', tier: tier || 'c', unit: g >= 100 ? 'ml' : 'g', serving, servingWord: '1개', n: 1, kind: 'store', basis: '100', per, source: 'mfds' };
    });
  }
  function loadStore() {
    if (store) return Promise.resolve(store);
    if (storeLoading) return storeLoading;
    storeLoading = new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'js/data/foods-store.js';
      s.onload = () => { store = fromStore(FOOD_DB_STORE); store.forEach(f => byId.set(f.id, f)); resolve(store); };
      s.onerror = () => { storeLoading = null; reject(new Error('편의점 식품 파일을 받지 못했어요. 인터넷 연결을 확인해 주세요.')); };
      document.head.appendChild(s);
    });
    return storeLoading;
  }
  const storeReady = () => !!store;

  // 내 음식 (myFoods 칸)
  function setMine(list) { mine.forEach(f => byId.delete(f.id)); mine = list || []; mine.forEach(f => byId.set(f.id, f)); }
  const get = id => byId.get(id) || null;
  // 레시피 산출값 등 다른 파일이 만든 음식을 id로 찾을 수 있게 등록 (검색 목록에는 넣지 않음)
  function register(list) { (list || []).forEach(f => byId.set(f.id, f)); }

  // ---------- 검색 ----------
  const norm = t => (t || '').toLowerCase().replace(/[\s·()\-_,/]/g, '');
  // 같은 음식을 다르게 부르는 말 (검색할 때만 씀)
  const SYN = [['계란', '달걀'], ['후라이', '프라이'], ['목살', '목심'], ['와인', '포도주'], ['요거트', '요구르트'], ['흰쌀밥', '쌀밥'],
    ['흰밥', '쌀밥'], ['북엇국', '북어국'], ['만둣국', '만두국'], ['햇반', '즉석밥']];
  // 검색어 → 여러 형태 (띄어쓰기 단위 조각 목록들)
  function variants(q) {
    const base = [q.trim().toLowerCase()];
    SYN.forEach(([a, b]) => base.slice().forEach(v => { if (v.includes(a)) base.push(v.split(a).join(b)); }));
    const out = [];
    base.forEach(v => {
      const toks = v.split(/\s+/).map(norm).filter(Boolean);
      if (toks.length) out.push(toks);
      // 붙여 쓴 말("삶은달걀")은 두 조각으로 나눠서도 찾기
      if (toks.length === 1 && toks[0].length >= 3 && toks[0].length <= 8) {
        for (let i = 2; i <= toks[0].length - 1; i++) out.push([toks[0].slice(0, i), toks[0].slice(i)]);
      }
    });
    return out;
  }
  // freq: { foodId: 먹은 횟수 } — 자주 먹은 것을 위로
  function search(q, { place = 'home', withBrand = false, withStore = false, freq = {}, limit = 30 } = {}) {
    const k = norm(q); if (!k) return [];
    const vs = variants(q), exact = vs.map(t => t.join(''));
    const pool = [...mine, ...dish, ...ingr, ...(withBrand && brand ? brand : []), ...(withStore && store ? store : [])];
    const out = [];
    for (const f of pool) {
      const nm = f._nm || (f._nm = norm(f.name)), all = f._all || (f._all = nm + norm(f.group) + norm(f.brand) + norm(f.cat) + norm(f.mfr));
      let hit = -1;
      vs.forEach((toks, i) => { if (hit < 0 && toks.every(t => all.includes(t))) hit = i; });
      if (hit < 0) continue;
      let s = 0;
      if (exact.includes(nm)) s += 100; else if (exact.some(e => nm.startsWith(e))) s += 60; else if (exact.some(e => nm.includes(e))) s += 30;
      if (vs[hit].length > 1 && !q.includes(' ')) s -= 5;     // 나눠서 찾은 것은 조금 뒤로
      if (f.source === 'mine') s += 40;
      if (f.place === place) s += 25; else if (f.place === 'meal') s -= 10;
      if (f.kind === 'ingr') s -= 8;                         // 같은 이름이면 요리를 먼저
      if (f.kind === 'ingr' && exact.includes(norm(f.group))) s += 20 + (f.name.includes('생것') ? 6 : 0);   // '귤' → '귤, 온주밀감, 생것'
      if (f.brand) s -= 15;
      s += Math.min(40, (freq[f.id] || 0) * 8);
      s -= nm.length * 0.3;           // 짧은(기본) 이름 먼저
      out.push([s, f]);
    }
    return out.sort((a, b) => b[0] - a[0]).slice(0, limit).map(x => x[1]);
  }

  // ---------- 양 ----------
  // '1인분'으로 부를 수 있는지: 식품중량이 있고 딱 100(기준량)이 아닐 때만 (단계1-설계.md §10)
  const hasServing = f => f.basis === 'serving' || (f.serving != null && f.serving > 0 && f.serving !== 100);
  const unitOf = f => f.unit || 'g';
  function servingText(f) {
    if (f.basis === 'serving') return f.servingLabel ? `1인분 (${f.servingLabel})` : '1인분';
    return hasServing(f) ? `${f.servingWord || '1인분'} = ${fmtN(f.serving)}${unitOf(f)}` : `${unitOf(f)}로 입력`;
  }
  // 넣을 양 → { servings, amount } 정리 (둘 중 하나로 다른 하나 계산)
  function normalizeAmount(f, { servings = null, amount = null }) {
    if (f.basis === 'serving') return { servings: servings == null ? 1 : servings, amount: null };
    if (servings != null && hasServing(f)) return { servings, amount: round1(servings * f.serving) };
    return { servings: null, amount: amount == null ? (hasServing(f) ? f.serving : 100) : amount };
  }
  // 그 양을 먹었을 때 영양 (null 유지)
  function portion(per, basis, { servings, amount }) {
    const mul = basis === 'serving' ? (servings == null ? 1 : servings) : (amount == null ? 0 : amount) / 100;
    const out = {};
    for (const k of KEYS) out[k] = per[k] == null ? null : round2(per[k] * mul);
    if (out.kcal != null) out.kcal = Math.round(out.kcal);
    return out;
  }

  // ---------- 하루 합계 ----------
  // rows: [{ nut: {...} }] → { kcal: { sum, have, total }, ... }  have = 값이 있는 기록 수
  function sum(rows) {
    const out = {};
    for (const k of KEYS) {
      let s = 0, have = 0;
      rows.forEach(r => { const v = r.nut ? r.nut[k] : null; if (v != null) { s += v; have++; } });
      out[k] = { sum: k === 'kcal' ? Math.round(s) : round1(s), have, total: rows.length };
    }
    return out;
  }

  // 먹은 시각 → 끼니 (단계1-설계.md §3)
  function mealOf(hm) {
    const [h, m] = String(hm || '12:00').split(':').map(Number), t = h * 60 + (m || 0);
    if (t >= 240 && t < 660) return 'breakfast';
    if (t >= 660 && t < 900) return 'lunch';
    if (t >= 900 && t < 1020) return 'snack';
    if (t >= 1020 && t < 1260) return 'dinner';
    return 'snack';
  }

  function round1(x) { return Math.round(x * 10) / 10; }
  function round2(x) { return Math.round(x * 100) / 100; }
  function fmtN(x) { return x == null ? '' : String(round1(x)); }
  const sourceText = f => f.source === 'mine' ? '직접 입력한 음식' : f.source === 'label' ? '영양성분표 사진으로 등록'
    : f.source === 'recipe' ? '레시피 재료로 계산한 산출값'
    : f.kind === 'ingr' ? `식재료·기본 식품 · ${f.cat} · ${f.src || '국가표준식품성분표'}`
    : f.kind === 'store' ? `편의점·가공식품 · ${f.group} · ${f.mfr} · ${TIER[f.tier] || ''}`
    : `${PLACE[f.place] || ''} · ${TIER[f.tier] || ''}${f.n ? ` · 출처 ${f.n}개` : ''}${f.brand ? ` · ${f.brand} 제공` : ''}`;

  return {
    KEYS, LABEL, TIER, PLACE, MEALS, MEAL_NAME, META: typeof FOOD_DB_DISH !== 'undefined' ? FOOD_DB_DISH : null,
    META_INGR: typeof FOOD_DB_INGR !== 'undefined' ? FOOD_DB_INGR : null,
    count: () => dish.length + ingr.length, pool: () => [...mine, ...dish, ...ingr], loadBrand, brandReady, loadStore, storeReady, setMine, get, register, search,
    hasServing, unitOf, servingText, normalizeAmount, portion, sum, mealOf, sourceText, fmtN, round1,
  };
})();
