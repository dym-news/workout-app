/* =========================================================
   정면 그림 — 옆모습만 있던 운동에 정면(누운 운동은 위에서 내려다본 정면) 자세를 더함
   - from: 'side' 옆모습 관절 위치를 그대로 앞에서 본 모습으로 바꿈(figures.js project) / 'top' 누운 자세를 위에서
     → 엉덩이·손·발 높이가 옆모습 그림과 저절로 맞음. 옆모습 자세를 고치면 정면도 같이 바뀜
   - ab: 팔 [위팔, 아래팔]을 옆으로 벌린 각도(+ 바깥, − 안쪽) / st: 다리 [허벅지, 정강이] / ab2·st2: 화면 왼쪽만 다를 때
   - eq: 기구, props: 표시, 나머지는 guide.js 와 같음 (적은 값이 바꾼 값보다 우선)
   - ['top', 기구] 는 몸보다 앞에, ['mid', 기구] 는 몸통 앞·팔 뒤에 그림
   ========================================================= */
(() => {
  const FRONT = '정면에서 본 모습', TOP = '위에서 본 모습 (누운 채)', TOP_BACK = '위에서 본 모습 (엎드린 채)';
  const seat = (y, w = 24) => ['rect', [50 - w / 2, y], [w, 5]];
  const legsOf = (y, x = 9) => [['line', [50 - x, y + 5], [50 - x, 92.5]], ['line', [50 + x, y + 5], [50 + x, 92.5]]];
  const back = (y0, y1, w = 20) => ['rect', [50 - w / 2, y0], [w, y1 - y0]];
  const handles = [['handle', 'w'], ['handle', 'w2']];
  const dbs = [['dbe', 'w'], ['dbe', 'w2']];
  const plate = (y0, y1, x = 15) => ['top', ['poly', [[50 - x, y0], [50 + x, y0], [50 + x, y1], [50 - x, y1], [50 - x, y0]]]];
  const F = (id, all, rel, con, title) => {
    if (!GUIDE[id]) return;
    GUIDE[id].front = { title: title || FRONT, from: title && title !== FRONT ? 'top' : 'side', all, rel, con };
  };
  const T = (id, all, rel, con) => F(id, all, rel, con, TOP);
  const N = (p, t, d, c) => ['note', p, t, d, c];
  const kneeLine = [['guide', 'k', 'f'], ['guide', 'k2', 'f2']];

  // ================= 가슴 =================
  F('chest_press', { eq: [back(38, 74), seat(72), ...legsOf(72), ...handles], st: [8, 0], armsFront: true },
    { ab: [48, 0], props: [N('e', '팔꿈치 45° 정도만', [4, 8], 'good'), N('s2', '어깨 으쓱 ✕', [-9, -7], 'bad')] },
    { ab: [16, -8], props: [N('w', '양손 같은 속도로', [8, -8], 'good')] });
  F('incline_chest_press', { eq: [back(38, 74), seat(72), ...legsOf(72), ...handles], st: [8, 0], armsFront: true },
    { ab: [46, 0], props: [N('e', '팔꿈치 45° 정도만', [4, 8], 'good')] },
    { ab: [16, -8], props: [N('w', '양손 같은 높이로', [7, -5], 'good'), N('s2', '어깨 으쓱 ✕', [-9, -5], 'bad')] });
  F('pushup', { st: [3, 3] },
    { ab: [7, 0], props: [['guide', 's1', ['w', 0, 2]], N('w', '손은 어깨보다 조금 넓게', [3, 7], 'good')] },
    { handAt: [60.5, 91], handAt2: [39.5, 91], elb: [1, -0.2], elb2: [-1, -0.2], hl: [0.75, 0.9], props: [N('e', '팔꿈치 45°', [4, -7], 'good'), N('e2', '활짝 벌림 ✕', [-4, -7], 'bad')] });

  // ================= 어깨 =================
  F('rear_delt', { eq: [seat(69), ...legsOf(69), ...handles], front: true, hip: [50, 70], t: 180, tl: 1, hd: 9, l: [12, 2], ll: [0.25, 1], l2: [-12, -2], ll2: [0.25, 1] },
    { armsFront: true, a: [-105, -100], al: [0.12, 0.12], a2: [105, 100], al2: [0.12, 0.12], props: [['top', ['rect', [43, 52], [14, 15], 'fig-padfill front']], N('w', '손잡이 = 어깨 높이', [8, -6]), N([50, 62], '가슴은 패드에', [12, 2], 'good')] },
    { a: [92, 96], al: [1, 1], a2: [-92, -96], al2: [1, 1], props: [['top', ['rect', [43, 52], [14, 15], 'fig-padfill front']], ['guide', ['w2', -2, 0], ['w', 2, 0]], N('w', '어깨 높이로 크게', [-2, -9], 'good'), N('s2', '어깨 으쓱 ✕', [-6, -8], 'bad')] });
  F('face_pull', { eq: handles, st: [5, 0] },
    { armsFront: true, ab: [-3, -8], props: [N('w', '로프 양 끝을 잡음', [7, -7])] },
    { armsFront: true, ab: [undefined, 8], props: [['guide', ['e2', -4, 0], ['e', 4, 0]], N('e', '팔꿈치 어깨 높이', [2, 8], 'good'), N('w', '손은 귀 옆', [5, -6], 'good')] });
  F('machine_shoulder', { eq: [back(40, 74), seat(72), ...legsOf(72), ...handles], hip: [50, 70], st: [8, 0] },
    { a: [80, 180], al: [1, 1], a2: [-80, -180], al2: [1, 1], props: [['guide', ['e', 0, 3], ['w', 0, -5]], N('e', '아래팔 수직', [4, 8], 'good')] },
    { a: [166, 174], al: [1, 1], a2: [-166, -174], al2: [1, 1], props: [N('s2', '어깨 으쓱 ✕', [-9, -4], 'bad'), N('w', '양손 같은 높이로', [5, 2], 'good')] });

  // ================= 등 =================
  F('seated_row', { eq: [seat(80), ...legsOf(80), ...handles], l: [150, 14], ll: [0.32, 0.36], l2: [-150, -14], ll2: [0.32, 0.36], legsFront: true, armsFront: true, noGround: false, toe: [0.2, -1], toe2: [-0.2, -1] },
    { ab: [-8, -10], props: [plate(73, 86, 13), N('w', '손바닥 마주 보게', [8, -7]), N('s2', '어깨 으쓱 ✕', [-9, -7], 'bad')] },
    { ab: [12, -14], props: [plate(73, 86, 13), N('w', '배꼽 쪽으로', [9, 1], 'good'), N('e2', '팔꿈치는 몸 가까이', [-5, 7], 'good')] });
  F('barbell_row', { eq: [['barbell']], st: [6, 2], armsFront: true },
    { ab: [8, 4], props: [N('w', '어깨너비보다 조금 넓게', [8, 15]), N('s2', '양어깨 수평', [-8, -7], 'good')] },
    { ab: [26, 0], props: [N('e', '팔꿈치는 몸 가까이', [6, -7], 'good'), N('w2', '봉은 수평으로', [-9, 15], 'good')] });
  F('tbar_row', { eq: [['line', ['m', 0, 2], ['m', 0, 12]], ['gripbar', 3]], st: [12, 4], armsFront: true },
    { ab: [-4, -4], props: [['top', ['plate', ['m', 0, 5], 6]], N('w', '봉은 다리 사이', [8, 2]), N('s2', '양어깨 수평', [-8, -7], 'good')] },
    { ab: [24, -22], props: [['top', ['plate', ['m', 0, 5], 6]], N('e', '팔꿈치는 몸 가까이', [5, -7], 'good')] });
  F('one_arm_row', { eq: [['rect', [48, 73], [12, 4]], ['line', [51, 77], [51, 92.5]], ['line', [57, 77], [57, 92.5]]], st: [4, 0], st2: [10, 4], ab: [2, 0], armsFront: true },
    { ab2: [4, 0], props: [['dbe', 'w2'], ['guide', ['s2', -3, -3], ['s1', 3, -3]], N('s1', '양어깨 수평', [7, -7], 'good'), N('w2', '팔은 곧게', [-6, 2])] },
    { ab2: [10, 0], props: [['dbe', 'w2'], ['guide', ['s2', -3, -3], ['s1', 3, -3]], N('e2', '팔꿈치는 몸 가까이', [-5, -6], 'good'), N('s1', '몸통 비틀기 ✕', [7, -7], 'bad')] });
  F('machine_row', { eq: [seat(72), ...legsOf(72), ...handles, ['top', ['rect', [43, 51], [14, 17], 'fig-padfill front']]], st: [8, 0], armsFront: true },
    { ab: [8, 0], props: [N([50, 64], '가슴은 패드에', [14, 4], 'good')] },
    { ab: [28, 0], props: [N('e', '팔꿈치를 뒤로', [5, 6], 'good'), N('s2', '어깨 으쓱 ✕', [-9, -7], 'bad')] });
  F('vbar_pulldown', { eq: [seat(72), ...legsOf(72), ['rect', [38, 63.5], [24, 3.5], 'fig-padfill front'], ['cable', ['m', 0, -2], [50, 3]], ...handles], st: [8, 0] },
    { ab: [-7, -8], props: [N('w', '손바닥 마주 보게', [7, 0]), N('s2', '어깨는 귀에서 멀게', [-9, 5], 'good')] },
    { armsFront: true, ab: [22, -28], props: [N('w', '명치 쪽으로', [9, -5], 'good'), N('e2', '팔꿈치 몸 옆으로', [-5, 7], 'good')] });

  // ================= 팔 =================
  const curl = (id, eq, ab, relP, conP) => F(id, { eq, st: [5, 0], armsFront: true }, { ab, props: relP }, { ab, props: conP });
  curl('barbell_curl', [['barbell']], [4, 2],
    [N('w', '어깨너비로 잡기', [8, 15]), N('e', '팔꿈치 옆구리에', [6, -4], 'good')], [N('e', '팔꿈치 벌어짐 ✕', [6, 6], 'bad'), N('w2', '봉은 수평으로', [-8, -14], 'good')]);
  curl('hammer_curl', [], [5, 0],
    [...dbs, N('w', '손바닥이 몸 쪽', [6, 5]), N('e', '팔꿈치 옆구리에', [6, -4], 'good')], [...dbs, N('e', '팔꿈치 벌어짐 ✕', [6, 6], 'bad'), N('w2', '엄지가 위로', [-6, -7], 'good')]);
  curl('cable_curl', [['gripbar', 5]], [4, 2],
    [['cable', ['m', 0, 1], [50, 91]], ['circle', [50, 91], 1.8], N('w', '어깨너비로 잡기', [7, 5]), N('e', '팔꿈치 옆구리에', [6, -4], 'good')],
    [['cable', ['m', 0, 1], [50, 91]], ['circle', [50, 91], 1.8], N('e', '팔꿈치 벌어짐 ✕', [6, 6], 'bad'), N('w2', '양손 같은 높이로', [-6, -7], 'good')]);
  F('pushdown', { eq: [['gripbar', 4]], st: [5, 0], armsFront: true, ab: [5, -6] },
    { props: [N('e', '팔꿈치 옆구리 고정', [6, 6], 'good'), N('w2', '어깨너비로 잡기', [-7, -9])] },
    { props: [N('w', '끝까지 펴고 1초', [7, 4], 'good'), N('e2', '팔꿈치 벌어짐 ✕', [-6, -4], 'bad')] });
  F('overhead_ext', { st: [5, 0] },
    { ab: [4, -36], props: [['guide', 's1', 'e'], ['guide', 's2', 'e2'], N('e', '팔꿈치 귀 옆에', [6, -3], 'good'), N(['h', -3, 3], '덤벨은 머리 뒤로', [-9, -9])] },
    { ab: [-4, -18], props: [['dbt', 'm', 0], N('m', '두 손으로 덤벨 하나', [8, -1])] });
  F('preacher_curl', { eq: [seat(72), ...legsOf(72)], st: [16, 0], armsFront: true, ab: [6, 0] },
    { props: [['barbell'], ['guide', 's1', 'e'], ['mid', ['rect', [38, 55], [24, 8], 'fig-padfill front']], N('e', '어깨너비만큼만 벌림', [9, 14], 'good')] },
    { props: [['barbell'], ['mid', ['rect', [38, 55], [24, 8], 'fig-padfill front']], N('w', '봉은 수평으로', [8, -14], 'good'), N('e2', '위팔은 패드에 붙임', [-6, 7], 'good')] });
  F('assist_dip', { eq: [['line', [38, 55], [38, 93]], ['line', [62, 55], [62, 93]], ...handles], st: [4, 0] },
    { handAt: [62, 54], handAt2: [38, 54], elb: [1, 0], elb2: [-1, 0], props: [['pad', [41, 74], [59, 74]], N('s2', '어깨 내림', [-9, -5], 'good'), N([59, 74], '무릎은 발판에', [7, 4])] },
    { handAt: [62, 54], handAt2: [38, 54], elb: [1, -0.4], elb2: [-1, -0.4], hl: [0.72, 1], props: [['pad', [41, 84], [59, 84]], N('e', '팔꿈치 벌어짐 ✕', [5, -6], 'bad'), N('s2', '어깨 으쓱 ✕', [-9, -7], 'bad')] });

  // ================= 하체 =================
  const press = { st: [8, 2], ab: [16, 0], legsFront: true, toe: [0.15, -1], toe2: [-0.15, -1], noGround: true };
  F('leg_press', Object.assign({ eq: [back(42, 78), seat(76), ...legsOf(76)] }, press),
    { st: [12, -4], props: [plate(56, 78), N('k', '무릎은 발끝 방향', [8, -5], 'good')] },
    { props: [plate(58, 80), N('f', '발 어깨너비', [10, -3], 'good'), N('k2', '안으로 모임 ✕', [-9, 2], 'bad')] });
  F('incline_leg_press', Object.assign({ eq: [back(50, 80), seat(78)] }, press),
    { st: [14, -4], props: [plate(44, 66), N('k', '무릎은 발끝 방향', [9, 0], 'good')] },
    { props: [plate(36, 56), N('f', '발 어깨너비', [10, -4], 'good'), N('k2', '안으로 모임 ✕', [-9, 2], 'bad')] });
  F('leg_press_calf', Object.assign({ eq: [back(42, 78), seat(76), ...legsOf(76)] }, press),
    { props: [plate(48, 69), N('f', '발 앞쪽만 발판에', [10, 0], 'good')] },
    { props: [plate(48, 69), N('f', '엄지발가락 쪽까지 밂', [10, 0], 'good'), N('k2', '무릎 고정', [-9, 2])] });
  F('leg_ext', { eq: [back(40, 74), seat(72), ...legsOf(72)], st: [6, 0], ab: [10, -4], hip: [50, 70] },
    { props: [['top', ['pad', ['f2', -4, -4], ['f', 4, -4]]], N('f', '패드는 발목 앞', [8, -4]), N('k2', '무릎은 어깨너비 안', [-9, 0], 'good')] },
    { legsFront: true, toe: [0.15, -1], toe2: [-0.15, -1], noGround: false, props: [['top', ['pad', ['f2', -4, 1], ['f', 4, 1]]], N('f', '양발 같은 높이로', [9, 4], 'good')] });
  F('seated_leg_curl', { eq: [back(38, 70), seat(68), ...legsOf(68)], st: [6, 0], ab: [10, -4] },
    { legsFront: true, toe: [0.15, -1], toe2: [-0.15, -1], props: [['top', ['rect', [40, 58.5], [20, 4], 'fig-padfill front']], N([60, 60], '허벅지 패드 고정', [6, -4], 'good')] },
    { props: [['top', ['rect', [40, 58.5], [20, 4], 'fig-padfill front']], ['top', ['pad', ['f2', -4, -5], ['f', 4, -5]]], N('f', '양발 나란히', [8, -3], 'good')] });
  F('bulgarian', { eq: [['rect', [38, 74], [30, 5]], ...legsOf(74, 12)], ab: [6, 0], st: [4, 2], st2: [3, 0], toe: [0, 1] },
    { props: [...dbs, N('f2', '앞발', [-7, -2]), N('f', '뒷발등은 벤치에', [8, 6])] },
    { props: [...dbs, ['guide', 'k2', ['f2', 0, 2]], N('k2', '무릎은 발끝 방향', [-7, -5], 'good'), N('p1', '골반은 수평으로', [10, -6], 'good')] });
  F('standing_calf', { eq: [['pad', ['s', -9, -3], ['s', 9, -3]], ['rect', [37, 89.5], [26, 4]]], armsFront: true, st: [4, 0] },
    { a: [40, 150], a2: [-40, -150], al: [0.7, 0.8], al2: [0.7, 0.8], props: [N('f', '발 골반너비, 11자', [9, -4], 'good')] },
    { noGround: true, toe: [0, 9], toe2: [0, 9], a: [40, 150], a2: [-40, -150], al: [0.7, 0.8], al2: [0.7, 0.8], props: [N('f', '엄지발가락 쪽으로 밂', [8, -2], 'good'), N('f2', '발목 꺾임 ✕', [-8, -2], 'bad')] });
  F('seated_calf', { eq: [seat(66), ...legsOf(66), ['rect', [37, 84.5], [26, 9]]], st: [8, 0], armsFront: true, noGround: false, ab: [4, -4] },
    { props: [['top', ['rect', [36, 57], [28, 4], 'fig-padfill front']], N('f', '발 골반너비, 11자', [9, -3], 'good')] },
    { noGround: true, toe: [0, 8], toe2: [0, 8], props: [['top', ['rect', [36, 52.5], [28, 4], 'fig-padfill front']], N('f', '양발 같은 높이로', [9, -3], 'good')] });
  const squatLeg = { rel: { hip: [50, 72], t: 180, tl: 0.82, hd: 9, l: [79.6, -4.3], ll: [0.43, 0.98], l2: [-79.6, 4.3], ll2: [0.43, 0.98] }, con: { hip: [50, 54.4], t: 180, tl: 1, hd: 9, l: [10, 10], l2: [-10, -10], ll: [1, 1], ll2: [1, 1] }, toe: { toe: [0.5, 1], toe2: [-0.5, 1] } };
  const kneeNotes = [['guide', 'k', ['f', 0.8, 2.5]], ['guide', 'k2', ['f2', -0.8, 2.5]], N(['k', 1, 2], '무릎은 발끝 방향', [7, 4], 'good'), ['bad', ['k2', 0, 3], ['k2', 6, 3]], N(['k2', 6, 3], '안으로 모임', [-14, 10], 'bad')];
  F('bw_squat', Object.assign({ armsFront: true, a: [4, 0], a2: [-4, 0], al: [0.12, 0.12], al2: [0.12, 0.12] }, squatLeg.toe),
    Object.assign({ props: kneeNotes }, squatLeg.rel),
    Object.assign({ props: [N(['f', 1, 1], '발 어깨너비, 발끝 15~30° 밖', [4, -12])] }, squatLeg.con));
  const hackEq = [['rect', [36, 90], [28, 3.5]]];
  const hackArm = { a: [30, 155], a2: [-30, -155], al: [0.55, 0.8], al2: [0.55, 0.8], armsFront: true };
  const rollers = [['top', ['pad', ['s', 4.6, -2.6], ['s', 7.4, -2.6]]], ['top', ['pad', ['s', -7.4, -2.6], ['s', -4.6, -2.6]]]];
  F('hack_squat', Object.assign({ eq: hackEq }, hackArm, squatLeg.toe),
    Object.assign({}, squatLeg.rel, { eq: [back(48, 76), ...hackEq], props: [...rollers, ...kneeNotes] }),
    Object.assign({}, squatLeg.con, { eq: [back(30, 58), ...hackEq], props: [...rollers, N(['f', 1, 0], '발 어깨너비', [8, -8], 'good'), N('k2', '무릎 잠금 ✕', [-8, 0], 'bad')] }));
  F('rdl', { eq: [['barbell']], st: [5, 0], armsFront: true },
    { ab: [7, 2], props: [N('w', '다리 바로 바깥을 잡음', [8, 15], 'good')] },
    { ab: [7, 2], props: [N('w', '봉은 수평, 다리 가까이', [8, 15], 'good'), N('s2', '양어깨 수평', [-8, -7], 'good')] });
  F('db_rdl', { eq: dbs, st: [5, 0], armsFront: true },
    { ab: [5, 0], props: [N('w', '덤벨은 허벅지 앞', [7, 3])] },
    { ab: [3, 0], props: [N('w', '양손 같은 높이로', [7, 3], 'good'), N('s2', '양어깨 수평', [-8, -7], 'good')] });
  F('leg_curl', { eq: [['rect', [14, 49], [58, 22]]], st: [4, 0], back: true, noGround: true },
    { ab: [34, 0], props: [['top', ['pad', ['f', -2, 4], ['f2', -2, -4]]], N('f2', '패드는 발목 바로 위', [2, -11]), N('p', '엉덩이 패드에 붙임', [2, 14], 'good')] },
    { ab: [34, 0], legsFront: true, props: [['top', ['pad', ['f', -2, 4], ['f2', -2, -4]]], N('f2', '두 발 나란히 당김', [-2, -12], 'good'), N('p', '엉덩이 들림 ✕', [2, 14], 'bad')] }, TOP_BACK);
  T('hip_thrust', { eq: [['rect', [14, 40], [18, 40]]], st: [8, 0], ab: [24, 0] },
    { props: [['top', ['bar', ['p', 0, -22], ['p', 0, 22]]], N(['p', 0, 12], '봉은 골반 위', [8, 6]), N('s', '등 윗부분은 벤치에', [0, 24])] },
    { props: [['top', ['bar', ['p', 0, -22], ['p', 0, 22]]], ['guide', 'p1', 'k'], ['guide', 'p2', 'k2'], N('k', '무릎 벌어짐·모임 ✕', [4, -10], 'bad'), N('f2', '발 어깨너비', [3, 9], 'good')] });
  T('glute_bridge', { st: [7, 0], ab: [16, 0], eq: [['rect', [14, 44], [74, 32], 'fig-padfill mat']] },
    { props: [N('f', '발 골반너비', [3, -8], 'good'), N('w2', '손바닥 바닥에', [2, 7])] },
    { props: [['guide', 'p1', 'k'], ['guide', 'p2', 'k2'], N('k', '무릎 벌어짐·모임 ✕', [2, -9], 'bad'), N('p2', '골반은 수평으로', [-2, 12], 'good')] });
  F('back_ext', { eq: [['line', [40, 62], [40, 93]], ['line', [60, 62], [60, 93]], ['line', [36, 93], [64, 93]]], st: [4, 0], armsFront: true },
    { back: true, a: [-150, 150], a2: [150, -150], al: [0.4, 0.4], al2: [0.4, 0.4], props: [['pad', [39, 60], [61, 60]], N([60, 60], '패드는 골반 바로 아래', [6, -5]), N('s1', '양어깨 수평', [-8, 6], 'good')] },
    { a: [-20, -130], a2: [20, 130], al: [0.7, 1], al2: [0.7, 1], props: [['top', ['pad', [39, 62], [61, 62]]], N('s2', '양어깨 수평', [-8, -6], 'good'), N('e', '팔은 가슴 앞에', [8, 3])] });

  // ================= 복부·코어 =================
  F('plank', { st: [2, 0], ab: [3, -6] },
    { props: [['guide', 's1', ['e', 0, 2]], N('e', '팔꿈치는 어깨 바로 아래', [5, 3], 'good')] },
    { props: [['guide', 's1', ['e', 0, 2]], ['guide', 's2', ['e2', 0, 2]], N('e', '팔꿈치 어깨너비', [6, 3], 'good'), N('s2', '어깨 으쓱 ✕', [-8, -7], 'bad')] });
  F('side_plank', { t: 105.5, tl: 1, hd: 9, a: [0, 90], al: [1, 0.12], a2: [180, 180], al2: [1, 1], armsFront: true, noGround: false },
    { hip: [51, 82.5], t: 113, l: [-67, -90], ll: [1, 0.35], l2: [-67, -90], ll2: [1, 0.35], toe: [-1, 0], toe2: [-1, 0], props: [['guide', 's', ['e', 0, 2]], N('e', '팔꿈치는 어깨 바로 아래', [4, -5]), N('p', '골반이 앞뒤로 안 돌아가게', [-6, -14], 'good')] },
    { hip: [51, 80], l: [-74.5, -74.5], ll: [1, 1], l2: [-74.5, -74.5], ll2: [1, 1], props: [['guide', 'h', 'f'], N('p', '골반 들어 일직선', [-10, -9], 'good'), N('s2', '가슴은 정면을 향함', [-8, -17], 'good')] });
  T('crunch', { st: [6, 0], eq: [['rect', [12, 44], [76, 32], 'fig-padfill mat']] },
    { a: [130, 35], al: [0.95, 0.9], a2: [50, 145], al2: [0.95, 0.9], props: [N('e2', '팔꿈치는 옆으로 벌림', [6, 6], 'good')] },
    { a: [130, 35], al: [0.8, 0.8], a2: [50, 145], al2: [0.8, 0.8], props: [N('s2', '양어깨 같이 뜸', [2, 16], 'good'), N('e', '팔꿈치 모아 당기기 ✕', [6, -6], 'bad')] });
  // 시작은 누운 자세라 위에서, 끝은 앉은 자세라 앞에서 봄
  F('situp', {},
    { from: 'top', st: [6, 0], eq: [['rect', [12, 44], [76, 32], 'fig-padfill mat']], a: [55, -60], al: [0.7, 0.7], a2: [125, -120], al2: [0.7, 0.7], props: [N('f', '발 골반너비', [4, -8]), N('w2', '팔은 가슴 앞에', [0, 15])] },
    { st: [7, -2], legsFront: true, noGround: true, toe: [0, 1], toe2: [0, 1], a: [30, -50], al: [0.8, 0.8], a2: [-30, 50], al2: [0.8, 0.8], props: [N('s1', '가슴을 무릎 쪽으로', [10, -5], 'good'), N('s2', '몸 비틀림 ✕', [-9, -7], 'bad')] });
  GUIDE.situp.front.caps = ['시작 · 무릎 세우고 누움 (위에서)', '끝 · 상체를 무릎 쪽으로 (앞에서)'];
  T('lying_leg_raise', { st: [1, 0], ab: [12, 0], eq: [['rect', [12, 44], [76, 32], 'fig-padfill mat']] },
    { props: [N('f', '두 다리 모아 곧게', [-6, -10], 'good'), N('w2', '손은 엉덩이 옆', [0, 8])] },
    { legsFront: true, props: [N('f', '두 발 나란히 위로', [6, -12], 'good'), N('w2', '손바닥으로 바닥 누름', [2, 8])] });
  T('reverse_crunch', { st: [3, 0], ab: [14, 0], eq: [['rect', [12, 44], [76, 32], 'fig-padfill mat']], legsFront: true },
    { props: [N('k', '무릎 모음', [4, -9], 'good'), N('w2', '손은 바닥에', [0, 8])] },
    { props: [N('k', '무릎을 가슴 쪽으로', [2, -12], 'good'), N('p2', '좌우로 기울기 ✕', [6, 12], 'bad')] });
  F('hanging_leg', { eq: [['line', [28, 5], [72, 5]]], ab: [4, 0], st: [1, 0] },
    { props: [N('s1', '어깨에 힘', [8, -4], 'good'), N('f', '두 다리 모음', [6, -2])] },
    { legsFront: true, toe: [0.1, -1], toe2: [-0.1, -1], props: [N('f', '두 발 같은 높이로', [8, 3], 'good'), N('c', '좌우 흔들림 ✕', [-12, 0], 'bad')] });
  F('cable_crunch', { eq: [['cable', ['m', 0, -1], [50, 4]], ...handles], st: [5, 0], armsFront: true },
    { a: [30, 170], a2: [-30, -170], al: [0.7, 0.95], al2: [0.7, 0.95], props: [N('w', '로프는 머리 옆', [7, -4], 'good'), N('k', '무릎 골반너비', [8, 0])] },
    { a: [25, 165], a2: [-25, -165], al: [0.7, 0.7], al2: [0.7, 0.7], props: [N('e', '양쪽 똑같이 말기', [6, 4], 'good'), N('k2', '골반 고정', [-8, 0], 'good')] });
  F('bird_dog', { st: [3, 0], ab: [4, 0], armsFront: true },
    { props: [['guide', 's1', ['w', 0, 2]], ['guide', 's2', ['w2', 0, 2]], N('w', '손은 어깨 아래', [6, 2], 'good'), N('s2', '양어깨 수평', [-8, -7], 'good')] },
    { props: [N('w2', '팔은 앞으로 곧게', [-9, 3], 'good'), N('s1', '골반·어깨 수평', [8, -7], 'good')] });
  F('mountain_climber', { st: [3, 2], ab: [6, 0] },
    { props: [['guide', 's1', ['w', 0, 2]], N('w', '손은 어깨 아래', [6, 2], 'good')] },
    { props: [N('k2', '무릎을 가슴 쪽으로', [-8, 4], 'good'), N('s1', '양어깨 수평', [8, -7], 'good')] });

  // ================= 유산소 =================
  const walkEq = [['rect', [36, 88], [28, 5]], ['line', [36, 90], [34, 44]], ['line', [64, 90], [66, 44]]];
  F('treadmill', { eq: walkEq, ab: [8, -6], st: [2, 0], armsFront: true },
    { props: [N('h', '시선은 앞', [9, -2], 'good'), N('f', '발은 11자로', [10, -4], 'good')] },
    { props: [N('s2', '양어깨 수평', [-8, -7], 'good'), N([66, 50], '손잡이 기대기 ✕', [4, 0], 'bad')] });
  F('bike', { eq: [['pad', [44, 54], [56, 54]], ['line', [50, 56], [50, 80]], ['line', [40, 92.5], [60, 92.5]]], st: [5, 0], ab: [12, -8], armsFront: true, noGround: false },
    { props: [['pad', ['f', -2, 2], ['f', 2, 2]], ['pad', ['f2', -2, 2], ['f2', 2, 2]], ['top', ['line', [39, 47], [61, 47]]], ['top', ['line', [50, 47], [50, 80]]], ['guide', 'k', ['f', 0, 2]], N('k', '무릎은 발끝 방향', [8, 2], 'good')] },
    { props: [['pad', ['f', -2, 2], ['f', 2, 2]], ['pad', ['f2', -2, 2], ['f2', 2, 2]], ['top', ['line', [39, 47], [61, 47]]], ['top', ['line', [50, 47], [50, 80]]], ['guide', 'k2', ['f2', 0, 2]], N('k2', '무릎 벌어짐 ✕', [-8, 2], 'bad'), N('s1', '어깨 힘 빼기', [8, -6], 'good')] });
  F('elliptical', { eq: [['line', [38, 91], [62, 91]], ['line', 'w', [66, 91]], ['line', 'w2', [34, 91]]], st: [5, 0], ab: [10, 2], armsFront: true },
    { props: [['handle', 'w'], ['handle', 'w2'], ['pad', ['f', -2, 3], ['f', 2, 3]], ['pad', ['f2', -2, 3], ['f2', 2, 3]], N('k', '무릎은 발끝 방향', [8, 0], 'good')] },
    { props: [['handle', 'w'], ['handle', 'w2'], ['pad', ['f', -2, 3], ['f', 2, 3]], ['pad', ['f2', -2, 3], ['f2', 2, 3]], N('s2', '양어깨 수평', [-8, -7], 'good')] });
  F('rower', { eq: [['line', [50, 84], [50, 92]], ['line', [40, 92.5], [60, 92.5]]], legsFront: true, armsFront: true, toe: [0.15, -1], toe2: [-0.15, -1] },
    { st: [8, -4], ab: [-2, -4], props: [['gripbar', 5], N('k', '무릎 벌어짐 ✕', [9, 0], 'bad'), N('w2', '어깨너비로 잡기', [-9, -3])] },
    { st: [7, 0], ab: [24, -6], props: [['gripbar', 5], N('w', '명치 높이로', [9, -4], 'good'), N('e2', '팔꿈치는 몸 가까이', [-6, 6], 'good')] });
  F('stair', { eq: [['rect', [36, 87], [28, 5.5]], ['rect', [36, 81], [28, 5]], ['line', [35, 86], [35, 42]], ['line', [65, 86], [65, 42]]], st: [4, 0], ab: [16, 10], armsFront: true },
    { props: [N('k2', '무릎은 발끝 방향', [-8, -2], 'good'), N('h', '시선은 앞', [9, -2], 'good')] },
    { props: [N('p1', '골반은 수평으로', [10, 0], 'good'), N('w2', '손잡이 매달리기 ✕', [-8, -6], 'bad')] });
})();
