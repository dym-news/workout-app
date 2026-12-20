/* 인바디 추이·이력 비교 (단계 9)
   - 추이: 처음/지난번 대비 변화 요약 + 그래프(지방·근육 함께) + 전체 기록 표
   - 비교: 두 날짜를 골라 나란히
   값은 입력한 기록 그대로 씀. 계산값은 체지방량(체중×체지방률)과 BMI(체중÷키²) 두 개뿐.
   판정 기준은 Logic.bodyAssess와 같음: BMI·허리 대한비만학회(2022) · 체지방률·내장지방·세포외수분비 InBody · 복부지방률 WHO */
const BodyTrend = (() => {
  const r1 = v => Math.round(v * 10) / 10;
  const M = {
    weight: { name: '체중', unit: 'kg' },
    fatMass: { name: '체지방량', unit: 'kg', calc: true },
    fatPct: { name: '체지방률', unit: '%' },
    smm: { name: '골격근량', unit: 'kg' },
    tbw: { name: '체수분', unit: 'L' },
    ecw: { name: '세포외수분비', unit: '' },
    visceral: { name: '내장지방 레벨', unit: '' },
    waist: { name: '허리둘레', unit: 'cm' },
    whr: { name: '복부지방률', unit: '' },
    bmi: { name: 'BMI', unit: '', calc: true },
    bmr: { name: '기초대사량', unit: 'kcal' },
  };
  const SUMMARY = ['weight', 'fatMass', 'fatPct', 'smm', 'visceral', 'waist', 'bmi'];
  const TABLE = ['weight', 'fatMass', 'fatPct', 'smm', 'tbw', 'ecw', 'visceral', 'waist', 'whr', 'bmi', 'bmr'];
  const CHARTS = { mix: '지방·근육', weight: '체중', fatPct: '체지방률', visceral: '내장지방', waist: '허리', bmi: 'BMI' };

  function val(b, k) {
    if (!b) return null;
    if (k === 'fatMass') return b.weight != null && b.fatPct != null ? r1(b.weight * b.fatPct / 100) : null;
    if (k === 'bmi') return b.weight != null && S.profile.height ? r1(b.weight / Math.pow(S.profile.height / 100, 2)) : null;
    return b[k] != null ? b[k] : null;
  }
  const has = k => S.body.some(b => val(b, k) != null);
  function fv(k, v) {
    if (v == null) return '—';
    if (k === 'ecw') return v.toFixed(3);
    if (k === 'whr') return v.toFixed(2);
    if (k === 'bmr') return Math.round(v).toString();
    return fmt(v);
  }
  function fd(k, d) {
    const ndp = k === 'ecw' ? 3 : k === 'whr' ? 2 : k === 'bmr' ? 0 : 1;
    const a = Math.abs(d).toFixed(ndp);
    if (+a === 0) return '0';
    return (d > 0 ? '+' : '−') + (ndp === 1 ? fmt(+a) : a);
  }
  // 표준 범위 [아래, 위] — 판정 기준은 Logic.bodyAssess와 같음
  function range(k) {
    const male = S.profile.sex !== 'female';
    if (k === 'fatPct') return male ? [10, 20] : [18, 28];
    if (k === 'bmi') return [18.5, 22.9];
    if (k === 'visceral') return [0, 9];
    if (k === 'waist') return [0, (male ? 90 : 85) - 0.1];
    if (k === 'whr') return [0, (male ? 0.90 : 0.85) - 0.001];
    if (k === 'ecw') return [0.36, 0.39];
    if (k === 'weight' && S.profile.target) return [S.profile.target, S.profile.target];
    return null;
  }
  const dist = (x, [lo, hi]) => x > hi ? x - hi : x < lo ? lo - x : 0;
  // 변화 방향: 'good' 표준·목표 쪽 / 'caution' 멀어짐 / 'none'
  function judge(k, a, b) {
    const x = val(a, k), y = val(b, k);
    if (x == null || y == null) return 'none';
    const d = y - x;
    if (k === 'smm') return d > 0.1 ? 'good' : d < -0.3 ? 'caution' : 'none';
    if (k === 'fatMass') {
      const rg = range('fatPct'), p = a.fatPct;
      if (Math.abs(d) < 0.05 || p == null) return 'none';
      if (p > rg[1]) return d < 0 ? 'good' : 'caution';
      if (p < rg[0]) return d > 0 ? 'good' : 'caution';
      return 'none';
    }
    const rg = range(k); if (!rg) return 'none';
    const d0 = dist(x, rg), d1 = dist(y, rg);
    const eps = k === 'ecw' ? 0.0005 : k === 'whr' ? 0.005 : 0.05;
    return d1 < d0 - eps ? 'good' : d1 > d0 + eps ? 'caution' : 'none';
  }
  const days = (a, b) => Math.round((new Date(b.date) - new Date(a.date)) / 86400000);
  const multiYear = () => S.body.length && S.body[0].date.slice(0, 4) !== S.body[S.body.length - 1].date.slice(0, 4);
  const sd = s => multiYear() ? `${s.slice(2, 4)}.${+s.slice(5, 7)}.${+s.slice(8)}` : `${+s.slice(5, 7)}/${+s.slice(8)}`;
  const opt = (sel, b) => `<option value="${b.date}" ${sel === b.date ? 'selected' : ''}>${b.date.replace(/-/g, '.')}</option>`;

  function chg(k, a, b) {
    const x = val(a, k), y = val(b, k);
    if (x == null || y == null) return '';
    return `<span class="lv-${judge(k, a, b)}">${fd(k, y - x)}${M[k].unit && k !== 'fatPct' ? M[k].unit : k === 'fatPct' ? '%p' : ''}</span>`;
  }
  function headline(a, b) {
    const n = days(a, b), w0 = val(a, 'weight'), w1 = val(b, 'weight');
    const parts = [];
    if (w0 != null && w1 != null) parts.push(`체중 <b>${fd('weight', w1 - w0)}kg</b>`);
    const sub = ['fatMass', 'smm'].filter(k => val(a, k) != null && val(b, k) != null).map(k => `${M[k].name} ${fd(k, val(b, k) - val(a, k))}kg`);
    let s = `${n}일 동안 ${parts.join('')}${sub.length ? ` (${sub.join(' · ')})` : ''}`;
    if (!parts.length && !sub.length) s = `${n}일 사이 기록이에요`;
    if (w0 != null && w1 != null && n >= 7) {
      const wk = (w1 - w0) / n * 7;
      s += `<br><span class="small muted">주당 ${fd('weight', wk)}kg · 체중의 ${fd('weight', wk / w0 * 100)}%</span>`;
    }
    return s;
  }

  // ---------- 추이 ----------
  function trendHtml() {
    const F = S.form, L = S.body;
    const base = F.btBase === 'prev' ? 'prev' : 'first';
    const b = L[L.length - 1], a = base === 'prev' ? L[L.length - 2] : L[0];
    const rows = SUMMARY.filter(k => val(a, k) != null || val(b, k) != null);
    const charts = Object.keys(CHARTS).filter(k => k === 'mix' ? has('fatMass') || has('smm') : has(k));
    if (!F.bodyMetric || !charts.includes(F.bodyMetric)) F.bodyMetric = charts[0];
    const cols = TABLE.filter(has);
    return `<div class="choice" style="margin-top:var(--sp-3)">
        <button type="button" data-act="btBase" data-val="first" class="${base === 'first' ? 'on' : ''}">처음 대비</button>
        <button type="button" data-act="btBase" data-val="prev" class="${base === 'prev' ? 'on' : ''}">지난번 대비</button></div>
      <p class="small" style="margin:var(--sp-3) 0 var(--sp-1)"><span class="muted">${sd(a.date)} → ${sd(b.date)} · </span>${headline(a, b)}</p>
      <div class="ana-tbl bt-sum"><table><thead><tr><th>항목</th><th>${sd(a.date)}</th><th>${sd(b.date)}</th><th>변화</th></tr></thead><tbody>
        ${rows.map(k => `<tr><td>${M[k].name}${M[k].calc ? ' <span class="xs muted">계산</span>' : ''}</td><td class="muted">${fv(k, val(a, k))}</td><td><b>${fv(k, val(b, k))}</b></td><td>${chg(k, a, b)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="xs muted" style="margin:var(--sp-1) 0 0"><span class="lv-good">초록</span>은 표준 범위·목표 쪽으로, <span class="lv-caution">주황</span>은 멀어지는 쪽으로 변한 항목이에요.</p>
      ${charts.length ? `<div class="choice wrap3" style="margin-top:var(--sp-4)">${charts.map(k => `<button type="button" class="${F.bodyMetric === k ? 'on' : ''}" data-act="bodyMetric" data-val="${k}">${CHARTS[k]}</button>`).join('')}</div>
        <div class="chart-box" style="margin-top:var(--sp-3)"><canvas id="chart-body"></canvas></div>` : ''}
      <div class="card-title" style="margin-top:var(--sp-4)">전체 기록 ${L.length > 4 ? '<span class="side xs">옆으로 밀어 보기</span>' : ''}</div>
      <div class="ana-tbl bt-all" id="bt-all"><table><thead><tr><th>항목</th>${L.map(x => `<th>${sd(x.date)}</th>`).join('')}</tr></thead><tbody>
        ${cols.map(k => `<tr><td>${M[k].name}${M[k].unit ? ` <span class="xs muted">${M[k].unit}</span>` : ''}</td>${L.map((x, i) => `<td${i === L.length - 1 ? ' class="bold"' : ''}>${fv(k, val(x, k))}</td>`).join('')}</tr>`).join('')}
      </tbody></table></div>`;
  }

  // ---------- 비교 ----------
  function cmpHtml() {
    const F = S.form, L = S.body;
    let a = L.find(x => x.date === F.btA) || L[L.length - 2];
    let b = L.find(x => x.date === F.btB) || L[L.length - 1];
    if (a.date > b.date) [a, b] = [b, a];
    const rows = TABLE.filter(k => val(a, k) != null || val(b, k) != null);
    return `<div class="grid2" style="margin-top:var(--sp-3)">
        <div class="field" style="margin:0"><label for="bt-a">이전</label><select id="bt-a" data-bt="btA">${L.map(x => opt(a.date, x)).join('')}</select></div>
        <div class="field" style="margin:0"><label for="bt-b">이후</label><select id="bt-b" data-bt="btB">${L.map(x => opt(b.date, x)).join('')}</select></div></div>
      ${a === b ? '<p class="small muted" style="margin-top:var(--sp-3)">서로 다른 두 날짜를 골라 주세요.</p>' : `
      <p class="small" style="margin:var(--sp-3) 0 var(--sp-1)">${headline(a, b)}</p>
      <div class="ana-tbl bt-sum"><table><thead><tr><th>항목</th><th>${sd(a.date)}</th><th>${sd(b.date)}</th><th>변화</th></tr></thead><tbody>
        ${rows.map(k => `<tr><td>${M[k].name}${M[k].calc ? ' <span class="xs muted">계산</span>' : ''}</td><td class="muted">${fv(k, val(a, k))}</td><td><b>${fv(k, val(b, k))}</b></td><td>${chg(k, a, b)}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="xs muted" style="margin:var(--sp-1) 0 0">한쪽 날짜에만 있는 항목은 "—"로 두고 변화를 계산하지 않아요.</p>`}`;
  }

  // ---------- 그래프 ----------
  // 점 위에 값 표시 (점이 많으면 처음·마지막만)
  const valueLabels = {
    id: 'btVals',
    afterDatasetsDraw(c) {
      const ctx = c.ctx; ctx.save();
      ctx.font = '600 11px ' + getComputedStyle(document.body).fontFamily;
      ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
      c.data.datasets.forEach((ds, di) => {
        if (!ds._vals) return;
        const meta = c.getDatasetMeta(di); if (meta.hidden) return;
        const n = ds.data.length, idx = ds.data.map((v, i) => i).filter(i => ds.data[i] != null);
        const show = n <= 8 ? idx : [idx[0], idx[idx.length - 1]];
        ctx.fillStyle = ds.borderColor;
        show.forEach(i => { const p = meta.data[i]; if (p) ctx.fillText(ds._fmt(ds.data[i]), p.x, p.y - 6); });
      });
      ctx.restore();
    },
  };
  function draw() {
    const all = document.getElementById('bt-all'); if (all) all.scrollLeft = all.scrollWidth;
    const cv = document.getElementById('chart-body');
    if (!cv) return;
    if (S.charts.body) { S.charts.body.destroy(); delete S.charts.body; }
    if (!window.Chart) { cv.parentElement.innerHTML = '<div class="empty small">그래프 도구를 불러오지 못했어요.</div>'; return; }
    const k = S.form.bodyMetric, L = S.body;
    const text = cssVar('--text-muted'), line = cssVar('--line'), ink = cssVar('--text'), link = cssVar('--link');
    const mk = (key, label, color) => ({ label, data: L.map(b => val(b, key)), borderColor: color, backgroundColor: color, tension: 0.25, pointRadius: 4, borderWidth: 2.5, spanGaps: true, _vals: true, _fmt: v => fv(key, v) });
    const ds = [];
    if (k === 'mix') {
      if (has('fatMass')) ds.push(mk('fatMass', '체지방량 kg', ink));
      if (has('smm')) ds.push(mk('smm', '골격근량 kg', link));
    } else {
      ds.push(mk(k, CHARTS[k], ink));
      const rg = range(k);
      const refs = !rg ? [] : k === 'weight' ? [rg[0]] : k === 'fatPct' || k === 'bmi' ? [rg[0], k === 'bmi' ? 23 : rg[1]] : [k === 'visceral' ? 10 : Math.round(rg[1] + 0.1)];
      const lab = k === 'weight' ? '목표 체중' : k === 'fatPct' || k === 'bmi' ? '표준 범위' : k === 'visceral' ? '10 미만 권장' : '복부비만 기준';
      refs.forEach(v => ds.push({ label: lab, data: L.map(() => v), borderColor: text, borderDash: [5, 4], borderWidth: 1.2, pointRadius: 0, _ref: true }));
    }
    const vals = ds.flatMap(d => d.data).filter(v => v != null);
    const lo = Math.min(...vals), hi = Math.max(...vals), pad = Math.max((hi - lo) * 0.18, k === 'bmi' ? 0.5 : 1);
    S.charts.body = new Chart(cv, {
      type: 'line',
      data: { labels: L.map(b => sd(b.date)), datasets: ds },
      options: {
        responsive: true, maintainAspectRatio: false, animation: false,
        layout: { padding: { top: 16, right: 6 } },
        plugins: { legend: { display: k === 'mix' || ds.some(d => d._ref), labels: { color: text, boxWidth: 12, filter: it => !ds[it.datasetIndex]._ref || it.datasetIndex === ds.findIndex(d => d._ref) } }, tooltip: { enabled: true } },
        scales: { x: { offset: true, ticks: { color: text, maxTicksLimit: 6 }, grid: { color: line } }, y: { suggestedMin: lo - pad, suggestedMax: hi + pad, ticks: { color: text, maxTicksLimit: 6 }, grid: { color: line } } },
      },
      plugins: [valueLabels],
    });
  }

  return { trendHtml, cmpHtml, draw, val, M };
})();

Object.assign(ACT, {
  bodyView: el => { S.form.bodyView = el.dataset.val; rerender(); },
  btBase: el => { S.form.btBase = el.dataset.val; rerender(); },
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset && el.dataset.bt) { S.form[el.dataset.bt] = el.value; rerender(); }
});
