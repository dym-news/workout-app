/* 탭 구성 (단계 10): 홈 · 운동 · 식사 · 체중 · 일정 · 설정
   - 운동: 오늘 / 루틴 / 기록 / 성장
   - 체중: 체중 / 인바디
   - 일정: 달력 · 이번 주 · 내 운동 플랜
   예전 '기록' 탭에 몰려 있던 것을 운동·체중·일정으로 나눠 한 화면 길이를 줄임. 저장 칸은 그대로. */
function subTabs(act, cur, items) {
  return `<div class="choice subtabs">${items.map(([k, t]) => `<button type="button" data-act="${act}" data-val="${k}" class="${cur === k ? 'on' : ''}">${t}</button>`).join('')}</div>`;
}

RENDER.routine = () => {
  const p = S.profile;
  const v = ['today', 'routine', 'log', 'growth'].includes(S.form.exView) ? S.form.exView : 'today';
  const seg = subTabs('exView', v, [['today', '오늘'], ['routine', '루틴'], ['log', '기록'], ['growth', '성장']]);
  if (v === 'routine') {
    routineRender();
    const h = document.querySelector('#scr-routine h1');
    if (h) { h.textContent = '운동'; h.insertAdjacentHTML('afterend', seg); }
    return;
  }
  let body = '';
  if (v === 'today') body = todayWorkoutHtml();
  else if (v === 'log') { const { list, rowHtml } = sessionData(); body = workoutLogHtml(list, rowHtml); }
  else body = growthCard();
  $('#scr-routine').innerHTML = `<div class="eyebrow">주 ${p.freq}회 · ${LEVELS[p.level]}</div><h1>운동</h1>${seg}${body}`;
  if (v === 'growth') drawGrowth();
};

RENDER.body = () => {
  const v = S.form.bodyTab === 'inbody' ? 'inbody' : 'weight';
  const seg = subTabs('bodyTab', v, [['weight', '체중'], ['inbody', '인바디']]);
  const last = S.weights.length ? S.weights[S.weights.length - 1] : null;
  $('#scr-body').innerHTML = `<div class="eyebrow">${last ? `마지막 기록 ${korDate(last.date)}` : '몸 기록'}</div><h1>체중</h1>${seg}
    ${v === 'weight' ? `${bodySummaryLine() ? `<div class="card tight">${bodySummaryLine()}<button class="btn small" data-act="bodyTab" data-val="inbody">인바디 자세히</button></div>` : ''}${weightCardHtml()}` : bodyCard()}`;
  if (v === 'weight') drawWeightChart('chart-weight', false); else drawBodyChart();
};

RENDER.schedule = () => {
  const p = S.profile;
  const { list, rowHtml } = sessionData();
  const done = sessionsThisWeek();
  $('#scr-schedule').innerHTML = `<div class="eyebrow">운동한 날 · 체중 잰 날</div><h1>일정</h1>
    <div class="card">
      <div class="card-title">이번 주 <span class="side">${done} / ${p.freq}회</span></div>
      ${weekStrip()}
    </div>
    ${calendarCard(list, rowHtml)}
    ${planCard()}`;
};

Object.assign(ACT, {
  exView: el => { S.form.exView = el.dataset.val; rerender(); window.scrollTo(0, 0); },
  bodyTab: el => { S.form.bodyTab = el.dataset.val; rerender(); window.scrollTo(0, 0); },
});
