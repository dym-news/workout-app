/* =========================================================
   운동 그림 (직접 그린 SVG 선 그림) — 운동마다 시작 자세·끝 자세 2장
   사람은 옆모습(오른쪽을 봄)으로 그리고, 관절 각도로 자세를 정합니다.
   각도: 0 = 아래, 90 = 앞(오른쪽), 180 = 위, -90 = 뒤(왼쪽)
   t: 몸통 각도 / a: 팔[위팔, 아래팔] / l: 다리[허벅지, 정강이] / a2·l2: 뒤쪽(정면 그림은 왼쪽) 팔다리
   hip: 엉덩이 위치 또는 foot: 발 위치(이걸로 엉덩이 위치를 계산)
   front: 정면 그림(어깨·골반 너비가 생김) / zoom: 크게 그리기 / raw: 직접 그린 그림(위에서 본 모습 등)
   props: 기구 — plate 바벨 원판, db 덤벨, handle 손잡이, roller 다리 패드, pad 두꺼운 판(padf: 몸 앞),
          line 선, cable 케이블(점선), circle 원, poly 꺾은선, bench 벤치, arrow 움직이는 방향(노란 화살표)
   위치는 [x, y] 또는 'w'(손) 's'(어깨) 'p'(엉덩이) 'k'(무릎) 'f'(발) 'e'(팔꿈치) 'h'(머리) + [이름, x이동, y이동]
   ========================================================= */
const FIG = (() => {
  const STAND = { foot: [50, 92], t: 180, l: [0, 0] };
  const S = (o) => Object.assign({}, STAND, o);
  const seatUp = [['pad', [38, 73], [60, 73]], ['line', [48, 73], [48, 92]]];

  // 위에서 내려다본 그림 (리어 델트 플라이처럼 옆·정면으로 동작이 안 보이는 운동)
  function topView(handsOut) {
    const hands = handsOut ? [[8, 54], [92, 54]] : [[44, 24], [56, 24]];
    const arrows = handsOut ? '' :
      '<polyline class="fig-arrow" points="38,28 22,42"/><polyline class="fig-arrow" points="22.7,37.9 22,42 26,41.5"/>' +
      '<polyline class="fig-arrow" points="62,28 78,42"/><polyline class="fig-arrow" points="77.3,37.9 78,42 74,41.5"/>';
    return `
      <polyline class="fig-pad" points="38,47 62,47"/>
      <polyline class="fig-body" points="36,59 ${hands[0][0]},${hands[0][1]}"/>
      <polyline class="fig-body" points="64,59 ${hands[1][0]},${hands[1][1]}"/>
      <rect class="fig-head" x="32" y="53" width="36" height="13" rx="6.5"/>
      <circle class="fig-headtop" cx="50" cy="58" r="6"/>
      <circle class="fig-fill" cx="${hands[0][0]}" cy="${hands[0][1]}" r="2.8"/><circle class="fig-fill" cx="${hands[1][0]}" cy="${hands[1][1]}" r="2.8"/>
      ${arrows}
      <text class="fig-label" x="50" y="86" text-anchor="middle">위에서 본 모습</text>`;
  }

  // 위에서 본 덤벨 플라이: 벤치에 누워 팔을 옆으로 벌렸다 모음
  function topFly(open) {
    const L = open ? '36,34 22,30 9,35' : '36,34 42,38 47,41';
    const Rr = open ? '64,34 78,30 91,35' : '64,34 58,38 53,41';
    const hl = open ? [9, 35] : [46, 41], hr = open ? [91, 35] : [54, 41];
    const arrows = open ? '' :
      '<polyline class="fig-arrow" points="40,48 24,52"/><polyline class="fig-arrow" points="28,49.2 24,52 27.7,54.8"/>' +
      '<polyline class="fig-arrow" points="60,48 76,52"/><polyline class="fig-arrow" points="72,49.2 76,52 72.3,54.8"/>';
    return `
      <rect class="fig-pad" x="41" y="14" width="18" height="74" rx="3" style="fill:var(--figure-prop);opacity:.25;stroke:none"/>
      <rect class="fig-head" x="34" y="30" width="32" height="40" rx="10"/>
      <circle class="fig-headtop" cx="50" cy="22" r="7"/>
      <polyline class="fig-body" points="${L}"/><polyline class="fig-body" points="${Rr}"/>
      <rect class="fig-fill" x="${hl[0] - 2.5}" y="${hl[1] - 5}" width="5" height="10" rx="1.5"/>
      <rect class="fig-fill" x="${hr[0] - 2.5}" y="${hr[1] - 5}" width="5" height="10" rx="1.5"/>
      ${arrows}
      <text class="fig-label" x="50" y="96" text-anchor="middle">위에서 본 모습 · 벤치에 누워서</text>`;
  }
  // 위에서 본 힙 어브덕션(벌리기)·어덕션(모으기): 앉아서 무릎 바깥/안쪽 패드
  function topLegs(spread, padsInside, arrowDir) {
    const kl = spread ? [28, 30] : [44, 30], kr = spread ? [72, 30] : [56, 30];
    const pad = (k, side) => { const x = padsInside ? k[0] - side * 5 : k[0] + side * 5; return `<polyline class="fig-pad" points="${x},22 ${x},38" style="stroke-width:6;opacity:.8"/>`; };
    const arr = (x1, x2) => { const d = Math.sign(x2 - x1); return `<polyline class="fig-arrow" points="${x1},46 ${x2},46"/><polyline class="fig-arrow" points="${x2 - d * 4},43 ${x2},46 ${x2 - d * 4},49"/>`; };
    const arrows = arrowDir === 'out' ? arr(40, 28) + arr(60, 72) : arrowDir === 'in' ? arr(30, 42) + arr(70, 58) : '';
    return `
      <rect x="30" y="56" width="40" height="30" rx="6" style="fill:var(--figure-prop);opacity:.2"/>
      <polyline class="fig-body" style="stroke-width:7" points="45,70 ${kl[0]},${kl[1]}"/><polyline class="fig-body" style="stroke-width:7" points="55,70 ${kr[0]},${kr[1]}"/>
      <circle class="fig-head" cx="${kl[0]}" cy="${kl[1]}" r="4.5"/><circle class="fig-head" cx="${kr[0]}" cy="${kr[1]}" r="4.5"/>
      ${pad(kl, -1)}${pad(kr, 1)}
      <rect class="fig-head" x="32" y="66" width="36" height="13" rx="6.5"/>
      <circle class="fig-headtop" cx="50" cy="73" r="6"/>
      ${arrows}
      <text class="fig-label" x="50" y="96" text-anchor="middle">위에서 본 모습 · 앉아서</text>`;
  }

  const POSES = {
    // ---------- 가슴 ----------
    bench: [
      { hip: [60, 62], t: -90, l: [60, -5], a: [180, 180], props: [['bench', 22, 66, 66], ['plate', 'w']] },
      { hip: [60, 62], t: -90, l: [60, -5], a: [30, 170], props: [['bench', 22, 66, 66], ['plate', 'w']] },
    ],
    incline_db: [
      { hip: [55, 69], t: -150, l: [80, -5], a: [20, 175], props: [['pad', [58, 73], [41, 45]], ['pad', [50, 73], [64, 73]], ['line', [56, 73], [56, 92]], ['db', 'w']] },
      { hip: [55, 69], t: -150, l: [80, -5], a: [160, 160], props: [['pad', [58, 73], [41, 45]], ['pad', [50, 73], [64, 73]], ['line', [56, 73], [56, 92]], ['db', 'w']] },
    ],
    chest_press: [
      { hip: [50, 70], t: 190, l: [90, 0], a: [-60, 90], props: [...seatUp, ['pad', [41, 73], [36, 40]], ['line', [84, 20], [84, 92]], ['handle', 'w']] },
      { hip: [50, 70], t: 190, l: [90, 0], a: [90, 90], props: [...seatUp, ['pad', [41, 73], [36, 40]], ['line', [84, 20], [84, 92]], ['handle', 'w']] },
    ],
    // 정면: 양팔을 벌렸다가 가슴 앞으로 모음
    pec_deck: [
      { hip: [50, 58], t: 180, l: [30, -5], l2: [-30, 5], a: [90, 180], a2: [-90, 180], front: true, zoom: 1.2, toe: [4, 0], toe2: [-4, 0],
        props: [['poly', [[43, 60], [43, 24], [57, 24], [57, 60]]], ['pad', [34, 61], [66, 61]], ['padf', 'e', 'w'], ['padf', 'e2', 'w2'], ['arrow', [86, 28], [77, 28]], ['arrow', [14, 28], [23, 28]]] },
      { hip: [50, 58], t: 180, l: [30, -5], l2: [-30, 5], a: [-12, 178], a2: [12, -178], front: true, zoom: 1.2, toe: [4, 0], toe2: [-4, 0],
        props: [['poly', [[43, 60], [43, 24], [57, 24], [57, 60]]], ['pad', [34, 61], [66, 61]], ['padf', 'e', 'w'], ['padf', 'e2', 'w2']] },
    ],
    pushup: [
      { foot: [12, 92], l: [-65.4, -65.4], t: 114.6, a: [0, 0], toe: [0, 0] },
      { foot: [12, 92], l: [-80.4, -80.4], t: 99.6, a: [-60, 73], toe: [0, 0] },
    ],
    // ---------- 어깨 ----------
    db_shoulder: [
      { hip: [48, 70], t: 180, l: [90, 0], a: [10, 180], props: [...seatUp, ['pad', [42, 73], [42, 42]], ['db', 'w']] },
      { hip: [48, 70], t: 180, l: [90, 0], a: [175, 180], props: [...seatUp, ['pad', [42, 73], [42, 42]], ['db', 'w']] },
    ],
    side_lateral: [
      { hip: [50, 54], t: 180, l: [5, 0], l2: [-5, 0], a: [5, 0], a2: [-5, 0], front: true, zoom: 1.15, toe: [4, 0], toe2: [-4, 0], props: [['db', 'w'], ['db', 'w2'], ['arrow', [68, 56], [78, 46]], ['arrow', [32, 56], [22, 46]]] },
      { hip: [50, 54], t: 180, l: [5, 0], l2: [-5, 0], a: [90, 90], a2: [-90, -90], front: true, zoom: 1.15, toe: [4, 0], toe2: [-4, 0], props: [['db', 'w'], ['db', 'w2']] },
    ],
    // 위에서 본 모습: 앞으로 모은 팔을 양옆으로 벌림
    rear_delt: [{ raw: topView(false) }, { raw: topView(true) }],
    face_pull: [
      S({ a: [100, 100], zoom: 1.15, props: [['line', [86, 5], [86, 92]], ['cable', 'w', [86, 30]], ['handle', 'w'], ['arrow', [80, 20], [66, 20]]] }),
      S({ a: [-100, 120], zoom: 1.15, props: [['line', [86, 5], [86, 92]], ['cable', 'w', [86, 30]], ['handle', 'w']] }),
    ],
    // ---------- 등 ----------
    lat_pulldown: [
      { hip: [48, 70], t: 185, l: [90, 0], a: [175, 175], props: [['pad', [36, 73], [58, 73]], ['line', [48, 73], [48, 92]], ['pad', [60, 64], [72, 64]], ['line', [36, 4], [90, 4]], ['cable', 'w', [49, 4]], ['handle', 'w']] },
      { hip: [48, 70], t: 185, l: [90, 0], a: [-20, 170], props: [['pad', [36, 73], [58, 73]], ['line', [48, 73], [48, 92]], ['pad', [60, 64], [72, 64]], ['line', [36, 4], [90, 4]], ['cable', 'w', [49, 4]], ['handle', 'w']] },
    ],
    seated_row: [
      { hip: [40, 78], t: 170, l: [75, 105], a: [95, 95], props: [['pad', [26, 81], [50, 81]], ['line', [38, 81], [38, 92]], ['pad', [81, 70], [81, 90]], ['cable', 'w', [81, 66]], ['handle', 'w']] },
      { hip: [40, 78], t: 185, l: [75, 105], a: [-60, 90], props: [['pad', [26, 81], [50, 81]], ['line', [38, 81], [38, 92]], ['pad', [81, 70], [81, 90]], ['cable', 'w', [81, 66]], ['handle', 'w']] },
    ],
    barbell_row: [
      { foot: [50, 92], l: [15, -5], t: 120, a: [0, 0], props: [['plate', 'w']] },
      { foot: [50, 92], l: [15, -5], t: 120, a: [-70, 0], props: [['plate', 'w']] },
    ],
    one_arm_row: [
      { hip: [40, 53], t: 95, l: [0, -90], l2: [20, 0], a2: [30, 10], a: [0, 0], props: [['bench', 14, 74, 72], ['db', 'w']] },
      { hip: [40, 53], t: 95, l: [0, -90], l2: [20, 0], a2: [30, 10], a: [-75, 0], props: [['bench', 14, 74, 72], ['db', 'w']] },
    ],
    // 정면: 팔을 위로 뻗고 매달림 → 턱이 봉까지 올라감 (발판이 몸을 받쳐 줌)
    assist_pullup: [
      { hip: [50, 55], t: 180, l: [4, 0], l2: [-4, 0], a: [160, 170], a2: [-160, -170], front: true, noGround: true, toe: [3, 0], toe2: [-3, 0],
        props: [['line', [22, 9], [22, 96]], ['line', [78, 9], [78, 96]], ['line', [18, 9], [82, 9]], ['pad', ['f2', -7, 2], ['f', 7, 2]], ['arrow', [88, 62], [88, 44]]] },
      { hip: [50, 41], t: 180, l: [4, 0], l2: [-4, 0], a: [74, 204], a2: [-74, -204], front: true, noGround: true, toe: [3, 0], toe2: [-3, 0],
        props: [['line', [22, 9], [22, 96]], ['line', [78, 9], [78, 96]], ['line', [18, 9], [82, 9]], ['pad', ['f2', -7, 2], ['f', 7, 2]]] },
    ],
    // ---------- 팔 ----------
    barbell_curl: [
      S({ a: [14, 4], zoom: 1.15, props: [['plate', 'w'], ['arrow', [68, 62], [68, 42]]] }),
      S({ a: [8, 155], zoom: 1.15, props: [['plate', 'w']] }),
    ],
    hammer_curl: [
      S({ a: [14, 4], zoom: 1.15, props: [['db', 'w'], ['arrow', [66, 62], [66, 42]]] }),
      S({ a: [8, 160], zoom: 1.15, props: [['db', 'w']] }),
    ],
    pushdown: [
      { foot: [50, 92], t: 170, l: [0, 0], a: [5, 140], zoom: 1.15, props: [['line', [82, 5], [82, 92]], ['cable', 'w', [82, 8]], ['handle', 'w'], ['arrow', [70, 38], [70, 56]]] },
      { foot: [50, 92], t: 170, l: [0, 0], a: [5, 5], zoom: 1.15, props: [['line', [82, 5], [82, 92]], ['cable', 'w', [82, 8]], ['handle', 'w']] },
    ],
    overhead_ext: [
      S({ a: [150, -40], props: [['db', 'w'], ['arrow', [68, 28], [68, 10]]] }),
      S({ a: [150, 170], props: [['db', 'w']] }),
    ],
    // ---------- 하체 ----------
    squat: [
      S({ a: [-60, 150], props: [['plate', ['s', -3.5, 1.5]]] }),
      { foot: [50, 92], l: [80, -20], t: 145, a: [-95, 115], props: [['plate', ['s', -3.5, 1.5]]] },
    ],
    // 앉아서 미는 레그프레스: 등을 기대고 발판을 앞으로 밀어냄
    leg_press: [
      { hip: [38, 72], t: 200, l: [141, 39], a: [20, 80], toe: [1, -6], props: [['pad', [34, 77], [24, 46]], ['pad', [28, 76], [46, 76]], ['line', [36, 76], [36, 93]], ['line', [58, 88], [96, 88]], ['pad', ['f', 2, -9], ['f', 2, 9]], ['line', ['f', 2, 9], ['f', 2, 16]], ['handle', 'w'], ['arrow', [76, 62], [90, 62]]] },
      { hip: [38, 72], t: 200, l: [85, 95], a: [20, 80], toe: [1, -6], props: [['pad', [34, 77], [24, 46]], ['pad', [28, 76], [46, 76]], ['line', [36, 76], [36, 93]], ['line', [58, 88], [96, 88]], ['pad', ['f', 2, -9], ['f', 2, 9]], ['line', ['f', 2, 9], ['f', 2, 16]], ['handle', 'w']] },
    ],
    leg_ext: [
      { hip: [50, 70], t: 180, l: [90, 0], a: [10, 40], zoom: 1.15, props: [...seatUp, ['pad', [42, 73], [42, 42]], ['roller', ['f', 3, -3]], ['arrow', [78, 88], [88, 78]]] },
      { hip: [50, 70], t: 180, l: [90, 90], a: [10, 40], zoom: 1.15, props: [...seatUp, ['pad', [42, 73], [42, 42]], ['roller', ['f', 0, -4]]] },
    ],
    lunge: [
      S({ a: [0, 0], props: [['db', 'w']] }),
      { hip: [47, 73], t: 180, l: [90, 0], l2: [-22, -95], a: [0, 0], props: [['db', 'w']] },
    ],
    // 무릎은 살짝만 굽히고, 엉덩이를 뒤로 빼며 상체를 숙임
    rdl: [
      { foot: [55, 92], t: 180, l: [0, 0], a: [0, 0], zoom: 1.1, props: [['plate', 'w'], ['arrow', [44, 50], [32, 50]]] },
      { foot: [55, 92], t: 110, l: [45, -5], a: [0, 0], zoom: 1.1, props: [['plate', 'w']] },
    ],
    leg_curl: [
      { hip: [45, 64], t: 90, l: [-90, -90], a: [45, 0], props: [['bench', 14, 72, 68], ['roller', ['f', 0, -4]], ['arrow', [6, 56], [14, 44]]] },
      { hip: [45, 64], t: 90, l: [-90, 145], a: [45, 0], props: [['bench', 14, 72, 68], ['roller', ['f', -3, -2]]] },
    ],
    hip_thrust: [
      { hip: [42, 84], t: -147, l: [122, 24], a: [90, 0], props: [['bench', 8, 32, 70], ['plate', ['p', 0, -7]]] },
      { hip: [52, 66], t: -90, l: [65, -9], a: [90, 135], props: [['bench', 8, 32, 70], ['plate', ['p', 0, -7]]] },
    ],
    bulgarian: [
      { hip: [50, 56], t: 180, l: [15, 15], l2: [-29, -90], a: [0, 0], props: [['bench', 6, 30, 76], ['db', 'w']] },
      { hip: [46, 72], t: 180, l: [88, -5], l2: [-40, -122], a: [0, 0], props: [['bench', 6, 30, 76], ['db', 'w']] },
    ],
    // 발 앞쪽만 발판에 올리고, 뒤꿈치를 내렸다가(시작) 높이 들어 올림(끝)
    standing_calf: [
      { foot: [50, 88], t: 180, l: [0, 0], a: [-20, 160], toe: [8, -2], props: [['pad', ['s', -7, -3], ['s', 7, -3]], ['poly', [[54, 93.5], [54, 86], [74, 86], [74, 93.5]]], ['arrow', [41, 90], [41, 76]]] },
      { foot: [50, 79], t: 180, l: [0, 0], a: [-20, 160], toe: [7, 7], props: [['pad', ['s', -7, -3], ['s', 7, -3]], ['poly', [[54, 93.5], [54, 86], [74, 86], [74, 93.5]]]] },
    ],
    seated_calf: [
      { hip: [42, 64], t: 180, l: [90, 0], a: [30, 60], toe: [8, -3], zoom: 1.1, props: [['pad', [30, 67], [52, 67]], ['line', [41, 67], [41, 93.5]], ['pad', ['k', -8, -4], ['k', 3, -4]], ['poly', [[66, 93.5], [66, 80], [80, 80], [80, 93.5]]], ['arrow', [76, 64], [76, 50]]] },
      { hip: [42, 64], t: 180, l: [115, 0], a: [45, 80], toe: [10, 5], zoom: 1.1, props: [['pad', [30, 67], [52, 67]], ['line', [41, 67], [41, 93.5]], ['pad', ['k', -8, -4], ['k', 3, -4]], ['poly', [[66, 93.5], [66, 80], [80, 80], [80, 93.5]]]] },
    ],
    // ---------- 복부 ----------
    plank: [
      { hip: [46.3, 84.9], t: 105.6, l: [-74.4, -90], a: [0, 90], toe: [0, 0], zoom: 1.1 },
      { foot: [12, 92], t: 102.5, l: [-77.5, -77.5], a: [0, 90], toe: [0, 0], zoom: 1.1, props: [['cable', ['f', 0, -9], ['h', 2, -9]]] },
    ],
    crunch: [
      { hip: [50, 88], t: -90, l: [150, 20], a: [167, -53], zoom: 1.35, props: [['arrow', [14, 78], [22, 68]]] },
      { hip: [50, 88], t: -125, l: [150, 20], a: [132, -88], zoom: 1.35 },
    ],
    situp: [
      { hip: [58, 88], t: -90, l: [130, 20], a: [110, -60], zoom: 1.2, props: [['arrow', [28, 78], [40, 64]]] },
      { hip: [38, 88], t: 165, l: [130, 20], a: [5, 195], zoom: 1.2 },
    ],
    lying_leg_raise: [
      { hip: [46, 88], t: -90, l: [86, 86], a: [90, 90], zoom: 1.15, props: [['arrow', [70, 80], [70, 62]]] },
      { hip: [46, 88], t: -90, l: [175, 175], a: [90, 90], zoom: 1.15 },
    ],
    reverse_crunch: [
      { hip: [56, 88], t: -90, l: [180, 90], a: [90, 90], zoom: 1.2, props: [['arrow', [76, 72], [70, 58]]] },
      { hip: [60, 84], t: -80, l: [228, 138], a: [90, 90], zoom: 1.2 },
    ],
    hanging_leg: [
      { hip: [50, 52], t: 180, l: [0, 0], a: [180, 180], noGround: true, props: [['line', [30, 5], [70, 5]], ['handle', 'w']] },
      { hip: [50, 52], t: 180, l: [90, 90], a: [180, 180], noGround: true, props: [['line', [30, 5], [70, 5]], ['handle', 'w']] },
    ],
    // ---------- 2단계 추가 운동 ----------
    cable_crossover: [
      { hip: [50, 55], t: 180, l: [5, 0], l2: [-5, 0], a: [125, 115], a2: [-125, -115], front: true, zoom: 1.1, toe: [3, 0], toe2: [-3, 0],
        props: [['line', [88, 6], [88, 93]], ['line', [12, 6], [12, 93]], ['cable', 'w', [88, 8]], ['cable', 'w2', [12, 8]], ['handle', 'w'], ['handle', 'w2'], ['arrow', [82, 34], [70, 46]], ['arrow', [18, 34], [30, 46]]] },
      { hip: [50, 55], t: 180, l: [5, 0], l2: [-5, 0], a: [-20, -10], a2: [20, 10], front: true, zoom: 1.1, toe: [3, 0], toe2: [-3, 0],
        props: [['line', [88, 6], [88, 93]], ['line', [12, 6], [12, 93]], ['cable', 'w', [88, 8]], ['cable', 'w2', [12, 8]], ['handle', 'w'], ['handle', 'w2']] },
    ],
    db_fly: [{ raw: topFly(false) }, { raw: topFly(true) }],
    machine_shoulder: [
      { hip: [48, 70], t: 180, l: [90, 0], a: [10, 180], props: [...seatUp, ['pad', [42, 73], [42, 42]], ['line', [72, 8], [72, 92]], ['line', 'w', [72, 30]], ['handle', 'w']] },
      { hip: [48, 70], t: 180, l: [90, 0], a: [175, 180], props: [...seatUp, ['pad', [42, 73], [42, 42]], ['line', [72, 8], [72, 92]], ['line', 'w', [72, 30]], ['handle', 'w']] },
    ],
    tbar_row: [
      { foot: [50, 92], l: [15, -5], t: 120, a: [0, 0], props: [['line', ['w', 0, 2], [16, 92]], ['plate', ['w', -7, 4]], ['handle', 'w']] },
      { foot: [50, 92], l: [15, -5], t: 120, a: [-70, 0], props: [['line', ['w', 0, 2], [16, 92]], ['plate', ['w', -7, 4]], ['handle', 'w']] },
    ],
    preacher_curl: [
      { hip: [45, 70], t: 180, l: [90, 0], a: [60, 70], props: [['pad', [33, 73], [55, 73]], ['line', [44, 73], [44, 92]], ['pad', [44, 56], [63, 67]], ['line', [56, 64], [56, 92]], ['plate', 'w']] },
      { hip: [45, 70], t: 180, l: [90, 0], a: [60, 175], props: [['pad', [33, 73], [55, 73]], ['line', [44, 73], [44, 92]], ['pad', [44, 56], [63, 67]], ['line', [56, 64], [56, 92]], ['plate', 'w']] },
    ],
    assist_dip: [
      { hip: [50, 52], t: 180, l: [0, -90], a: [-5, 10], noGround: false, props: [['line', [40, 55], [64, 55]], ['line', [62, 55], [62, 93]], ['pad', [28, 74], [56, 74]], ['line', [56, 74], [72, 93]], ['handle', 'w'], ['arrow', [76, 36], [76, 52]]] },
      { hip: [50, 62], t: 180, l: [0, -90], a: [-60, 55], props: [['line', [40, 55], [64, 55]], ['line', [62, 55], [62, 93]], ['pad', [28, 84], [56, 84]], ['line', [56, 84], [72, 93]], ['handle', 'w']] },
    ],
    smith_squat: [
      S({ a: [-60, 150], props: [['line', [64, 3], [64, 93]], ['line', ['s', -3.5, 1.5], [64, 29]], ['plate', ['s', -3.5, 1.5]]] }),
      { foot: [50, 92], l: [80, -20], t: 145, a: [-95, 115], props: [['line', [64, 3], [64, 93]], ['line', ['s', -3.5, 1.5], [64, 50]], ['plate', ['s', -3.5, 1.5]]] },
    ],
    hack_squat: [
      { foot: [62, 90], l: [20, 20], t: 200, a: [-30, 170], toe: [6, -2], props: [['pad', ['p', -5, 2], ['s', -5, -2]], ['pad', [54, 94], [78, 87]], ['roller', ['s', -4.5, 1.5]]] },
      { foot: [62, 90], l: [100, -30], t: 200, a: [-30, 170], toe: [6, -2], props: [['pad', ['p', -5, 2], ['s', -5, -2]], ['pad', [54, 94], [78, 87]], ['roller', ['s', -4.5, 1.5]]] },
    ],
    hip_abduction: [{ raw: topLegs(false, false, 'out') }, { raw: topLegs(true, false) }],
    hip_adduction: [{ raw: topLegs(true, true, 'in') }, { raw: topLegs(false, true) }],
    back_ext: [
      { hip: [55, 58], t: 10, l: [-44, -44], a: [100, -80], noGround: true, props: [['pad', [53, 65], [63, 55]], ['pad', [22, 88], [32, 82]], ['line', [58, 62], [58, 93]], ['line', [27, 85], [27, 93]], ['line', [18, 93], [66, 93]]] },
      { hip: [55, 58], t: 136, l: [-44, -44], a: [40, -100], noGround: true, props: [['pad', [53, 65], [63, 55]], ['pad', [22, 88], [32, 82]], ['line', [58, 62], [58, 93]], ['line', [27, 85], [27, 93]], ['line', [18, 93], [66, 93]]] },
    ],
    cable_crunch: [
      { hip: [45, 73], t: 165, l: [0, -90], a: [160, -100], props: [['line', [74, 2], [74, 93]], ['cable', 'w', [74, 5]], ['handle', 'w'], ['arrow', [62, 30], [70, 48]]] },
      { hip: [45, 73], t: 110, l: [0, -90], a: [105, -155], props: [['line', [74, 2], [74, 93]], ['cable', 'w', [74, 5]], ['handle', 'w']] },
    ],
    bw_squat: [
      S({ a: [85, 85] }),
      { foot: [50, 92], l: [80, -20], t: 145, a: [85, 85] },
    ],
    glute_bridge: [
      { hip: [50, 88], t: -90, l: [140, 30], a: [90, 90], props: [['arrow', [50, 82], [50, 68]]] },
      { hip: [48, 76], t: -59, l: [103, 15], a: [100, 90] },
    ],
    side_plank: [
      { hip: [46.3, 84.9], t: 105.6, l: [-74.4, -90], a: [0, 90], a2: [120, 60], toe: [0, 0], zoom: 1.1 },
      { foot: [12, 92], t: 102.5, l: [-77.5, -77.5], a: [0, 90], a2: [180, 180], toe: [0, 0], zoom: 1.1, props: [['cable', ['f', 0, -9], ['h', 2, -9]]] },
    ],
    dead_bug: [
      { hip: [55, 86], t: -90, l: [180, 90], l2: [180, 90], a: [180, 180], a2: [180, 180] },
      { hip: [55, 86], t: -90, l: [95, 90], l2: [180, 90], a: [-80, -80], a2: [180, 180] },
    ],
    bird_dog: [
      { hip: [40, 70], t: 105, l: [0, -90], l2: [0, -90], a: [0, 0], a2: [0, 0] },
      { hip: [40, 70], t: 105, l: [0, -90], l2: [-88, -88], a: [95, 95], a2: [0, 0] },
    ],
    mountain_climber: [
      { foot: [12, 92], l: [-65.4, -65.4], l2: [-65.4, -65.4], t: 114.6, a: [0, 0], toe: [0, 0], toe2: [0, 0], props: [['arrow', [26, 70], [46, 64]]] },
      { hip: [46.5, 76.2], l: [95, -30], l2: [-65.4, -65.4], t: 114.6, a: [0, 0], toe: [0, 0], toe2: [0, 0] },
    ],
    // ---------- 집에서 하는 맨몸 운동 ----------
    pike_pushup: [
      { foot: [22, 92], l: [-30, -30], t: 48, handAt: [74, 92], elb: [0, -1], toe: [2, 0] },
      { foot: [22, 92], l: [-37, -37], t: 38, handAt: [74, 92], elb: [-0.2, -1], toe: [2, 0] },
    ],
    superman: [
      { hip: [46, 89], t: 90, l: [-90, -90], a: [90, 90], toe: [-4, 0] },
      { hip: [46, 89], t: 98, t2: 112, l: [-100, -104], a: [108, 104], toe: [-4, -1] },
    ],
    chair_dip: [
      { hip: [47, 66], t: 180, l: [70, 5], handAt: [37, 66], elb: [-1, 0], props: [['pad', [16, 68], [38, 68]], ['line', [17, 68], [17, 40]], ['line', [18, 68], [18, 92]], ['line', [36, 68], [36, 92]]] },
      { hip: [47, 74.5], t: 178, l: [96.3, 1.9], handAt: [37, 66], elb: [-1, 0], props: [['pad', [16, 68], [38, 68]], ['line', [17, 68], [17, 40]], ['line', [18, 68], [18, 92]], ['line', [36, 68], [36, 92]]] },
    ],
    bw_lunge: [
      S({ a: [0, 0] }),
      { hip: [47, 73], t: 180, l: [90, 0], l2: [-22, -95], a: [-30, 90] },
    ],
    bw_calf: [
      S({ a: [55, 100], props: [['line', [76, 14], [76, 92]], ['arrow', [40, 90], [40, 78]]] }),
      { foot: [50, 86], t: 180, l: [0, 0], a: [55, 100], toe: [6, 6], props: [['line', [76, 14], [76, 92]]] },
    ],
    // ---------- 기구 변형 ----------
    // 시티드 레그 컬: 다리를 앞으로 편 채 앉아서 발뒤꿈치를 의자 밑으로 당김
    seated_leg_curl: [
      { hip: [45, 66], t: 185, l: [90, 85], a: [20, 60], props: [['pad', [33, 69], [55, 69]], ['line', [44, 69], [44, 92]], ['pad', [38, 69], [35, 38]], ['pad', ['k', -13, -4], ['k', -1, -4]], ['roller', ['f', 0, 3]], ['arrow', [88, 74], [80, 86]]] },
      { hip: [45, 66], t: 185, l: [90, -5], a: [20, 60], props: [['pad', [33, 69], [55, 69]], ['line', [44, 69], [44, 92]], ['pad', [38, 69], [35, 38]], ['pad', ['k', -13, -4], ['k', -1, -4]], ['roller', ['f', 3, 0]]] },
    ],
    // 45도 레그프레스: 비스듬히 누워 발판을 대각선 위로 밀어 올림
    incline_leg_press: [
      { hip: [32, 74], t: -135, l: [182, 88], a: [45, 80], toe: [-4, -4], props: [['pad', [36, 78], [12, 54]], ['line', [24, 66], [24, 92]], ['line', [52, 80], [90, 42]], ['pad', ['f', -5, -5], ['f', 5, 5]], ['handle', 'w'], ['arrow', [64, 64], [74, 54]]] },
      { hip: [32, 74], t: -135, l: [128, 142], a: [45, 80], toe: [-4, -4], props: [['pad', [36, 78], [12, 54]], ['line', [24, 66], [24, 92]], ['line', [52, 80], [90, 42]], ['pad', ['f', -5, -5], ['f', 5, 5]], ['handle', 'w']] },
    ],
    incline_chest_press: [
      { hip: [50, 70], t: 190, l: [90, 0], a: [-50, 135], props: [...seatUp, ['pad', [41, 73], [36, 40]], ['line', [84, 14], [84, 92]], ['handle', 'w']] },
      { hip: [50, 70], t: 190, l: [90, 0], a: [125, 125], props: [...seatUp, ['pad', [41, 73], [36, 40]], ['line', [84, 14], [84, 92]], ['handle', 'w']] },
    ],
    machine_row: [
      { hip: [48, 70], t: 175, l: [90, 0], a: [90, 90], props: [...seatUp, ['pad', [57, 52], [57, 68]], ['line', [82, 28], [82, 92]], ['line', 'w', [82, 40]], ['handle', 'w']] },
      { hip: [48, 70], t: 175, l: [90, 0], a: [-70, 90], props: [...seatUp, ['pad', [57, 52], [57, 68]], ['line', [82, 28], [82, 92]], ['line', 'w', [82, 40]], ['handle', 'w']] },
    ],
    vbar_pulldown: [
      { hip: [48, 70], t: 185, l: [90, 0], a: [175, 175], props: [['pad', [36, 73], [58, 73]], ['line', [48, 73], [48, 92]], ['pad', [60, 64], [72, 64]], ['line', [36, 4], [90, 4]], ['cable', 'w', [49, 4]], ['db', 'w']] },
      { hip: [48, 70], t: 180, l: [90, 0], a: [-15, 172], props: [['pad', [36, 73], [58, 73]], ['line', [48, 73], [48, 92]], ['pad', [60, 64], [72, 64]], ['line', [36, 4], [90, 4]], ['cable', 'w', [49, 4]], ['db', 'w']] },
    ],
    cable_curl: [
      S({ a: [14, 6], zoom: 1.1, props: [['line', [78, 6], [78, 92]], ['cable', 'w', [78, 88]], ['handle', 'w'], ['arrow', [68, 64], [68, 44]]] }),
      S({ a: [8, 158], zoom: 1.1, props: [['line', [78, 6], [78, 92]], ['cable', 'w', [78, 88]], ['handle', 'w']] }),
    ],
    // 레그프레스 카프 레이즈: 다리는 편 채로 발끝으로만 발판을 밀어냄
    leg_press_calf: [
      { hip: [38, 72], t: 200, l: [85, 95], a: [20, 80], toe: [-1, -7], props: [['pad', [34, 77], [24, 46]], ['pad', [28, 76], [46, 76]], ['line', [36, 76], [36, 93]], ['line', [58, 88], [96, 88]], ['pad', ['f', 4, -12], ['f', 4, 6]], ['line', ['f', 4, 6], ['f', 4, 16]], ['handle', 'w'], ['arrow', [86, 60], [86, 52]]] },
      { hip: [38, 72], t: 200, l: [85, 95], a: [20, 80], toe: [5, -5], props: [['pad', [34, 77], [24, 46]], ['pad', [28, 76], [46, 76]], ['line', [36, 76], [36, 93]], ['line', [58, 88], [96, 88]], ['pad', ['f', 8, -12], ['f', 8, 6]], ['line', ['f', 8, 6], ['f', 8, 16]], ['handle', 'w']] },
    ],
    // 케이블 레터럴 레이즈: 정면, 반대쪽 낮은 도르래에서 옆으로 들어 올림
    cable_lateral: [
      { hip: [50, 55], t: 180, l: [5, 0], l2: [-5, 0], a: [-30, -20], a2: [-20, 20], front: true, zoom: 1.1, toe: [3, 0], toe2: [-3, 0], props: [['line', [88, 8], [88, 93]], ['cable', 'w', [88, 88]], ['handle', 'w'], ['arrow', [62, 56], [76, 44]]] },
      { hip: [50, 55], t: 180, l: [5, 0], l2: [-5, 0], a: [90, 95], a2: [-20, 20], front: true, zoom: 1.1, toe: [3, 0], toe2: [-3, 0], props: [['line', [88, 8], [88, 93]], ['cable', 'w', [88, 88]], ['handle', 'w']] },
    ],
    // 레그 스쿼트 머신: 어깨 패드를 메고 서서 앉았다 일어남 (뒤쪽 축에 연결된 레버)
    leg_squat: [
      S({ a: [-60, 150], props: [['line', [92, 93], [92, 40]], ['line', [92, 40], ['s', 0, -4]], ['roller', ['s', 0, -4]], ['pad', [30, 92], [70, 92]]] }),
      { foot: [50, 92], l: [80, -20], t: 145, a: [-95, 115], props: [['line', [92, 93], [92, 40]], ['line', [92, 40], ['s', 0, -4]], ['roller', ['s', 0, -4]], ['pad', [30, 92], [70, 92]]] },
    ],
    // 덤벨 벤치프레스: 평벤치에 누워 덤벨을 위로
    db_bench: [
      { hip: [60, 62], t: -90, l: [60, -5], a: [180, 180], props: [['bench', 22, 66, 66], ['db', 'w']] },
      { hip: [60, 62], t: -90, l: [60, -5], a: [30, 170], props: [['bench', 22, 66, 66], ['db', 'w']] },
    ],
    // 인클라인 벤치프레스: 비스듬한 등받이 + 바벨
    incline_bench: [
      { hip: [55, 69], t: -150, l: [80, -5], a: [20, 175], props: [['pad', [58, 73], [41, 45]], ['pad', [50, 73], [64, 73]], ['line', [56, 73], [56, 92]], ['plate', 'w']] },
      { hip: [55, 69], t: -150, l: [80, -5], a: [160, 160], props: [['pad', [58, 73], [41, 45]], ['pad', [50, 73], [64, 73]], ['line', [56, 73], [56, 92]], ['plate', 'w']] },
    ],
    // 덤벨 루마니안 데드리프트
    db_rdl: [
      { foot: [55, 92], t: 180, l: [0, 0], a: [0, 0], zoom: 1.1, props: [['db', 'w'], ['arrow', [44, 50], [32, 50]]] },
      { foot: [55, 92], t: 110, l: [45, -5], a: [0, 0], zoom: 1.1, props: [['db', 'w']] },
    ],
    // ---------- 유산소 ----------
    treadmill: [
      { hip: [45, 50], t: 175, l: [20, 0], l2: [-20, -10], a: [30, 80], a2: [-25, -10], props: [['pad', [10, 90], [86, 82]], ['line', [84, 82], [80, 42]], ['line', [80, 42], [70, 44]]] },
      { hip: [45, 50], t: 175, l: [-20, -10], l2: [20, 0], a: [-25, -10], a2: [30, 80], props: [['pad', [10, 90], [86, 82]], ['line', [84, 82], [80, 42]], ['line', [80, 42], [70, 44]]] },
    ],
    bike: [
      { hip: [40, 52], t: 150, l: [89, -12], l2: [42, 7], a: [75, 48], props: [['line', [40, 55], [50, 80]], ['pad', [34, 54], [46, 54]], ['line', [50, 80], [68, 48]], ['line', [68, 48], [74, 44]], ['circle', [72, 80], 9], ['circle', [55, 78], 7], ['line', [50, 80], [36, 92]], ['line', [50, 80], [84, 92]]] },
      { hip: [40, 52], t: 150, l: [42, 7], l2: [89, -12], a: [75, 48], props: [['line', [40, 55], [50, 80]], ['pad', [34, 54], [46, 54]], ['line', [50, 80], [68, 48]], ['line', [68, 48], [74, 44]], ['circle', [72, 80], 9], ['circle', [55, 78], 7], ['line', [50, 80], [36, 92]], ['line', [50, 80], [84, 92]]] },
    ],
    elliptical: [
      { hip: [45, 48], t: 178, l: [15, -5], l2: [-15, -5], a: [70, 40], a2: [40, 20], props: [['line', [15, 90], [80, 90]], ['line', [78, 90], [74, 40]], ['line', 'w', [64, 90]], ['line', 'w2', [58, 90]], ['pad', ['f', -4, 3], ['f', 8, 3]], ['pad', ['f2', -4, 3], ['f2', 8, 3]]] },
      { hip: [45, 48], t: 178, l: [-15, -5], l2: [15, -5], a: [40, 20], a2: [70, 40], props: [['line', [15, 90], [80, 90]], ['line', [78, 90], [74, 40]], ['line', 'w', [64, 90]], ['line', 'w2', [58, 90]], ['pad', ['f', -4, 3], ['f', 8, 3]], ['pad', ['f2', -4, 3], ['f2', 8, 3]]] },
    ],
    rower: [
      { hip: [45, 80], t: 160, l: [124, 48], a: [110, 95], props: [['line', [5, 86], [95, 86]], ['pad', ['p', -6, 3], ['p', 6, 3]], ['pad', [79, 72], [79, 88]], ['circle', [89, 74], 6], ['cable', 'w', [86, 72]], ['handle', 'w']] },
      { hip: [37, 81], t: 200, l: [90, 90], a: [-80, 90], props: [['line', [5, 86], [95, 86]], ['pad', ['p', -6, 3], ['p', 6, 3]], ['pad', [79, 72], [79, 88]], ['circle', [89, 74], 6], ['cable', 'w', [86, 72]], ['handle', 'w']] },
    ],
    home_cardio: [
      S({ l2: [88, 0], a: [40, 110], a2: [-35, 40] }),
      S({ l: [88, 0], l2: [0, 0], foot: undefined, hip: [50, 54], a: [-35, 40], a2: [40, 110] }),
    ],
    stair: [
      { hip: [42, 49], t: 175, l: [45, -15], l2: [-8, 0], a: [70, 60], props: [['poly', [[18, 92], [18, 87], [40, 87], [40, 81], [60, 81], [60, 75], [82, 75], [82, 92]]], ['line', [60, 40], [88, 40]], ['line', [88, 40], [88, 75]]] },
      { hip: [48, 43], t: 175, l: [4, 4], l2: [46, 10], a: [60, 50], props: [['poly', [[18, 92], [18, 87], [40, 87], [40, 81], [60, 81], [60, 75], [82, 75], [82, 92]]], ['line', [60, 40], [88, 40]], ['line', [88, 40], [88, 75]]] },
    ],
  };

  // 그림 아래 설명 (기본: 시작 자세 / 끝 자세)
  const CAPS = {
    plank: ['① 무릎 대고 자리 잡기', '② 무릎 펴고 일직선 버티기'],
    squat: ['시작: 봉을 등에 메고 섬 (봉 자유)', '끝: 앉기'],
    smith_squat: ['시작: 레일에 묶인 봉을 멤', '끝: 레일 따라 앉기'],
    rear_delt: ['시작: 팔을 앞으로 모음', '끝: 양옆으로 크게 벌림'],
    db_fly: ['시작: 가슴 위로 모음', '끝: 양옆으로 벌려 내림'],
    hip_abduction: ['시작: 무릎 모은 자세', '끝: 바깥으로 벌림'],
    hip_adduction: ['시작: 다리 벌린 자세', '끝: 안쪽으로 모음'],
    side_plank: ['① 무릎 대고 옆으로 버티기', '② 다리 펴고 일직선'],
    situp: ['시작: 무릎 세우고 눕기', '끝: 상체를 무릎 쪽으로'],
    lying_leg_raise: ['시작: 다리 펴고 살짝 들기', '끝: 천장 쪽으로 들어 올림'],
    reverse_crunch: ['시작: 무릎 90도로 들기', '끝: 골반 말아 엉덩이 들기'],
    dead_bug: ['시작: 팔·무릎 들기', '끝: 반대 팔·다리 뻗기'],
    bird_dog: ['시작: 네발 자세', '끝: 반대 팔·다리 뻗기'],
    superman: ['시작: 엎드려 팔 뻗기', '끝: 가슴·다리 살짝 들기'],
    home_cardio: ['무릎 높이 올려 걷기', '반대쪽 무릎'],
    mountain_climber: ['시작: 푸시업 자세', '끝: 무릎을 가슴으로 (번갈아)'],
  };

  // ---------- 계산 ----------
  const dir = a => { const r = a * Math.PI / 180; return [Math.sin(r), Math.cos(r)]; };
  const add = (p, d, len) => [p[0] + d[0] * len, p[1] + d[1] * len];
  const r1 = n => Math.round(n * 10) / 10;

  function solve(q) {
    const l = q.l || [0, 0];
    let hip = q.hip;
    if (q.foot) {
      const a = dir(l[0]), b = dir(l[1]);
      hip = [q.foot[0] - (a[0] + b[0]) * 19, q.foot[1] - (a[1] + b[1]) * 19];
    }
    // 몸통: 엉덩이 → 허리 가운데(c) → 어깨(s). t2 가 있으면 등 위쪽만 그 각도로 굽힘
    const c = add(hip, dir(q.t), 11 * (q.tl || 1));
    const s = add(c, dir(q.t2 !== undefined ? q.t2 : q.t), 11 * (q.tl || 1));
    // 목: nk 만큼 앞으로 숙임(+) / 젖힘(−). 정면 그림은 기울이지 않음
    const na = (q.t2 !== undefined ? q.t2 : q.t) - (q.front ? 0 : (q.nk || 0));
    const P = { p: hip, c, s, na, h: add(s, dir(na), q.hd !== undefined ? q.hd : 9), gz: q.gaze !== undefined ? q.gaze : na - 90 };
    // 정면 그림이면 어깨·골반에 너비를 줌 (몸통 방향에 직각으로)
    const so = q.front ? (q.sw || 5) : 0, ho = q.front ? (q.hw || 3) : 0, sd = dir(q.t - 90);
    P.s1 = add(s, sd, so); P.s2 = add(s, sd, -so);
    P.p1 = add(hip, sd, ho); P.p2 = add(hip, sd, -ho);
    // al·ll: 화면 앞뒤로 향한 팔다리는 짧아 보이므로 길이 비율을 줄 수 있음
    const arm = (ang, k, base, sc) => { if (!ang) return; sc = sc || [1, 1]; P['e' + k] = add(base, dir(ang[0]), 13 * sc[0]); P['w' + k] = add(P['e' + k], dir(ang[1]), 12 * sc[1]); };
    const leg = (ang, k, base, sc) => { if (!ang) return; sc = sc || [1, 1]; P['k' + k] = add(base, dir(ang[0]), 19 * sc[0]); P['f' + k] = add(P['k' + k], dir(ang[1]), 19 * sc[1]); };
    // hand: 어깨에서 손까지 [dx, dy] 를 주면 팔꿈치 각도를 알아서 계산 (elb: 팔꿈치가 향할 방향 [x, y], 기본 아래)
    const reach = (base, hand, elb, L1 = 13, L2 = 12) => {
      const T = [base[0] + hand[0], base[1] + hand[1]], dv = vsub(T, base), d = Math.min(vlen(dv), L1 + L2 - 0.01);
      const ca = Math.max(-1, Math.min(1, (L1 * L1 + d * d - L2 * L2) / (2 * L1 * d))), sa = Math.sqrt(1 - ca * ca), ud = unit(dv), nd = perp(ud);
      const pref = elb || [0, 1], sg = (nd[0] * pref[0] + nd[1] * pref[1]) >= 0 ? 1 : -1;
      const E = at(base, [ud, L1 * ca], [nd, sg * L1 * sa]);
      const ang = v => Math.atan2(v[0], v[1]) * 180 / Math.PI;
      return [ang(vsub(E, base)), ang(vsub(T, E))];
    };
    // hl: 팔 길이 비율(화면 앞뒤로 향한 팔은 짧아 보임) — hand 와 함께 쓸 때
    const HL = q.hl || [1, 1];
    // handAt: 손목 위치를 그림 좌표로 바로 지정 (봉이 발 중앙 위 등 기구 위치에 손을 맞출 때)
    const h1 = q.handAt ? vsub(q.handAt, P.s1) : q.hand, h2 = q.handAt2 ? vsub(q.handAt2, P.s2) : q.hand2;
    const A1 = h1 ? reach(P.s1, h1, q.elb, 13 * HL[0], 12 * HL[1]) : (q.a || [0, 0]);
    const A2 = h2 ? reach(P.s2, h2, q.elb2 || q.elb, 13 * HL[0], 12 * HL[1]) : q.a2;
    arm(A1, '', P.s1, h1 ? HL : q.al); arm(A2, '2', P.s2, h2 ? HL : q.al2);
    leg(l, '', P.p1, q.ll); leg(q.l2, '2', P.p2, q.ll2);
    if (P.w2) P.m = mix(P.w, P.w2, 0.5);   // 두 손 가운데 (봉 가운데)
    return P;
  }

  function pt(P, v) {
    if (typeof v === 'string') return P[v];
    if (v && !Array.isArray(v)) return add(pt(P, v.from || 'p'), dir(v.d), v.r || 10);
    if (typeof v[0] === 'string') { const b = P[v[0]]; return [b[0] + v[1], b[1] + v[2]]; }
    return v;
  }
  let BB = null;   // 지금 그리는 그림이 차지하는 범위 [minX, minY, maxX, maxY]
  const track = (p, r = 0) => { if (BB) { BB[0] = Math.min(BB[0], p[0] - r); BB[1] = Math.min(BB[1], p[1] - r); BB[2] = Math.max(BB[2], p[0] + r); BB[3] = Math.max(BB[3], p[1] + r); } };
  const circ = (cls, c, r) => { track(c, r); return `<circle class="${cls}" cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}"/>`; };
  const xy = p => { track(p); return `${r1(p[0])},${r1(p[1])}`; };
  const pl = (pts, cls) => `<polyline class="${cls}" points="${pts.map(xy).join(' ')}"/>`;

  // 주먹 가운데 (손목에서 아래팔 방향으로 1만큼) — 덤벨·봉·손잡이는 여기에 맞춤
  const angOf2 = v => Math.atan2(v[0], v[1]) * 180 / Math.PI;   // dir() 각도 체계(0 = 아래)
  const fistC = (P, k) => { const w = P['w' + k], e = P['e' + k]; return w && e ? at(w, [unit(vsub(w, e)), 1]) : w; };
  const HP = (P, v) => v === 'w' ? fistC(P, '') : v === 'w2' ? fistC(P, '2') : pt(P, v);
  function prop(P, pr) {
    const [type, ...a] = pr;
    switch (type) {
      case 'top': case 'mid': return prop(P, a[0]);   // ['top', 기구] 몸보다 앞에, ['mid', 기구] 몸통 앞·팔 뒤에 그림
      case 'plate': {   // 바벨을 옆에서(봉 끝 방향으로) 본 모습: 반투명 원판 + 봉 끝(손 안)
        const c = HP(P, a[0]), r = a[1] || 8;
        return circ('fig-plate-disc', c, r) + circ('fig-plate-disc', c, r * 0.35) + circ('fig-metal', c, 1.05) + circ('fig-metal-end', c, 0.45);
      }
      case 'dbe': {   // 덤벨을 끝에서 본 모습 (축이 화면 앞뒤): 둥근 원판 + 손잡이 끝
        const c = HP(P, a[0]);
        return circ('fig-plate', c, a[1] || 2.8) + circ('fig-metal', c, 0.9);
      }
      case 'gripbar': {   // 손잡이 봉(랫풀다운 봉·케이블 봉·EZ바 등): 두 주먹을 지나 양쪽으로 a[0] 만큼 더
        const h1 = HP(P, 'w'), h2 = HP(P, 'w2'), u = unit(vsub(h1, h2)), n = perp(u), ext = a[0] || 5;
        const A = at(h2, [u, -ext]), B = at(h1, [u, ext]);
        return `<polygon class="fig-metal" points="${[at(A, [n, 0.55]), at(B, [n, 0.55]), at(B, [n, -0.55]), at(A, [n, -0.55])].map(xy).join(' ')}"/>`;
      }
      case 'barbell': {   // 정면 바벨: 두 손을 지나는 긴 봉(2.2m 비율) + 큰 원판. a[0]==='behind' 면 몸 뒤(목 뒤에 멘 봉)
        const h1 = HP(P, 'w'), h2 = HP(P, 'w2');
        const c = mix(h1, h2, 0.5), u = unit(vsub(h1, h2)), n = perp(u);
        const box = (cc, du, dn, cls) => `<polygon class="${cls}" points="${[at(cc, [u, -du], [n, dn]), at(cc, [u, du], [n, dn]), at(cc, [u, du], [n, -dn]), at(cc, [u, -du], [n, -dn])].map(xy).join(' ')}"/>`;
        const out = [box(c, 40, 0.55, 'fig-metal')];
        [1, -1].forEach(k => {
          out.push(box(at(c, [u, k * 27.4]), 0.5, 1.7, 'fig-metal'));     // 칼라 안쪽
          out.push(box(at(c, [u, k * 29.1]), 1, 9.4, 'fig-plate'));       // 큰 원판
          out.push(box(at(c, [u, k * 31.2]), 0.8, 7.2, 'fig-plate'));     // 작은 원판
          out.push(box(at(c, [u, k * 32.7]), 0.5, 1.6, 'fig-metal'));     // 칼라
        });
        return out.join('');
      }
      case 'db': {   // 덤벨을 옆에서 본 모습 (축이 화면 가로): 손잡이 + 양쪽 원판. a[1]: 기울기(도)
        const c = HP(P, a[0]), out = [];
        const k = a[0] === 'w2' ? '2' : a[0] === 'w' ? '' : null;
        let tilt = a[1];
        if (k !== null && P['e' + k] && typeof tilt !== 'number') {
          const fa = angOf2(vsub(P['w' + k], P['e' + k]));
          tilt = tilt === 'par' ? fa - 90 : fa;
        }
        if (tilt) {
          const u = dir(tilt + 90), n = perp(u);
          const box = (cc, du, dn, cls) => `<polygon class="${cls}" points="${[at(cc, [u, -du], [n, dn]), at(cc, [u, du], [n, dn]), at(cc, [u, du], [n, -dn]), at(cc, [u, -du], [n, -dn])].map(xy).join(' ')}"/>`;
          return box(c, 5, 0.6, 'fig-metal') + box(at(c, [u, 4]), 1, 2.9, 'fig-plate') + box(at(c, [u, -4]), 1, 2.9, 'fig-plate');
        }
        track(c, 6);
        out.push(`<rect class="fig-metal" x="${r1(c[0] - 4.2)}" y="${r1(c[1] - 0.6)}" width="8.4" height="1.2" rx=".4"/>`);
        [-1, 1].forEach(k => { const x = c[0] + k * 3.4; out.push(`<rect class="fig-plate" x="${r1(x - 0.9)}" y="${r1(c[1] - 2.7)}" width="1.8" height="5.4" rx=".6"/>`); });
        return out.join('');
      }
      case 'handle': { const c = HP(P, a[0]); return circ('fig-handle', c, 1.6); }
      case 'roller': { const c = pt(P, a[0]); return circ('fig-fill', c, 3.6); }
      case 'pad': return pl([pt(P, a[0]), pt(P, a[1])], 'fig-pad');
      case 'padf': return pl([pt(P, a[0]), pt(P, a[1])], 'fig-pad front');
      case 'line': return pl([pt(P, a[0]), pt(P, a[1])], 'fig-prop');
      case 'rail': { const c = HP(P, a[0]); return pl([[c[0], a[1]], [c[0], a[2]]], 'fig-prop'); }   // ['rail', 점, y1, y2] 그 점을 지나는 세로 레일
      case 'thick': return pl([pt(P, a[0]), pt(P, a[1])], 'fig-prop thick');
      case 'cable': return pl([pt(P, a[0]), pt(P, a[1])], 'fig-cable');
      case 'circle': { const c = pt(P, a[0]); return circ('fig-prop', c, a[1]); }
      case 'poly': return pl(a[0].map(v => pt(P, v)), 'fig-prop');
      case 'arrow': {
        const p1 = pt(P, a[0]), p2 = pt(P, a[1]);
        const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0]);
        const h = (d) => [p2[0] - 4 * Math.cos(ang + d), p2[1] - 4 * Math.sin(ang + d)];
        return pl([p1, p2], 'fig-arrow') + pl([h(0.5), p2, h(-0.5)], 'fig-arrow');
      }
      case 'rect': { const c = pt(P, a[0]), [w, h] = a[1]; track(c); track([c[0] + w, c[1] + h]); return `<rect class="${a[2] || 'fig-padfill'}" x="${r1(c[0])}" y="${r1(c[1])}" width="${w}" height="${h}" rx="${a[3] || 2}"/>`; }
      case 'bar': {   // 바벨을 위·정면에서 본 모습: 봉 + 양 끝 원판
        const p1 = pt(P, a[0]), p2 = pt(P, a[1]), u = unit(vsub(p2, p1)), n = perp(u), Lb = vlen(vsub(p2, p1));
        const box = (c, du, dn, cls) => `<polygon class="${cls}" points="${[at(c, [u, -du], [n, dn]), at(c, [u, du], [n, dn]), at(c, [u, du], [n, -dn]), at(c, [u, -du], [n, -dn])].map(xy).join(' ')}"/>`;
        const out = [box(mix(p1, p2, 0.5), Lb / 2 + 3, 0.55, 'fig-metal fig-bar')];
        [[p1, -1], [p2, 1]].forEach(([e, k]) => {
          out.push(box(at(e, [u, -k * 1.2]), 0.45, 1.3, 'fig-metal'));        // 칼라
          out.push(box(at(e, [u, k * 0.6]), 0.75, 3.2, 'fig-plate'));         // 원판(작게)
        });
        return out.join('');
      }
      case 'dbt': {   // 덤벨을 끝에서 본 모습 (손에 쥔 방향 a[1] 각도)
        const c = HP(P, a[0]), u = dir(a[1] || 0), n = perp(u);
        return `<polygon class="fig-metal" points="${[at(c, [u, -3], [n, 0.55]), at(c, [u, 3], [n, 0.55]), at(c, [u, 3], [n, -0.55]), at(c, [u, -3], [n, -0.55])].map(xy).join(' ')}"/>`
          + [-1, 1].map(k => { const e = at(c, [u, k * 3.6]); return `<polygon class="fig-plate" points="${[at(e, [u, -0.9], [n, 2.6]), at(e, [u, 0.9], [n, 2.6]), at(e, [u, 0.9], [n, -2.6]), at(e, [u, -0.9], [n, -2.6])].map(xy).join(' ')}"/>`; }).join('');
      }
      case 'bench': { const [x1, x2, y] = a; return pl([[x1, y], [x2, y]], 'fig-pad') + pl([[x1 + 3, y], [x1 + 3, 92]], 'fig-prop') + pl([[x2 - 3, y], [x2 - 3, 92]], 'fig-prop'); }
    }
    return '';
  }
  const FRONT_PROPS = ['top', 'plate', 'db', 'dbe', 'handle', 'roller', 'arrow', 'padf', 'bar', 'dbt', 'thick'];
  // 손에 쥔 바벨(정면)은 몸 위·팔 아래에 그려서 주먹이 봉을 감싸 보이게
  const MID_PROPS = ['barbell', 'gripbar', 'mid'];
  // 설명 표시(각도·기준선·말풍선)는 맨 위에 그림
  const MARKS = ['ang', 'guide', 'bad', 'note', 'gaze', 'spot', 'rline'];
  const textW = t => [...String(t)].reduce((w, ch) => w + (ch.charCodeAt(0) > 0x2000 ? 1 : 0.58), 0) * 3.8;
  function label(c, t, cls = 'fg-txt', anchor = 'middle') {
    const w = textW(t), x0 = anchor === 'start' ? c[0] : anchor === 'end' ? c[0] - w : c[0] - w / 2;
    track([x0 - 0.8, c[1] - 2.2]); track([x0 + w + 0.8, c[1] + 2.2]);
    return `<text class="${cls}" x="${r1(c[0])}" y="${r1(c[1])}" text-anchor="${anchor}" dominant-baseline="central">${t}</text>`;
  }
  function mark(P, pr) {
    const [type, ...a] = pr;
    switch (type) {
      case 'ang': {   // ['ang', 꼭짓점, 점A, 점B, 글(없으면 각도), 반지름, 글 거리]
        const R = v => (v && !Array.isArray(v) && typeof v === 'object') ? Object.assign({ from: a[0] }, v) : v;
        const V = pt(P, a[0]), A = pt(P, R(a[1])), B = pt(P, R(a[2])), r = a[4] || 5.5;
        const u1 = unit(vsub(A, V)), u2 = unit(vsub(B, V));
        const deg = Math.round(Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))) * 180 / Math.PI);
        const sweep = u1[0] * u2[1] - u1[1] * u2[0] > 0 ? 1 : 0;
        const e1 = at(V, [u1, r]), e2 = at(V, [u2, r]);
        let bis = unit([u1[0] + u2[0], u1[1] + u2[1]]); if (Math.abs(u1[0] + u2[0]) + Math.abs(u1[1] + u2[1]) < 1e-3) bis = perp(u1);
        const out = [];
        [a[1], a[2]].forEach(ref => { if (ref && !Array.isArray(ref) && typeof ref === 'object') out.push(pl([V, pt(P, Object.assign({}, ref, { from: a[0], r: r + 4 }))], 'fg-ref')); });
        out.push(`<path class="fg-ang" d="M${xy(e1)} A${r} ${r} 0 0 ${sweep} ${xy(e2)}"/>`);
        const txt = (a[3] || '{d}°').replace('{d}', deg);
        out.push(label(at(V, [bis, r + (a[5] || 4.2)]), txt, 'fg-txt fg-angt'));
        return out.join('');
      }
      case 'gaze': {   // ['gaze', '글', 길이] 눈에서 시선 방향으로 점선
        const e = at(P.h, [dir(P.na - 90), 3.1], [dir(P.na), 0.6]), d = dir(P.gz), L = a[1] || 14, end = at(e, [d, L]);
        return pl([e, end], 'fg-gaze') + (a[0] ? label(at(end, [d, 1.5], [[0, 1], 2.6]), a[0], 'fg-txt fg-gazet', d[0] < -0.3 ? 'end' : d[0] > 0.3 ? 'start' : 'middle') : '');
      }
      case 'guide': { const p1 = pt(P, a[0]); return pl([p1, a[1] === 'ground' ? [p1[0], GROUND] : pt(P, a[1])], 'fg-guide'); }
      case 'spot': return circ(`fg-spot ${a[2] || 'bad'}`, pt(P, a[0]), a[1] || 3);   // ['spot', 점, 반지름, 'bad'|'good'] 문제·확인 지점 동그라미
      case 'rline': return pl([pt(P, a[0]), pt(P, a[1])], 'fg-bad');               // ['rline', 점, 점] 빨간 기준선 (✕ 없이)
      case 'bad': { const p1 = pt(P, a[0]), p2 = pt(P, a[1]); return pl([p1, p2], 'fg-bad') + label(at(p2, [unit(vsub(p2, p1)), 2.6]), '✕', 'fg-txt fg-badt'); }
      case 'note': {  // ['note', 가리킬 점, 글, [dx, dy], 'good'|'bad']
        const c = pt(P, a[0]), d = a[2] || [0, -8], t = at(c, [d, 1]);
        const anchor = d[0] > 2 ? 'start' : d[0] < -2 ? 'end' : 'middle';
        const cls = a[3] === 'bad' ? 'fg-txt fg-badt' : a[3] === 'good' ? 'fg-txt fg-goodt' : 'fg-txt';
        return pl([c, at(c, [d, 0.78])], 'fg-lead') + circ('fg-dot', c, 0.7) + label(at(t, [[Math.sign(d[0]), 0], anchor === 'middle' ? 0 : 0.6]), a[1], cls, anchor);
      }
    }
    return '';
  }

  // ---------- 사람 그리기: 두께 있는 몸 + 옷(티셔츠·반바지)·피부·신발·머리카락 ----------
  //  뼈대(관절 위치)는 solve()가 정하고, 여기서는 그 위에 살을 붙임
  const vsub = (a, b) => [a[0] - b[0], a[1] - b[1]];
  const vlen = v => Math.hypot(v[0], v[1]) || 1;
  const unit = v => { const l = vlen(v); return [v[0] / l, v[1] / l]; };
  const perp = v => [-v[1], v[0]];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k];
  const at = (p, ...vs) => vs.reduce((o, [v, k]) => [o[0] + v[0] * k, o[1] + v[1] * k], p);
  // 두께가 점점 변하는 팔다리 마디 (끝은 둥글게)
  function limb(a, b, ra, rb, cls) {
    const n = perp(unit(vsub(b, a)));
    const pts = [at(a, [n, ra]), at(b, [n, rb]), at(b, [n, -rb]), at(a, [n, -ra])];
    return `<polygon class="${cls}" points="${pts.map(xy).join(' ')}"/>` + circ(cls, a, ra) + circ(cls, b, rb);
  }
  // 점들을 부드럽게 잇는 닫힌 모양
  function smooth(pts, cls) {
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const n = pts.length;
    let d = `M${xy(m(pts[n - 1], pts[0]))}`;
    for (let i = 0; i < n; i++) d += ` Q${xy(pts[i])} ${xy(m(pts[i], pts[(i + 1) % n]))}`;
    return `<path class="${cls}" d="${d}Z"/>`;
  }
  const TL = 22; // 몸통 길이
  const ellC = (cls, c, ang, rx, ry) => { track(c, Math.max(rx, ry)); return `<ellipse class="${cls}" cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${rx}" ry="${ry}" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})"/>`; };
  const angOf = v => Math.atan2(v[1], v[0]) * 180 / Math.PI;
  const seg = (cls, a, b) => `<line class="${cls}" x1="${r1(a[0])}" y1="${r1(a[1])}" x2="${r1(b[0])}" y2="${r1(b[1])}"/>`;
  // 윤곽선: 같은 모양을 진한 색·굵은 테두리로 먼저 깔고 그 위에 색을 칠함 (부위끼리 겹친 곳에 선이 생김)
  const ol = str => `<g class="fg-outline">${str}</g>${str}`;

  // ---------- 근육 있는 몸: 마디마다 앞·뒤(정면은 바깥·안) 두께 표로 울퉁불퉁한 윤곽 ----------
  // 표: [[마디 위치 0~1, 두께], ...]
  const wAt = (prof, t) => { for (let i = 1; i < prof.length; i++) if (t <= prof[i][0]) { const [t0, w0] = prof[i - 1], [t1, w1] = prof[i]; return w0 + (w1 - w0) * (t - t0) / (t1 - t0 || 1); } return prof[prof.length - 1][1]; };
  function shapeAlong(a, b, nrm, pa, pb, cls, t0 = 0, t1 = 1, plus = 0) {
    const ts = [t0, ...pa.map(x => x[0]).filter(t => t > t0 && t < t1), t1];
    const tb = [t0, ...pb.map(x => x[0]).filter(t => t > t0 && t < t1), t1];
    const pts = ts.map(t => at(mix(a, b, t), [nrm, wAt(pa, t) + plus]));
    tb.slice().reverse().forEach(t => pts.push(at(mix(a, b, t), [nrm, -(wAt(pb, t) + plus)])));
    return smooth(pts, cls);
  }
  // 옆모습에서 마디의 '몸 앞쪽' 방향 (오른쪽을 보고 선 사람 기준)
  const frontOf = (a, b) => { const v = unit(vsub(b, a)); return [v[1], -v[0]]; };
  // 정면에서 마디의 '바깥쪽' 방향 (몸 가운데에서 먼 쪽)
  const outerOf = (a, b, center) => { const v = unit(vsub(b, a)), n = perp(v), m = mix(a, b, 0.5), d = vsub(m, center); return n[0] * d[0] + n[1] * d[1] >= 0 ? n : [-n[0], -n[1]]; };

  // 두께 표 (옆모습: 앞 / 뒤, 정면: 바깥 / 안)
  const PROF = {
    uarmS: [[[0, 2.9], [0.2, 2.7], [0.5, 2.9], [0.85, 2.0], [1, 1.7]], [[0, 3.2], [0.3, 3.0], [0.6, 2.5], [0.9, 1.9], [1, 1.8]]],   // 이두 / 삼두
    farmS: [[[0, 1.8], [0.25, 2.4], [0.6, 1.8], [1, 1.2]], [[0, 1.9], [0.2, 2.1], [0.6, 1.6], [1, 1.2]]],
    uarmF: [[[0, 3.3], [0.15, 3.4], [0.4, 2.6], [0.8, 2.1], [1, 1.8]], [[0, 2.6], [0.35, 2.6], [0.6, 2.3], [0.9, 1.8], [1, 1.7]]],    // 어깨·바깥 / 안
    farmF: [[[0, 2.0], [0.25, 2.4], [0.6, 1.8], [1, 1.2]], [[0, 1.8], [0.3, 2.1], [0.7, 1.5], [1, 1.2]]],
    thighS: [[[0, 4.2], [0.3, 4.3], [0.6, 3.6], [0.9, 2.6], [1, 2.5]], [[0, 4.8], [0.2, 4.3], [0.6, 3.5], [0.9, 2.5], [1, 2.4]]], // 대퇴사두 / 햄스트링
    shinS: [[[0, 2.4], [0.3, 2.1], [0.8, 1.4], [1, 1.3]], [[0, 2.5], [0.2, 3.9], [0.38, 3.8], [0.65, 2.3], [0.88, 1.4], [1, 1.3]]],  // 정강이 / 종아리
    thighF: [[[0, 4.2], [0.3, 4.0], [0.7, 3.0], [1, 2.5]], [[0, 3.8], [0.3, 3.3], [0.7, 2.4], [1, 2.2]]],
    shinF: [[[0, 2.5], [0.25, 3.2], [0.55, 2.4], [0.9, 1.5], [1, 1.4]], [[0, 2.3], [0.3, 3.0], [0.6, 2.2], [0.9, 1.4], [1, 1.35]]],
  };


  // 두 마디(위·아래)를 관절에서 이어 한 덩어리 윤곽으로: 굽힌 안쪽은 접히고 바깥쪽은 둥글게
  //  n1: 위 마디의 '앞'(정면은 바깥) 방향, pa/pb: 위·아래 마디 [앞 두께표, 뒤 두께표]
  //  bump: 관절 바깥쪽 뼈 돌출 [앞쪽, 뒤쪽] (무릎뼈·팔꿈치뼈)
  function jointPts(a, k, b, n1, pa, pb, bump = [0, 0]) {
    const vB = unit(vsub(b, k));
    let n2 = [vB[1], -vB[0]]; if (n2[0] * n1[0] + n2[1] * n1[1] < 0) n2 = [-n2[0], -n2[1]];
    const bis = unit([n1[0] + n2[0], n1[1] + n2[1]]);
    const fold = vB[0] * n1[0] + vB[1] * n1[1];   // >0: 앞쪽으로 접힘(팔꿈치), <0: 뒤쪽으로 접힘(무릎)
    const keys = prof => prof.map(x => x[0]);
    const side = (sg, PA, PB, inner, bp, sc = 1) => {
      const pts = [];
      const cutA = inner ? 1 - Math.min(0.35, 0.12 + Math.abs(fold) * 0.3) : 0.97, cutB = inner ? Math.min(0.35, 0.12 + Math.abs(fold) * 0.3) : 0.03;
      [0, ...keys(PA).filter(t => t > 0 && t < cutA), cutA].forEach(t => pts.push(at(mix(a, k, t), [n1, sg * wAt(PA, t) * sc])));
      const wj = (wAt(PA, 1) + wAt(PB, 0)) / 2;
      pts.push(at(k, [bis, sg * (inner ? wj * 0.92 : wj * 1.06 + bp) * sc]));
      [cutB, ...keys(PB).filter(t => t > cutB && t < 1), 1].forEach(t => pts.push(at(mix(k, b, t), [n2, sg * wAt(PB, t) * sc])));
      return pts;
    };
    const fr = side(1, pa[0], pb[0], fold > 0.05, bump[0]);
    const bk = side(-1, pa[1], pb[1], fold < -0.05, bump[1]);
    const bkIn = side(-1, pa[1], pb[1], fold < -0.05, 0, 0.35);
    const shade = smooth([...bk, ...bkIn.reverse()], 'fg-shade');
    return { pts: [...fr, ...bk.reverse()], n2, shade };
  }

  // 다리: 허벅지 → 무릎 → 정강이·종아리 를 한 덩어리로, 위에 반바지, 아래 신발
  function legShape(hip, k, f, toe, front, center, flat) {
    const out = [];
    const [pt_, ps_] = front ? [PROF.thighF, PROF.shinF] : [PROF.thighS, PROF.shinS];
    const n1 = front ? outerOf(hip, k, center) : frontOf(hip, k);
    const J = jointPts(hip, k, f, n1, pt_, ps_, front ? [0, 0] : [0.6, 0]);
    out.push(smooth(J.pts, 'fg-skin'), J.shade);
    out.push(shapeAlong(hip, k, n1, pt_[0], pt_[1], 'fg-shorts', 0, 0.5, 0.35));   // 반바지 다리 부분
    // 무릎뼈: 살짝 보이는 윤곽선
    {
      const kv = unit(vsub(f, k)), kn = perp(kv), kc = front ? at(k, [kv, -0.3]) : at(k, [n1, 1.5], [kv, 0.2]);
      out.push(`<path class="fg-crease" d="M${xy(at(kc, [kn, -1.1], [kv, -0.6]))} Q${xy(at(kc, [kv, 1.5]))} ${xy(at(kc, [kn, 1.1], [kv, -0.6]))}"/>`);
    }
    {
      const vT = unit(vsub(k, hip)), vS = unit(vsub(f, k)), L1 = vlen(vsub(k, hip)), L2 = vlen(vsub(f, k));
      const n2 = J.n2;
      if (front) {
        out.push(qc(at(hip, [vT, L1 * 0.62], [n1, 2.5]), at(hip, [vT, L1 * 0.85], [n1, 2.2]), at(k, [vT, -1.4], [n1, 0.9])));       // 바깥 허벅지
        out.push(qc(at(hip, [vT, L1 * 0.62], [n1, -2.2]), at(k, [vT, -1.2], [n1, -2.6]), at(k, [vT, -1.3], [n1, -0.6])));         // 안쪽 눈물방울 근육
        out.push(qc(at(k, [vS, 2.6], [n2, -1.4]), at(k, [vS, L2 * 0.35], [n2, -2.4]), at(k, [vS, L2 * 0.6], [n2, -1.2])));          // 종아리 안쪽
        out.push(seg('fg-crease', at(k, [vS, L2 * 0.3], [n2, 0.5]), at(k, [vS, L2 * 0.6], [n2, 0.2])));                                  // 정강이뼈
      } else {
        out.push(qc(at(hip, [vT, L1 * 0.55], [n1, 1.6]), at(hip, [vT, L1 * 0.8], [n1, 0.8]), at(k, [vT, -1.6], [n1, 1.6])));        // 허벅지 앞
        out.push(qc(at(hip, [vT, L1 * 0.6], [n1, -2.2]), at(hip, [vT, L1 * 0.85], [n1, -1.4]), at(k, [vT, -0.6], [n1, -1.8])));   // 햄스트링
        out.push(qc(at(k, [vS, 2.4], [n2, -1.6]), at(k, [vS, L2 * 0.38], [n2, -1.2]), at(k, [vS, L2 * 0.62], [n2, -1.6])));         // 종아리
      }
    }
    out.push(shoe(f, k, toe, front, flat));
    return out.join('');
  }
  // 신발: 옆모습은 뒤꿈치·발등·발끝·밑창·끈, 정면은 앞코 모양
  function shoe(f, k, toe, front, flat) {
    if (front && flat) {
      // 정면에서 본 신발: 바닥에 평평하게, 발끝이 밖을 향하면 그쪽으로 조금 더 넓게
      const o = Math.max(-1, Math.min(1, toe[0] || 0)), X = (x, y) => [f[0] + x + o * 0.6 * (y + 0.8), f[1] + y];
      const body = smooth([X(-1.7, -1.1), X(1.7, -1.1), X(2.3, 0.3), X(2.5 + Math.abs(o) * 0.6, 1.2), X(0, 1.5), X(-2.5 - Math.abs(o) * 0.6, 1.2), X(-2.3, 0.3)], 'fg-shoe');
      const sole = smooth([X(-2.6, 1), X(2.6, 1), X(2.6, 1.8), X(-2.6, 1.8)], 'fg-sole');
      const lace = seg('fg-crease', X(-0.8, -0.6), X(0.8, -0.6)) + seg('fg-crease', X(-0.9, 0.1), X(0.9, 0.1)) + seg('fg-crease', X(0, -1), X(0, 0.5));
      return body + sole + lace;
    }
    const u = unit(toe);
    let n = perp(u); if ((k[0] - f[0]) * n[0] + (k[1] - f[1]) * n[1] > 0) n = [-n[0], -n[1]];   // n: 바닥 쪽
    if (front) {   // 누운 모습을 위에서: 발끝 방향으로 (toe 길이를 4보다 크게 주면 까치발처럼 길게)
      const z = vlen(toe) > 4 ? vlen(toe) / 3.1 : 1;
      const body = smooth([at(f, [n, -1.6], [u, -0.6]), at(f, [n, -2.2], [u, 1.6 * z]), at(f, [n, -1.4], [u, 2.9 * z]), at(f, [u, 3.1 * z]), at(f, [n, 1.4], [u, 2.9 * z]), at(f, [n, 2.2], [u, 1.6 * z]), at(f, [n, 1.6], [u, -0.6])], 'fg-shoe');
      return body;
    }
    const P_ = (a, b) => at(f, [u, a], [n, b]);
    const body = smooth([P_(-1.6, -1.3), P_(-2.4, 0.1), P_(-2.2, 1.4), P_(2.5, 1.4), P_(5.5, 1.3), P_(6.5, 0.7), P_(5.7, -0.2), P_(3.5, -0.7), P_(1.5, -1.3), P_(0.5, -1.9)], 'fg-shoe');
    const sole = smooth([P_(-2.4, 1), P_(6.4, 1), P_(6.5, 1.75), P_(-2.3, 1.8)], 'fg-sole');
    const lace = seg('fg-crease', P_(1.3, -1), P_(2, -0.3)) + seg('fg-crease', P_(2.3, -0.8), P_(3, -0.1));
    return body + sole + lace;
  }
  // 팔: 어깨(삼각근) → 이두·삼두 → 팔꿈치 → 아래팔 → 주먹
  function armShape(s, e, w, front, center) {
    const [pu, pf] = front ? [PROF.uarmF, PROF.farmF] : [PROF.uarmS, PROF.farmS];
    const n1 = front ? outerOf(s, e, center) : frontOf(s, e);
    const vA = unit(vsub(e, s));
    const J = jointPts(s, e, w, n1, pu, pf, front ? [0, 0] : [0, 0.45]);
    // 삼각근: 어깨 꼭대기를 둥글게 덮고 목 쪽으로 가늘어짐
    const top = at(s, [vA, -2.2]);
    const pts = J.pts.slice();
    pts.push(at(s, [vA, -0.6], [n1, -2.6]), top, at(s, [vA, -0.6], [n1, 2.4]));
    const u = unit(vsub(w, e)), n = perp(u);
    const fist = ellC('fg-skin', at(w, [u, 1]), angOf(u), 2.2, 1.75) + circ('fg-skin', at(w, [u, 0.4], [n, 1.45]), 0.85)
      + seg('fg-crease', at(w, [u, 1.9], [n, -1]), at(w, [u, 1.9], [n, 1]));
    // 삼각근 아래 경계 (근육 결)
    const delt = qc(at(s, [vA, 1.2], [n1, 2.5]), at(s, [vA, 4.8], [n1, 0.6]), at(s, [vA, 3.8], [n1, -2.4]));
    const vF = unit(vsub(w, e));
    const mus = qc(at(s, [vA, 6.5], [n1, -0.4]), at(e, [vA, -3.5], [n1, 0.2]), at(e, [vA, -2], [n1, -0.5]))   // 이두·삼두 경계
      + qc(at(e, [vF, 1.2], [n1, 1.4]), at(e, [vF, 3.5], [n1, 0.5]), at(e, [vF, 6], [n1, 0.3]));              // 아래팔 근육
    return smooth(pts, 'fg-skin') + J.shade + delt + mus + fist;
  }

  // 몸통 뼈대: 엉덩이 p → 허리 가운데 c → 어깨 s (t2로 등 위쪽을 따로 굽힐 수 있음)
  // k(0~1)와 앞쪽 거리 w로 몸통 위 점을 구함 (k<0 은 엉덩이 아래, k>1 은 목 쪽)
  function spineAt(P, q, k, w, side = 0) {
    const c = P.c, lo = k <= 0.5;
    const A = lo ? P.p : c, B = lo ? c : P.s, kk = lo ? k / 0.5 : (k - 0.5) / 0.5;
    const base = mix(A, B, kk);
    const ang = lo ? q.t : (q.t2 !== undefined ? q.t2 : q.t);
    return at(base, [dir(ang - 90), w], [dir(ang), side]);
  }
  // 곡선 근육선 (a → 조절점 c → b)
  const qc = (a, c, b, cls = 'fg-crease') => `<path class="${cls}" d="M${xy(a)} Q${xy(c)} ${xy(b)}"/>`;

  // 몸통 옆모습 (상의 없음: 가슴·복근·광배 선 + 반바지)
  function torsoSide(P, q) {
    const S = (k, w) => spineAt(P, q, k, w);
    const body = smooth([
      S(0.12, -4.3), S(0.4, -3.7), S(0.66, -4.6), S(0.9, -4.3), S(1.03, -2.6),   // 등: 허리 들어감 → 광배 → 등 위
      S(1.12, -1.6), S(1.12, 1.4), S(1.03, 2.2),                                    // 목 아래 승모근
      S(0.92, 4.7), S(0.76, 5.4), S(0.64, 4.3), S(0.5, 3.8), S(0.35, 3.9), S(0.12, 4.1),   // 앞: 가슴 볼록 → 복근
    ], 'fg-skin');
    const shorts = smooth([S(0.2, -4), S(0.02, -5.4), S(-0.12, -3.6), S(-0.16, 1.4), S(-0.06, 3.8), S(0.1, 4.2), S(0.2, 4.1)], 'fg-shorts');
    const lines = [
      qc(S(0.63, 4.4), S(0.6, 2.4), S(0.74, 0.6)),            // 가슴 아래 경계
      qc(S(0.52, 3.7), S(0.5, 3), S(0.52, 2.5)),              // 복근 마디
      qc(S(0.41, 3.7), S(0.39, 3), S(0.41, 2.5)),
      qc(S(0.3, 3.8), S(0.28, 3.1), S(0.3, 2.6)),
      qc(S(0.56, 1.5), S(0.36, 0.6), S(0.18, 2.4)),           // 옆구리(복사근)
      qc(S(0.86, -2.2), S(0.6, -2), S(0.5, -3.5)),            // 광배근
      qc(S(0.94, 2.9), S(1.0, 1.2), S(1.06, 0.2)),            // 쇄골
    ].join('');
    const shade = smooth([S(0.12, -4.3), S(0.4, -3.7), S(0.66, -4.6), S(0.9, -4.3), S(1.0, -2.8), S(0.95, -2.2), S(0.66, -3), S(0.4, -2.4), S(0.12, -2.8)], 'fg-shade');
    return body + shade + shorts + lines;
  }
  // 몸통 정면 (상의 없음: 쇄골·가슴·복근·복사근 선 + 반바지)
  function torsoFront(P, q) {
    const p = P.p, s = P.s, t = q.t, u = dir(t), sd = dir(t - 90), TL = vlen(vsub(s, p));
    const sq = TL < 15 ? Math.max(0.12, TL / 22) : 1;   // 앞으로 숙이거나 누워서 짧아 보이는 몸통: 세로 무늬도 같은 비율로 줄임
    const A = (du, dw, base = s) => at(base, [u, (base === s ? du < 0 : du > 0) ? du * sq : du], [sd, dw]);
    const side = k => [
      A(3.4, 5.4 * k, p), A(TL * 0.36, 5 * k, p), A(-8.5, 5.9 * k), A(-4.8, 6.7 * k),   // 허리 → 광배로 넓어짐
      A(-2.4, 6.9 * k), A(0.2, 6.6 * k), A(1.2, 4.2 * k), A(2.1, 2.2 * k),             // 겨드랑이 → 어깨 → 승모근 → 목
    ];
    const body = smooth([...side(1), A(2.4, 0), ...side(-1).reverse()], 'fg-skin');
    const sh = k => [A(4.4, 5.6 * k, p), A(0.6, 6.6 * k, p), A(-5.2, 6.7 * k, p), A(-6, 1.4 * k, p)];
    const shorts = smooth([...sh(1), A(-3.6, 0, p), ...sh(-1).reverse()], 'fg-shorts');
    const ab = TL / sq - 4.4;   // 어깨선 → 반바지 허리까지
    const L = [];
    if (q.back) {   // 뒷모습: 날개뼈 · 광배 · 등 가운데 선
      [1, -1].forEach(k => {
        L.push(qc(A(-1.6, 2 * k), A(-5.6, 1.8 * k), A(-7, 4.6 * k)));
        L.push(qc(A(-8.6, 5.2 * k), A(-12, 3.8 * k), A(-ab + 1.2, 1.4 * k)));
      });
      L.push(seg('fg-crease', A(-1, 0), A(-ab + 0.6, 0)));
    } else {
    [1, -1].forEach(k => {
      L.push(qc(A(0.9, 1.3 * k), A(0.2, 3.4 * k), A(0.6, 5.6 * k)));                  // 쇄골
      L.push(qc(A(-6.6, 0.4 * k), A(-8.2, 3.6 * k), A(-4.4, 6.1 * k)));               // 가슴 아래
      L.push(qc(A(-9.4, 5.4 * k), A(-15, 4.6 * k), A(-ab + 0.6, 2.4 * k)));           // 복사근(V라인)
      [0.42, 0.6, 0.78].forEach(r => L.push(qc(A(-ab * r, 0.4 * k), A(-ab * r - 0.5, 1.7 * k), A(-ab * r + 0.2, 2.9 * k))));   // 복근 칸
    });
    L.push(seg('fg-crease', A(-2.2, 0), A(-6.2, 0)));            // 가슴 가운데
    L.push(seg('fg-crease', A(-7.6, 0), A(-ab + 1, 0)));         // 복근 가운데 선
    }
    const shade = [1, -1].map(k => smooth([A(3.4, 5.4 * k, p), A(TL * 0.36, 5 * k, p), A(-8.5, 5.9 * k), A(-4.8, 6.7 * k), A(-5.4, 5.4 * k), A(-9.5, 4.6 * k), A(TL * 0.36, 3.9 * k, p), A(3.4, 4.4 * k, p)], 'fg-shade')).join('');
    return body + shade + shorts + L.join('');
  }
  // 머리: 목 → 머리뼈 + 얼굴(턱·코) + 머리카락 + 귀 + 눈(흰자·눈동자: 시선 방향) + 눈썹 + 입
  function headShape(P, q, front, back) {
    const s = P.s, h = P.h, na = P.na, u = dir(na), f = dir(na - 90), R = 4.9;
    const out = [limb(at(s, [u, 0.4]), at(h, [u, -2.6]), 2.3, 2, 'fg-skin')];
    const arc = (a0, a1, rr, c = h) => { const pts = []; for (let a = a0; a <= a1 + 0.1; a += 12) pts.push(at(c, [dir(a), rr])); return pts; };
    const gaze = q.gaze !== undefined ? dir(q.gaze) : f;
    if (back) {
      out.push(circ('fg-skin', h, R));
      out.push(smooth([...arc(na - 115, na + 115, R + 0.4), at(h, [u, -3])], 'fg-hair'));
      return out.join('');
    }
    if (front) {
      [-1, 1].forEach(k => out.push(ellC('fg-skin', at(h, [f, 4.5 * k], [u, -0.4]), angOf(u), 1.7, 1.05)));   // 귀
      const face = smooth([at(h, [u, 4.6]), at(h, [u, 3.2], [f, 4.1]), at(h, [u, -0.8], [f, 4.3]), at(h, [u, -3.5], [f, 3]), at(h, [u, -5.4], [f, 0.9]),
        at(h, [u, -5.4], [f, -0.9]), at(h, [u, -3.5], [f, -3]), at(h, [u, -0.8], [f, -4.3]), at(h, [u, 3.2], [f, -4.1])], 'fg-skin');
      out.push(face);
      out.push(smooth([at(h, [u, 2.2], [f, -4.4]), ...arc(na - 70, na + 70, R + 0.5).reverse(), at(h, [u, 2.2], [f, 4.4]), at(h, [u, 3], [f, 1.5]), at(h, [u, 2.6], [f, -1.8])], 'fg-hair'));
      [[-2.8, 3.6, -1.6, 4.6], [-0.6, 3.4, 0.4, 4.8], [1.4, 3.3, 2.6, 4.5]].forEach(([f0, u0, f1, u1]) => out.push(seg('fg-hairline', at(h, [f, f0], [u, u0]), at(h, [f, f1], [u, u1]))));
      const look = [gaze[0] * 0.35, gaze[1] * 0.35];
      [-1, 1].forEach(k => {
        const e = at(h, [f, 1.8 * k], [u, 0.2]);
        out.push(ellC('fg-white', e, angOf(f), 0.95, 0.6));
        out.push(`<circle class="fg-eye" cx="${r1(e[0] + (q.gaze !== undefined ? look[0] : 0))}" cy="${r1(e[1] + (q.gaze !== undefined ? look[1] : 0.1))}" r="0.45"/>`);
        out.push(seg('fg-brow', at(e, [u, 1.25], [f, -0.9 * k]), at(e, [u, 1.45], [f, 0.8 * k])));
      });
      out.push(seg('fg-crease', at(h, [u, -0.2]), at(h, [u, -1.6], [f, 0.4])));
      out.push(seg('fg-mouth', at(h, [u, -3], [f, -1]), at(h, [u, -3.1], [f, 1])));
      return out.join('');
    }
    // 옆모습
    out.push(circ('fg-skin', at(h, [f, -0.3], [u, 0.3]), R));
    out.push(smooth([at(h, [f, -2.4], [u, -2.6]), at(h, [f, 0.4], [u, -4.6]), at(h, [f, 2.7], [u, -4.4]), at(h, [f, 3.8], [u, -2.8]), at(h, [f, 4.3], [u, -1.2]),
      at(h, [f, 4.7], [u, -0.4]), at(h, [f, 5.7], [u, -0.2]), at(h, [f, 4.8], [u, 1]), at(h, [f, 4.6], [u, 2.2]), at(h, [f, 2], [u, 3])], 'fg-skin'));   // 턱·입·코·이마
    out.push(smooth([at(h, [f, 3.7], [u, 3.1]), ...arc(na - 50, na + 125, R + 0.4, at(h, [f, -0.3], [u, 0.3])), at(h, [f, -3.2], [u, -2.2]), at(h, [f, -1.6], [u, 0.6]), at(h, [f, 1.6], [u, 2.4])], 'fg-hair'));
    [[2.6, 3.6, 0.2, 4.6], [0.6, 3.2, -1.9, 3.9], [-1.4, 2.4, -3.4, 2.4]].forEach(([f0, u0, f1, u1]) => out.push(seg('fg-hairline', at(h, [f, f0], [u, u0]), at(h, [f, f1], [u, u1]))));
    out.push(ellC('fg-skin fg-ear', at(h, [f, -0.8], [u, -0.2]), angOf(u), 1.7, 1.15));
    const e = at(h, [f, 3.1], [u, 0.6]);
    out.push(ellC('fg-white', e, angOf(u), 0.7, 0.55));
    out.push(`<circle class="fg-eye" cx="${r1(e[0] + gaze[0] * 0.3)}" cy="${r1(e[1] + gaze[1] * 0.3)}" r="0.42"/>`);
    out.push(seg('fg-brow', at(e, [u, 1.3], [f, -0.8]), at(e, [u, 1.45], [f, 0.9])));
    out.push(seg('fg-mouth', at(h, [f, 3.9], [u, -2.6]), at(h, [f, 4.5], [u, -2.4])));
    return out.join('');
  }

  // ---------- 자극 근육 색칠 (main 근육을 몸 위에 빨갛게) ----------
  function ell(c, ang, rx, ry) { track(c, Math.max(rx, ry)); return `<ellipse class="fg-mus" cx="${r1(c[0])}" cy="${r1(c[1])}" rx="${rx}" ry="${ry}" transform="rotate(${r1(ang)} ${r1(c[0])} ${r1(c[1])})"/>`; }
  // 팔다리 한쪽 면: side>0 이면 몸 앞쪽(이두·허벅지 앞), <0 이면 뒤쪽(삼두·햄스트링·종아리), 0 이면 가운데
  function limbSide(a, b, ra, rb, side) {
    const v = unit(vsub(b, a)), fr = [v[1], -v[0]], k = side * 0.42;
    const A = at(mix(a, b, 0.12), [fr, ra * k]), B = at(mix(a, b, 0.88), [fr, rb * k]);
    return limb(A, B, ra * 0.62, rb * 0.62, 'fg-mus');
  }
  const TORSO_MUS = ['chest', 'abs', 'obliques', 'lats', 'mid_back', 'lower_back', 'traps', 'glutes'];
  // phase 'torso': 몸통 근육(팔보다 먼저 그림) / 'limb': 팔다리·어깨 근육(팔 위에 그림)
  function muscles(P, q, list, phase) {
    list = (list || []).filter(m => TORSO_MUS.includes(m) === (phase === 'torso'));
    if (!list.length) return '';
    const u = dir(q.t), f = dir(q.t - 90), b = [-f[0], -f[1]], sd = f, axis = Math.atan2(u[1], u[0]) * 180 / Math.PI;
    const TL = vlen(vsub(P.s, P.p)), T = k => at(P.p, [u, TL * k]);
    const out = [], sq = TL < 15 ? Math.max(0.2, TL / 22) : 1;   // 짧아 보이는 몸통이면 근육 칠도 짧게
    const side = !q.front;
    const both = (fn) => { fn(1); if (q.front) fn(-1); };
    list.forEach(m => {
      if (side) switch (m) {
        case 'chest': out.push(ell(at(T(0.78), [f, 3.6]), axis, 4.2, 2.3)); break;
        case 'abs': out.push(ell(at(T(0.36), [f, 3.5]), axis, 5.2, 1.5)); break;
        case 'obliques': out.push(ell(at(T(0.4), [f, 1.5]), axis, 4.5, 1.8)); break;
        case 'lats': out.push(ell(at(T(0.62), [b, 2.6]), axis, 5.6, 2)); break;
        case 'mid_back': out.push(ell(at(T(0.8), [b, 3.2]), axis, 3.4, 1.6)); break;
        case 'lower_back': out.push(ell(at(T(0.28), [b, 3]), axis, 3.6, 1.4)); break;
        case 'traps': out.push(ell(at(P.s, [b, 1.6], [u, 0.6]), axis, 2.4, 1.6)); break;
        case 'glutes': out.push(ell(at(P.p, [b, 3.6], [u, 0.4]), axis, 3.2, 2.4)); break;
        case 'front_delt': out.push(ell(at(P.s1, [f, 1.3]), axis, 2.3, 1.7)); break;
        case 'side_delt': out.push(ell(at(P.s1, [u, -0.4]), axis, 2.6, 2.2)); break;
        case 'rear_delt': out.push(ell(at(P.s1, [b, 1.3]), axis, 2.3, 1.7)); break;
        case 'biceps': out.push(limbSide(P.s1, P.e, 2.2, 1.8, 1)); break;
        case 'triceps': out.push(limbSide(P.s1, P.e, 2.2, 1.8, -1)); break;
        case 'forearm': out.push(limbSide(P.e, P.w, 1.75, 1.35, 0)); break;
        case 'quads': out.push(limbSide(P.p1, P.k, 3.3, 2.6, 1)); break;
        case 'hams': out.push(limbSide(P.p1, P.k, 3.3, 2.6, -1)); break;
        case 'adductors': out.push(limbSide(P.p1, P.k, 3.3, 2.6, 0)); break;
        case 'calves': out.push(limbSide(P.k, P.f, 2.4, 1.6, -1)); break;
      } else switch (m) {   // 정면·뒷면·위에서
        case 'chest': if (!q.back) out.push(ell(T(0.8), axis, r1(2.6 * sq), 6.2)); break;
        case 'abs': if (!q.back) out.push(ell(T(0.4), axis, r1(5.6 * sq), 2.8)); break;
        case 'obliques': if (!q.back) both(k => out.push(ell(at(T(0.4), [sd, 4.4 * k]), axis, r1(4.4 * sq), 1.2))); break;
        case 'lats': both(k => out.push(ell(at(T(0.6), [sd, 4.6 * k]), axis + 8 * k * sq, r1(5.4 * sq), 1.7))); break;
        case 'mid_back': if (q.back) out.push(ell(T(0.74), axis, 3.6, 3.4)); break;
        case 'lower_back': if (q.back) both(k => out.push(ell(at(T(0.22), [sd, 1.6 * k]), axis, 3.4, 1.1))); break;
        case 'traps': both(k => out.push(ell(at(P.s, [sd, 2.6 * k], [u, 0.6]), axis - 90 + 20 * k, 2.6, 1.3))); break;
        case 'glutes': if (q.back) both(k => out.push(ell(at(P.p, [sd, 2.6 * k], [u, -0.6]), axis, 2.6, 2.4))); break;
        case 'front_delt': if (!q.back) both(k => out.push(ell(at(k > 0 ? P.s1 : P.s2, [sd, -0.6 * k]), axis, 2.2, 2))); break;
        case 'side_delt': both(k => out.push(ell(at(k > 0 ? P.s1 : P.s2, [sd, 0.9 * k]), axis, 2.6, 2))); break;
        case 'rear_delt': if (q.back) both(k => out.push(ell(at(k > 0 ? P.s1 : P.s2, [sd, 0.2 * k]), axis, 2.3, 2))); break;
        case 'biceps': if (!q.back) both(k => out.push(limbSide(k > 0 ? P.s1 : P.s2, k > 0 ? P.e : P.e2, 2.2, 1.8, 0))); break;
        case 'triceps': if (q.back) both(k => out.push(limbSide(k > 0 ? P.s1 : P.s2, k > 0 ? P.e : P.e2, 2.2, 1.8, 0))); break;
        case 'forearm': both(k => out.push(limbSide(k > 0 ? P.e : P.e2, k > 0 ? P.w : P.w2, 1.75, 1.35, 0))); break;
        case 'quads': if (!q.back) both(k => P.k2 || k > 0 ? out.push(limbSide(k > 0 ? P.p1 : P.p2, k > 0 ? P.k : P.k2, 3.3, 2.6, 0)) : 0); break;
        case 'hams': if (q.back) both(k => out.push(limbSide(k > 0 ? P.p1 : P.p2, k > 0 ? P.k : P.k2, 3.3, 2.6, 0))); break;
        case 'adductors': both(k => { const a = k > 0 ? P.p1 : P.p2, kn = k > 0 ? P.k : P.k2; if (kn) out.push(limb(at(mix(a, kn, 0.15), [sd, -1.4 * k]), at(mix(a, kn, 0.75), [sd, -1 * k]), 1.6, 1.1, 'fg-mus')); }); break;
        case 'calves': if (q.back) both(k => out.push(limbSide(k > 0 ? P.k : P.k2, k > 0 ? P.f : P.f2, 2.4, 1.6, 0))); break;
      }
    });
    return `<g class="fg-musg">${out.join('')}</g>`;
  }

  // ---------- 아프면 안 되는 곳 (빨간 원): 허리·어깨 관절·목·무릎·손목·팔꿈치 ----------
  function hurt(P, q, list) {
    if (!list || !list.length) return '';
    const u = dir(q.t), f = dir(q.t - 90), b = [-f[0], -f[1]], TLn = vlen(vsub(P.s, P.p));
    const out = [];
    const zone = (c, r) => { track(c, r); out.push(`<circle class="fg-hurt" cx="${r1(c[0])}" cy="${r1(c[1])}" r="${r}"/>`); };
    const sides = fn => { fn(1); if (q.front) fn(-1); };
    list.forEach(z => {
      switch (z) {
        case 'lower_back': if (!q.front) zone(at(P.p, [u, TLn * 0.25], [b, 3.6]), 3); else if (q.back) zone(at(P.p, [u, TLn * 0.25]), 3.2); break;
        case 'shoulder': sides(k => zone(q.front ? at(k > 0 ? P.s1 : P.s2, [u, 0.4]) : at(P.s1, [f, 0.8]), 2.6)); break;
        case 'neck': if (!q.front) zone(at(P.s, [u, 2.8], [b, 1.4]), 2); else sides(k => zone(at(P.s, [u, 1.8], [f, 2.4 * k]), 1.7)); break;
        case 'knee': sides(k => { const kn = k > 0 ? P.k : P.k2; if (kn) zone(kn, 2.8); }); break;
        case 'wrist': sides(k => { const w = k > 0 ? P.w : P.w2; if (w) zone(w, 2.2); }); break;
        case 'elbow': sides(k => { const e = k > 0 ? P.e : P.e2; if (e) zone(e, 2.3); }); break;
      }
    });
    return `<g>${out.join('')}</g>`;
  }

  // opt: { mus: 초록으로 칠할 근육, hurt: 빨간 원으로 표시할 곳, ghost: 잔상으로만(설명·색칠 없이) }
  function draw(q, opt = {}) {
    if (q.raw) return q.raw;
    const P = solve(q);
    const parts = [];
    const props = (q.props || []).filter(p => !MARKS.includes(p[0]));
    const mids = props.filter(p => MID_PROPS.includes(p[0]));
    const midBack = opt.ghost ? '' : mids.filter(p => p[1] === 'behind').map(p => prop(P, p)).join('');
    const midFront = opt.ghost ? '' : mids.filter(p => p[1] !== 'behind').map(p => prop(P, p)).join('');
    if (!opt.ghost) props.filter(p => !FRONT_PROPS.includes(p[0]) && !MID_PROPS.includes(p[0])).forEach(p => parts.push(prop(P, p)));
    parts.push(midBack);
    const fr = !!q.front;
    const toe1 = q.toe || (fr ? [0, 1] : [6, 0]), toe2 = q.toe2 || (fr ? [0, 1] : [6, 0]);
    const ctr = mix(P.p, P.s, 0.5);
    // 정면에서 숙인 자세: 머리가 몸통보다 앞에 있으므로 팔까지 그린 뒤 맨 위에 그림
    const headTop = fr && q.hd !== undefined && q.hd < 7.5 && !q.noGround, head = headShape(P, q, fr, q.back);
    const torso = (fr ? torsoFront(P, q) : torsoSide(P, q)) + (headTop ? '' : head);
    const arm1 = () => ol(armShape(P.s1, P.e, P.w, fr, ctr)), arm2 = () => P.e2 ? ol(armShape(P.s2, P.e2, P.w2, fr, ctr)) : '';
    if (fr) {
      // 정면: 팔은 몸통 뒤에서 나오게(어깨가 소매 속으로), 다리·몸통·머리는 한 덩어리 윤곽선(가랑이·엉덩이 이음매 없음)
      //       누운 모습을 위에서 볼 때처럼 팔이 몸 앞(카메라 쪽)에 있으면 armsFront
      if (!q.armsFront) parts.push(arm2(), arm1());
      const flat = !q.noGround;
      const delt = (sh, e) => { if (!e) return ''; const v = unit(vsub(e, sh)); return limb(at(sh, [v, -0.4]), at(sh, [v, 3]), 3.2, 2.6, 'fg-skin'); };
      const legs = (P.k2 ? legShape(P.p2, P.k2, P.f2, toe2, true, P.p, flat) : '') + legShape(P.p1, P.k, P.f, toe1, true, P.p, flat);
      const upper = torso + (q.armsFront ? '' : delt(P.s1, P.e) + delt(P.s2, P.e2));
      if (q.legsFront) parts.push(ol(upper), ol(legs)); else parts.push(ol(legs + upper));   // legsFront: 다리를 카메라 쪽으로 뻗은 자세
      if (opt.mus) parts.push(muscles(P, q, opt.mus, 'torso'));
      parts.push(midFront);
      if (q.armsFront) parts.push(arm2(), arm1());
      if (headTop) parts.push(ol(head));
    } else {
      // 옆: 뒤쪽 다리·팔은 어둡게 따로, 앞쪽 다리는 몸통과 한 덩어리 윤곽선
      if (P.k2) parts.push(`<g class="fg-far">${ol(legShape(P.p2, P.k2, P.f2, toe2, false, P.p))}</g>`);
      if (P.e2) parts.push(`<g class="fg-far">${arm2()}</g>`);
      parts.push(ol(torso + legShape(P.p1, P.k, P.f, toe1, false, P.p)));
      if (opt.mus) parts.push(muscles(P, q, opt.mus, 'torso'));
      parts.push(midFront);
      parts.push(arm1());
    }
    if (opt.mus) parts.push(muscles(P, q, opt.mus, 'limb'));
    if (opt.hurt) parts.push(hurt(P, q, opt.hurt));
    if (opt.ghost) return `<g class="fg-ghost">${parts.join('')}</g>`;
    props.filter(p => FRONT_PROPS.includes(p[0])).forEach(p => parts.push(prop(P, p)));
    (q.props || []).filter(p => MARKS.includes(p[0])).forEach(p => parts.push(mark(P, p)));
    return parts.join('');
  }

  // ---------- 중간 동작: 시작·끝 자세의 관절 각도를 반씩 섞어서 만듦 ----------
  const lerp = (a, b, k) => a + (b - a) * k;
  const lerpAng = (a, b, k) => { let d = ((b - a) % 360 + 540) % 360 - 180; return a + d * k; };
  const lerpPair = (A, B, k, f) => (A && B ? [f(A[0], B[0], k), f(A[1], B[1], k)] : (A || B));
  function between(A, B, k = 0.5) {
    if (!A || !B || A.raw || B.raw) return null;
    const PA = solve(A), PB = solve(B);
    const o = Object.assign({}, A);
    delete o.foot;
    o.hip = [lerp(PA.p[0], PB.p[0], k), lerp(PA.p[1], PB.p[1], k)];
    o.t = lerpAng(A.t, B.t, k);
    o.a = lerpPair(A.a || [0, 0], B.a || [0, 0], k, lerpAng);
    o.l = lerpPair(A.l || [0, 0], B.l || [0, 0], k, lerpAng);
    o.a2 = A.a2 && B.a2 ? lerpPair(A.a2, B.a2, k, lerpAng) : A.a2;
    o.l2 = A.l2 && B.l2 ? lerpPair(A.l2, B.l2, k, lerpAng) : A.l2;
    o.toe = lerpPair(A.toe || [6, 0], B.toe || [6, 0], k, lerp);
    if (A.toe2 || B.toe2) o.toe2 = lerpPair(A.toe2 || [6, 0], B.toe2 || [6, 0], k, lerp);
    o.zoom = lerp(A.zoom || 1, B.zoom || 1, k);
    o.props = (A.props || []).filter(p => p[0] !== 'arrow');
    return o;
  }
  // 버티는 운동(자세 단계가 아니라 쉬운 자세 → 정식 자세)은 중간을 만들지 않음
  const NO_MID = ['plank', 'side_plank'];
  function frames(id) {
    const ps = POSES[id]; if (!ps) return [];
    if (ps.length >= 3 || NO_MID.includes(id)) return ps;
    const m = between(ps[0], ps[1]);
    return m ? [ps[0], m, ps[1]] : ps;
  }

  // 한 운동의 모든 단계를 그린 뒤, 사람·기구가 있는 곳만 정사각형으로 잘라 크게 보여 줌 (단계끼리 같은 틀 → 움직임이 잘 보임)
  const GROUND = 93.5;
  function render(id) {
    const fs = frames(id);
    BB = [Infinity, Infinity, -Infinity, -Infinity];
    const bodies = fs.map(q => draw(q));
    const box = BB; BB = null;
    const ground = fs.some(q => !q.raw && !q.noGround);
    if (fs.some(q => q.raw) || !isFinite(box[0])) return { fs, bodies, vb: [0, 0, 100, 100], ground: false };
    const pad = 4;
    const w = box[2] - box[0], bottom = ground ? GROUND + 2.5 : box[3] + pad;
    const h = bottom - (box[1] - pad);
    // 가로:세로는 1.6:1(옆으로 긴 자세) ~ 1:1.25(서 있는 자세) 사이로
    let W = Math.max(w + pad * 2, 40), H = Math.max(h, 40);
    if (W / H > 1.6) H = W / 1.6;
    if (H / W > 1.25) W = H / 1.25;
    const x = (box[0] + box[2]) / 2 - W / 2;
    const y = ground ? bottom - H : (box[1] + box[3]) / 2 - H / 2;
    return { fs, bodies, vb: [x, y, W, H].map(r1), ground };
  }
  function svgOf(R, i, label) {
    if (!R.bodies[i]) return '';
    const [x, y, w] = R.vb;
    const g = R.ground && !R.fs[i].noGround ? `<line class="fig-ground" x1="${x}" y1="${GROUND}" x2="${r1(x + w)}" y2="${GROUND}"/>` : '';
    return `<svg viewBox="${R.vb.join(' ')}" role="img" aria-label="${label || ''}">${g}${R.bodies[i]}</svg>`;
  }
  function svg(id, idx, label) { return svgOf(render(id), idx, label); }

  // 동작 단계를 나란히 (보통 시작 → 중간 → 끝 3단계)
  function pair(id) {
    if (!POSES[id]) return '<div class="empty small">그림 준비 중</div>';
    const name = (typeof EX !== 'undefined' && EX[id]) ? EX[id].name : id;
    const R = render(id), fs = R.fs;
    const c = CAPS[id] || ['시작 자세', '끝 자세'];
    const caps = fs.length === 3 ? (c.length >= 3 ? c : [c[0], '중간 동작', c[1]]) : c;
    const num = ['①', '②', '③'];
    return `<div class="figs${fs.length === 3 ? ' three' : ''}">${fs.map((q, i) => `
      <div class="fig">${svgOf(R, i, name + ' ' + caps[i])}<div class="cap">${fs.length === 3 && !/^[①②③]/.test(caps[i]) ? num[i] + ' ' : ''}${caps[i]}</div></div>`).join('')}
    </div>`;
  }

  // ---------- 자세 해설: 옆·정면(또는 위)에서 본 이완·수축 자세 + 각도·기준선 + 방법·주의 ----------
  const HURT_NAME = { lower_back: '허리', shoulder: '어깨 관절(앞·안쪽)', neck: '목·목 뒤', knee: '무릎', wrist: '손목', elbow: '팔꿈치' };
  const hasGuide = id => typeof GUIDE !== 'undefined' && !!GUIDE[id];
  function guideView(id, v, mus, isFront) {
    BB = [Infinity, Infinity, -Infinity, -Infinity];
    const ghost = v.ghost !== undefined ? v.ghost : !isFront;   // 잔상은 옆모습에만 (정면은 지정할 때만)
    // 빨간 원은 그 그림에서 잘 보이는 곳만 (v: 'side' 기본 | 'front' | 'both' | 'none' 글로만)
    const G = GUIDE[id], hurtZ = (G.bad || []).filter(x => { const w = x.v || 'side'; return w === 'both' || w === (isFront ? 'front' : 'side'); }).map(x => x.z);
    const bodies = [draw(v.rel, { mus, hurt: hurtZ }), (ghost ? draw(v.rel, { ghost: true }) : '') + draw(v.con, { mus, hurt: hurtZ })];
    const box = BB; BB = null;
    const ground = !v.rel.noGround;
    const pad = 3.5;
    const bottom = ground ? Math.max(GROUND + 2, box[3] + 1) : box[3] + pad;
    let W = Math.max(box[2] - box[0] + pad * 2, 44), H = Math.max(bottom - (box[1] - pad), 44);
    if (W / H > 1.5) H = W / 1.5;
    if (H / W > 1.3) W = H / 1.3;
    const x = (box[0] + box[2]) / 2 - W / 2, y = ground ? bottom - H : (box[1] + box[3]) / 2 - H / 2;
    const vb = [x, y, W, H].map(r1);
    const g = ground ? `<line class="fig-ground" x1="${vb[0]}" y1="${GROUND}" x2="${r1(x + W)}" y2="${GROUND}"/>` : '';
    return bodies.map(b => `<svg viewBox="${vb.join(' ')}" role="img">${g}${b}</svg>`);
  }
  // 자세 교정: 잘못된 자세(회색 + 빨간 원) → 바른 자세(색 + 설명), 두 그림은 같은 크기로 자름
  function fixView(F) {
    BB = [Infinity, Infinity, -Infinity, -Infinity];
    const one = (q, wrong) => {
      const body = draw(Object.assign({}, q, { props: (q.props || []).filter(p => !MARKS.includes(p[0])) }));
      const P = solve(q), marks = (q.props || []).filter(p => MARKS.includes(p[0])).map(p => mark(P, p)).join('');
      return (wrong ? `<g class="fg-wrong">${body}</g>` : body) + marks;
    };
    const bodies = [one(F.wrong, true), one(F.right, false)];
    const box = BB; BB = null;
    const ground = !F.right.noGround, pad = 3;
    const bottom = ground ? Math.max(GROUND + 2, box[3] + 1) : box[3] + pad;
    let W = box[2] - box[0] + pad * 2, H = bottom - (box[1] - pad);
    if (H / W > 1.6) W = H / 1.6;
    const x = (box[0] + box[2]) / 2 - W / 2, y = ground ? bottom - H : (box[1] + box[3]) / 2 - H / 2;
    const vb = [x, y, W, H].map(r1);
    const g = ground ? `<line class="fig-ground" x1="${vb[0]}" y1="${GROUND}" x2="${r1(x + W)}" y2="${GROUND}"/>` : '';
    return bodies.map(b => `<svg viewBox="${vb.join(' ')}" role="img">${g}${b}</svg>`);
  }
  // ---------- 운동 사진 (free-exercise-db, 퍼블릭 도메인) ----------
  const hasPhoto = id => typeof PHOTOS !== 'undefined' && !!PHOTOS[id];
  // GUIDE 항목 중 auto: 기본 자세 그림(POSES)의 시작·끝 자세에 덮어쓸 값(o)과 표시(props)만 적은 것을 완성함
  const MK_ALL = MARKS.concat(['arrow']);
  // 옆모습 자세(관절 위치)를 그대로 정면 또는 위에서 본 자세로 바꿈 → 옆·정면 그림의 높이와 깊이가 서로 맞음
  //  o.ab: 팔 [위팔, 아래팔]을 옆으로 벌린 각도(+ 바깥, − 안쪽), o.st: 다리 [허벅지, 정강이], ab2·st2: 화면 왼쪽(옆모습의 앞쪽 팔다리)만 다를 때
  function project(sideQ, o, top) {
    const P = solve(sideQ), R = Math.PI / 180;
    const down = top ? P.s[0] > P.p[0] : false;   // 위에서 볼 때 머리가 오른쪽
    const seg2 = (a, b, len, phi, sg) => {
      let vx = (b[0] - a[0]) / len, vy = (b[1] - a[1]) / len, lat;
      const m = Math.hypot(vx, vy) || 1e-6;
      if (phi === undefined) lat = Math.sqrt(Math.max(0, 1 - m * m));
      else { lat = Math.sin(phi * R); vx *= Math.cos(phi * R) / m; vy *= Math.cos(phi * R) / m; }
      const v = top ? [vx, (down ? 1 : -1) * sg * lat] : [sg * lat, vy];
      return [Math.atan2(v[0], v[1]) / R, Math.max(0.06, Math.hypot(v[0], v[1]))];
    };
    const pairOf = (p0, p1, p2, L1, L2, ph, sg) => { const A = seg2(p0, p1, L1, ph && ph[0], sg), B = seg2(p1, p2, L2, ph && ph[1], sg); return [[A[0], B[0]], [A[1], B[1]]]; };
    const ab = o.ab || [6, 0], st = o.st || [4, 0], far = (n, k) => P[n + '2'] && k ? P[n + '2'] : P[n];
    // 옆모습에서 앞쪽(가까운 쪽) 팔다리 = 정면 그림의 왼쪽. 위에서 볼 때는 아래쪽
    const [k1, k2] = down ? [0, 1] : [1, 0];
    const arm = (k, ph, sg) => pairOf(P.s, far('e', k), far('w', k), 13, 12, ph, sg);
    const leg = (k, ph, sg) => pairOf(P.p, far('k', k), far('f', k), 19, 19, ph, sg);
    const [a, al] = arm(k1, ab, 1), [a2, al2] = arm(k2, o.ab2 || ab, -1), [l, ll] = leg(k1, st, 1), [l2, ll2] = leg(k2, o.st2 || st, -1);
    let len = P.s[top ? 0 : 1] - P.p[top ? 0 : 1];
    const ax = top ? 0 : 1, flatBody = !top && len > -2.6 && len < 8;   // 몸통이 거의 수평(엎드림·누움): 어깨 높이를 맞추고 아주 짧게
    if (flatBody) len = -2.64;
    const hd = P.h[ax] - P.s[ax], sg = Math.sign(len) || -1;
    const q = { front: true, a, al, a2, al2, l, ll, l2, ll2, tl: Math.max(0.12, Math.abs(len) / 22), hd: hd * sg, hip: top ? [P.p[0], 60] : [50, flatBody ? P.s[1] + 2.64 : P.p[1]], t: top ? (len < 0 ? -90 : 90) : (len < 0 ? 180 : 0) };
    if (top) Object.assign(q, { armsFront: true, noGround: true, toe: [len < 0 ? 1 : -1, 0], toe2: [len < 0 ? 1 : -1, 0] });
    else Object.assign(q, { toe: [0.3, 1], toe2: [-0.3, 1] }, sideQ.noGround ? { noGround: true } : {});
    return q;
  }
  function resolve(id) {
    const G = GUIDE[id];
    if (G._ok) return G;
    const base = POSES[id] || [];
    ['side', 'front'].forEach(k => {
      const v = G[k]; if (!v || !v.auto) return;
      ['rel', 'con'].forEach((s, i) => {
        const b = base[v.swap ? 1 - i : i] || {}, o = v[s] || {};
        const eq = o.eq || (v.all && v.all.eq) || (b.props || []).filter(p => !MK_ALL.includes(p[0]));
        const q = Object.assign({}, b, v.all || {}, o, { props: eq.concat(o.props || []) });
        delete q.eq; v[s] = q;
      });
    });
    const F = G.front;
    if (F && F.from) ['rel', 'con'].forEach(s => {
      const o = Object.assign({}, F.all || {}, F[s] || {}), top = (o.from || F.from) === 'top';
      const q = Object.assign(project(Object.assign({}, G.side[s], o.side || {}), o, top), o, { props: (o.eq || []).concat((F[s] || {}).props || []) });
      ['eq', 'ab', 'ab2', 'st', 'st2', 'side', 'from'].forEach(k => delete q[k]); F[s] = q;
    });
    if (G.fix && G.fix.wrong && G.fix.wrong.s) {
      const F = G.fix, src = (G[F.view || 'side'] || G.side)[F.base || 'con'];
      const bare = (extra, over) => Object.assign({}, src, over || {}, { props: (src.props || []).filter(p => !MK_ALL.includes(p[0])).concat(extra) });
      const spots = (list, cls) => list.flatMap(([p, t, d, r]) => [['spot', p, r || 3, cls], ['note', p, t, d, cls]]);
      G.fix = { title: F.title, wrong: bare(spots(F.wrong.s, 'bad'), F.wrong.o), right: bare(spots(F.right, 'good'), F.rightO) };
    }
    const E = typeof EX !== 'undefined' && EX[id];
    if (!G.how) G.how = E ? E.tips : [];
    if (!G.watch) G.watch = E ? (E.cautions || []).concat(G.watchMore || []) : [];
    G._ok = true;
    return G;
  }
  // 그림을 한 장씩: [{ group 묶음 이름, cap 그림 설명, html }] — 자세 보기 탭(js/pose.js)에서 옆으로 넘겨 봄
  function slides(id) {
    const out = [], name = typeof EX !== 'undefined' && EX[id] ? EX[id].name : id;
    if (hasGuide(id)) {
      const G = resolve(id), M = (typeof MUSCLE !== 'undefined' && MUSCLE.MAP[id]) || null;
      const mus = G.good || (M ? M.main : []), nm = G.names || ['이완', '수축'];
      [['side', '옆모습'], ['front', '정면']].forEach(([k, group]) => {
        const v = G[k]; if (!v) return;
        const g = /누운 채/.test(v.title) && !v.rel.back ? '정면(위에서)' : /위에서/.test(v.title) ? '위에서' : /뒤에서/.test(v.title) ? '뒷모습' : /정면/.test(v.title) ? '정면' : group;
        const back = html => (k === 'front' && !/class="fg-mus"/.test(html) ? ' · 자극 부위는 몸 뒤쪽' : '');   // 정면에서 안 보이는 근육
        guideView(id, v, mus, k === 'front').forEach((html, i) => out.push({ group: g, cap: (v.caps || nm)[i] + back(html), html }));
      });
      if (G.fix) fixView(G.fix).forEach((html, i) => out.push({ group: '교정', cap: i ? '○ 바른 자세' : '✕ 잘못된 자세', html: `<div class="fx ${i ? 'good' : 'bad'}">${html}</div>` }));
    } else if (POSES[id]) {
      const R = render(id), c = CAPS[id] || ['시작 자세', '끝 자세'];
      const caps = R.fs.length === 3 && c.length < 3 ? [c[0], '중간 동작', c[1]] : c;
      R.fs.forEach((q, i) => out.push({ group: '그림', cap: caps[i], html: svgOf(R, i, name + ' ' + caps[i]) }));
    }
    if (hasPhoto(id)) ['시작 자세', '끝 자세'].forEach((cap, i) => out.push({ group: '사진', cap: `${cap} (free-exercise-db, 퍼블릭 도메인)`, html: `<img src="img/ex/${id}-${i}.jpg" alt="${name} ${cap}" loading="lazy" decoding="async">` }));
    return out;
  }
  const legend = () => '<div class="guide"><div class="g-legend"><span class="lg mus"></span>자극이 와야 하는 곳 <span class="lg hurt"></span>아프면 안 되는 곳 <span class="lg ang"></span>각도 <span class="lg good"></span>바른 기준선 <span class="lg bad"></span>하지 말 것 <span class="lg ghost"></span>이완 자세 잔상</div></div>';
  // 글 설명: 하는 법·주의할 점과 느낌 안내
  function text(id) {
    if (!hasGuide(id)) return null;
    const G = resolve(id), M = (typeof MUSCLE !== 'undefined' && MUSCLE.MAP[id]) || null, mus = G.good || (M ? M.main : []);
    return { how: G.how, watch: G.watch, feel: `
      <div class="g-feel good"><b>여기가 뻐근하면 제대로</b> ${mus.map(m => MUSCLE.NAMES[m] || m).join(' · ')}</div>
      ${G.bad && G.bad.length ? `<div class="g-feel bad"><b>여기가 아프면 자세가 잘못된 것</b><ul>${G.bad.map(x => `<li><b>${HURT_NAME[x.z]}</b> → ${x.t}</li>`).join('')}</ul></div>` : ''}
      ${G.keys ? `<div class="g-keys">${G.keys.map(k => `<span>${k}</span>`).join('')}</div>` : ''}` };
  }

  return { svg, pair, frames, slides, legend, text, hasGuide, hasPhoto, has: id => !!POSES[id] };
})();
