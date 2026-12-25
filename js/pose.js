/* =========================================================
   자세 보기 탭: 3D 자세(움직이는 영상) · 2D 그림 · 글 설명 · 유튜브
   - 영상: img/pose/<운동id>-dark.mp4(다크 모드), -light.mp4(밝은 화면). 소리 없음, 초록색 = 자극이 와야 하는 근육
     사람 모델 MakeHuman/MPFB(CC0)로 직접 만든 영상
   - 영상이 없는 운동은 3D 탭 없이 나머지 탭만 보임. 영상을 새로 만들면 파일을 넣고 아래 목록에 id 추가
   - 무게 +/−를 누를 때마다 화면을 다시 그려도 영상이 처음으로 돌아가지 않게 영상 칸은 재사용
   ========================================================= */
const POSE3D = [
  'bench', 'incline_db', 'chest_press', 'pec_deck', 'db_shoulder', 'side_lateral', 'rear_delt', 'face_pull',
  'lat_pulldown', 'seated_row', 'one_arm_row', 'assist_pullup', 'barbell_curl', 'hammer_curl', 'pushdown', 'overhead_ext',
  'squat', 'leg_press', 'leg_ext', 'lunge', 'rdl', 'leg_curl', 'hip_thrust', 'bulgarian',
  'standing_calf', 'seated_calf', 'plank', 'lying_leg_raise', 'reverse_crunch', 'cable_crossover', 'db_fly', 'machine_shoulder',
  'tbar_row', 'preacher_curl', 'assist_dip', 'smith_squat', 'cable_crunch', 'dead_bug', 'seated_leg_curl', 'incline_leg_press',
  'incline_chest_press', 'machine_row', 'vbar_pulldown', 'cable_curl', 'leg_press_calf', 'cable_lateral', 'db_bench', 'incline_bench',
  'db_rdl',
  'pushup', 'barbell_row', 'hanging_leg', 'hack_squat', 'leg_squat', 'hip_abduction', 'hip_adduction', 'back_ext',
  'bw_squat', 'glute_bridge', 'situp', 'crunch', 'side_plank', 'bird_dog', 'mountain_climber',
];
const POSE = (() => {
  const NAMES = { '3d': '3D 자세', '2d': '2D 그림', text: '글 설명', yt: '유튜브' };
  const TEXTS = { how: '하는 법', watch: '주의할 점', feel: '아픈 곳', mus: '근육' };
  const st = { tab: null, text: 'how', fold: false, slide: {}, stopped: {} };   // 고른 탭은 다른 운동에서도 유지
  try { st.tab = localStorage.getItem('pose-tab'); } catch (e) { /* 없음 */ }
  const has3d = id => POSE3D.includes(id);
  const theme = () => (document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');
  const src = (id, th) => `img/pose/${id}-${th}.mp4`;

  // ---------- 화면 조각 ----------
  function body3d(id) {
    return `<div class="pose-stage" data-pose3d="${id}" data-act="posePlay" role="button" aria-label="${EX[id].name} 움직이는 자세. 누르면 멈추거나 다시 움직여요"></div>
      <div class="pose-cap"><i class="pose-dot"></i>자극이 와야 하는 곳 · 화면을 누르면 멈춰요</div>`;
  }
  function body2d(id) {
    const S2 = FIG.slides(id);
    const groups = S2.map(s => s.group).filter((g, i, a) => a.indexOf(g) === i);
    return `<div class="pose-chips">${groups.map(g => `<button type="button" data-act="poseJump" data-i="${S2.findIndex(s => s.group === g)}" data-g="${g}">${g}</button>`).join('')}</div>
      <div class="pose-track guide" data-id="${id}">${S2.map(s => `<figure>${s.html}</figure>`).join('')}</div>
      <div class="pose-cap" data-caps="${S2.map(s => s.cap).join('|')}"></div>
      ${FIG.hasGuide(id) ? `<details class="src" style="margin-top:0"><summary>그림 색 뜻</summary>${FIG.legend()}</details>` : ''}`;
  }
  function bodyText(id) {
    const ex = EX[id], G = FIG.text(id), parts = Object.keys(TEXTS).filter(k => k !== 'feel' || G), part = parts.includes(st.text) ? st.text : 'how';
    const html = part === 'how' ? `<ol class="small g-how">${(G ? G.how : ex.tips).map(t => `<li>${t}</li>`).join('')}</ol>`
      : part === 'watch' ? `<ul class="small g-watch">${(G ? G.watch : ex.cautions).map(t => `<li>${t}</li>`).join('')}</ul>`
      : part === 'feel' && G ? G.feel : MUSCLE.card(id);
    return `<div class="pose-chips">${parts.map(k => `<button type="button" data-act="poseText" data-val="${k}" class="${k === part ? 'on' : ''}">${TEXTS[k]}</button>`).join('')}</div>
      <div class="guide pose-text">${html}</div>`;
  }
  function bodyYt(id) {
    const ex = EX[id];
    return `<div class="pose-yt"><p class="small" style="margin:0 0 var(--sp-3)">유튜브에서 <b>${ex.yt || ex.name + ' 자세'}</b> 검색 결과를 열어요.<br><span class="muted">운동 기록은 그대로 남아 있어요.</span></p>
      <a href="${youtubeLink(ex)}" target="_blank" rel="noopener" class="btn">유튜브 열기</a></div>`;
  }
  const BODY = { '3d': body3d, '2d': body2d, text: bodyText, yt: bodyYt };
  const tabsOf = id => ['3d', '2d', 'text', 'yt'].filter(t => t !== '3d' || has3d(id));
  function inner(id) {
    const tabs = tabsOf(id), cur = tabs.includes(st.tab) ? st.tab : tabs[0];
    return `<div class="choice pose-tabs">${tabs.map(t => `<button type="button" data-act="poseTab" data-val="${t}" class="${!st.fold && t === cur ? 'on' : ''}">${NAMES[t]}</button>`).join('')}
        <button type="button" class="pose-fold${st.fold ? ' folded' : ''}" data-act="poseFold" aria-label="${st.fold ? '자세 펼치기' : '자세 접기'}"></button></div>
      ${st.fold ? '' : `<div class="pose-body">${BODY[cur](id)}</div>`}`;
  }
  const view = id => `<div class="pose" data-pose="${id}">${inner(id)}</div>`;

  // ---------- 영상 ----------
  const videos = new Map();   // '운동id|화면모드' → 영상 칸
  const seen = new IntersectionObserver(list => list.forEach(en => {
    if (!en.target.isConnected) { seen.unobserve(en.target); return; }
    if (en.isIntersecting) attach(en.target); else { const v = en.target.querySelector('video'); if (v) v.pause(); }
  }));
  function attach(box) {
    const id = box.dataset.pose3d, th = theme(), key = id + '|' + th;
    let v = videos.get(key);
    if (!v) {
      if (videos.size > 5) { const k = videos.keys().next().value; videos.delete(k); }   // 오래된 것부터 비움
      v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.disablePictureInPicture = true;
      v.addEventListener('error', () => {
        videos.delete(key);
        const b = v.parentNode; if (b) b.innerHTML = '<p class="small muted center">영상을 불러오지 못했어요.<br>인터넷에 연결되면 다시 보여요. 그동안 2D 그림을 봐 주세요.</p>';
      });
      v.src = src(id, th);
      videos.set(key, v);
    }
    if (v.parentNode !== box) box.replaceChildren(v);
    if (!st.stopped[id]) v.play().catch(() => { /* 절전 모드 등: 누르면 재생 */ });
  }

  // ---------- 2D 그림 넘기기 ----------
  function markSlide(track) {
    const i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth)), box = track.parentNode;
    const cap = box.querySelector('[data-caps]'), caps = cap.dataset.caps.split('|');
    const n = Math.min(caps.length - 1, Math.max(0, i));
    cap.textContent = `${n + 1}/${caps.length} · ${caps[n]}`;
    const chips = [...box.querySelectorAll('.pose-chips button')];
    const on = chips.filter(b => +b.dataset.i <= n).pop();
    chips.forEach(b => b.classList.toggle('on', b === on));
    st.slide[track.dataset.id] = n;
  }

  // 화면을 그린 뒤 부름: 영상·넘기던 그림 위치를 되살림
  function mount(root = document) {
    root.querySelectorAll('[data-pose3d]').forEach(box => {
      if (videos.has(box.dataset.pose3d + '|' + theme()) && box.clientWidth) attach(box);
      seen.observe(box);
    });
    root.querySelectorAll('.pose-track').forEach(t => {
      t.addEventListener('scroll', () => markSlide(t), { passive: true });
      if (t.clientWidth) t.scrollLeft = (st.slide[t.dataset.id] || 0) * t.clientWidth;
      markSlide(t);
    });
  }
  function redraw(el) { const box = el.closest('.pose'); box.innerHTML = inner(box.dataset.pose); mount(box); }

  // 헬스장에서 인터넷이 안 돼도 보이게, 지금 화면 모드의 영상을 한 번만 미리 받아 둠 (약 5MB)
  async function prefetch() {
    if (!('serviceWorker' in navigator) || !('caches' in window) || (navigator.connection && navigator.connection.saveData)) return;
    await navigator.serviceWorker.ready;
    const th = theme();
    for (const id of POSE3D) {
      if (!(await caches.match(src(id, th)))) await fetch(src(id, th)).catch(() => null);
    }
  }
  window.addEventListener('load', () => setTimeout(() => prefetch().catch(() => null), 5000));

  const act = {
    poseTab: el => {
      st.tab = el.dataset.val; st.fold = false;
      try { localStorage.setItem('pose-tab', st.tab); } catch (e) { /* 무시 */ }
      redraw(el);
    },
    poseText: el => { st.text = el.dataset.val; redraw(el); },
    poseFold: el => { st.fold = !st.fold; redraw(el); },
    poseJump: el => { const t = el.closest('.pose').querySelector('.pose-track'); t.scrollTo({ left: +el.dataset.i * t.clientWidth, behavior: 'smooth' }); },
    posePlay: el => {
      const v = el.querySelector('video'), id = el.dataset.pose3d; if (!v) return;
      st.stopped[id] = !v.paused;
      if (v.paused) v.play().catch(() => null); else v.pause();
    },
  };
  return { view, mount, act };
})();
