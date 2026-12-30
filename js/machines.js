/* =========================================================
   유산소 기계 목록: 회사 → 대표 모델 → 그 모델의 칼로리 계산 정보
   - 모델을 추가하려면 해당 종류에 한 줄 추가. id는 기록에 저장되므로 바꾸지 말 것
   - 숫자는 제조사 사양이나 측정 연구에서 확인된 것만 넣음 (출처는 각 종류 위 주석)
   공통  show 화면에 나오는 값(입력칸으로 보임): watts 와트 · mets METs · steps 계단 수 · floors 층수 · kcal 칼로리 …
   ========================================================= */
const CARDIO_MODELS = {
  // 전동 트레드밀은 회사와 상관없이 거리·시간·경사로 계산.
  // curve: 무동력 곡면은 같은 속도에서 전동보다 산소를 더 씀 (+25% PMC5694659, +38% Essex 22104 → 가운데 1.3)
  treadmill: [
    ['라이프피트니스', [{ id: 'lf-tm-integrity', name: 'Integrity+' }, { id: 'lf-tm-club', name: 'Club Series+' }, { id: 'lf-tm-symbio', name: 'Symbio Runner' }]],
    ['매트릭스', [{ id: 'mx-t-perf', name: 'Performance · T7x' }, { id: 'mx-t-end', name: 'Endurance · T5x' }, { id: 'mx-t-life', name: 'Lifestyle · T3x' }]],
    ['테크노짐', [{ id: 'tg-run600', name: 'Excite Run 600' }, { id: 'tg-run1000', name: 'Excite Run 1000' }, { id: 'tg-artis-run', name: 'Artis Run' }, { id: 'tg-skillmill', name: 'Skillmill (무동력)', curve: 1.3 }]],
    ['프리코', [{ id: 'pc-trm600', name: 'TRM 600' }, { id: 'pc-trm700', name: 'TRM 700' }, { id: 'pc-trm800', name: 'TRM 800' }]],
    ['디랙스', [{ id: 'dx-nr20', name: '뉴레돈 NR20 · NR20X' }, { id: 'dx-mm5050', name: '마이마운틴 MM5050', steep: true }, { id: 'dx-spt1000', name: 'SPT-1000C (무동력)', curve: 1.3 }]],
    ['모투스', [{ id: 'mt-m990t', name: 'M990T' }]],
    ['기타 무동력', [{ id: 'as-airrunner', name: '어썰트 AirRunner', curve: 1.3 }, { id: 'ww-curve', name: '우드웨이 Curve', curve: 1.3 }]],
  ],
  // 와트가 나오면 와트로 계산
  // lw: 레벨별 와트(60rpm, 매트릭스 사이클 사용설명서). 와트가 비어 있을 때 레벨로 추정
  // baseKg: 체중을 넣지 않으면 68kg으로 계산하는 기계 (프리코 P30 설명서)
  bike: [
    ['라이프피트니스', [{ id: 'lf-95c', name: '95C · 95R', show: ['watts', 'hr', 'level', 'km', 'kcal'] }, { id: 'lf-bk-integrity', name: 'Integrity+', show: ['watts', 'hr', 'level', 'km', 'kcal'] }, { id: 'lf-ic7', name: 'IC7 · IC8 (스피닝)', show: ['watts', 'hr', 'km', 'kcal'] }]],
    ['매트릭스', [{ id: 'mx-u50', name: 'U50 · R50', show: ['watts', 'hr', 'level', 'km', 'kcal'] }, { id: 'mx-u5x', name: 'U7x · U5x · U3x (R·H 같음)', show: ['watts', 'level', 'rpm', 'hr', 'km', 'kcal'], lw: [20, 38, 52, 65, 77, 88, 99, 110, 121, 132, 143, 154, 166, 177, 188, 199, 211, 222, 233, 244, 255, 266, 277, 289, 300] }]],
    ['테크노짐', [{ id: 'tg-bike', name: 'Excite Bike' }, { id: 'tg-recline', name: 'Excite Recline' }]],
    ['프리코', [{ id: 'pc-ubk', name: 'UBK 800 · 835 · 885', baseKg: 68 }, { id: 'pc-rbk', name: 'RBK 800 · 835 · 885', baseKg: 68 }]],
    ['디랙스', [{ id: 'dx-tbu', name: 'TBU7000 (입식)', show: ['hr', 'level', 'km', 'kcal'] }, { id: 'dx-tbr', name: 'TBR7000 (좌식)', show: ['hr', 'level', 'km', 'kcal'] }]],
    ['모투스', [{ id: 'mt-m660', name: 'M660BU · M660BR' }]],
    ['기타', [{ id: 'ks-m3i', name: '카이저 M3i' }, { id: 'st-sc3', name: '스테이지스 SC3' }, { id: 'c2-bike', name: '콘셉트2 BikeErg' }, { id: 'as-airbike', name: '어썰트 AirBike' }]],
  ],
  // k: 화면 칼로리에 곱하는 수 = 측정값 ÷ 화면값. tested: 그 모델을 직접 측정, 없으면 같은 계열 측정값을 빌려 씀
  //  95X −3%, EFX 556i +25% (IJESAB 2-7-34) · EFX 576i +25~30%, AMT 100i +35~50% (AJPER 17-1)
  elliptical: [
    ['라이프피트니스', [{ id: 'lf-95x', name: '95X', k: 1.03, tested: true, show: ['kcal', 'watts', 'hr', 'level', 'km'] }, { id: 'lf-el-integrity', name: 'Integrity+', k: 1.03 }, { id: 'lf-el-aspire', name: 'Aspire', k: 1.03 }, { id: 'lf-el-club', name: 'Club Series+', k: 1.03 }]],
    ['프리코', [{ id: 'pc-efx500', name: 'EFX 556i · 576i', k: 0.79, tested: true, baseKg: 68 }, { id: 'pc-efx800', name: 'EFX 600 · 800 · 835 · 885', k: 0.79, baseKg: 68 }, { id: 'pc-amt100', name: 'AMT 100i', k: 0.74, tested: true, baseKg: 68 }, { id: 'pc-amt800', name: 'AMT 800 · 835 · 885', k: 0.74, baseKg: 68 }]],
    ['매트릭스', [{ id: 'mx-e50', name: 'E50', show: ['watts', 'kcal', 'hr', 'level', 'km'] }, { id: 'mx-e7x', name: 'E7x · E5x · E3x', show: ['watts', 'kcal', 'hr', 'level', 'km'] }, { id: 'mx-a50', name: 'Ascent A50 · A30', show: ['watts', 'kcal', 'hr', 'level', 'km'] }]],
    ['테크노짐', [{ id: 'tg-synchro', name: 'Excite Synchro' }, { id: 'tg-vario', name: 'Excite Vario' }]],
    ['디랙스', [{ id: 'dx-de6', name: 'DE6', show: ['hr', 'kcal', 'level', 'km'] }]],
    ['모투스', [{ id: 'mt-m770e', name: 'M770E' }]],
  ],
  // c2: 거리·칼로리에서 와트를 되살릴 수 있음 (콘셉트2 공개 공식)
  rower: [
    ['콘셉트2', [{ id: 'c2-row', name: 'RowErg (모델 D · E)', c2: true, show: ['km', 'watts', 'hr', 'kcal'] }]],
    ['라이프피트니스', [{ id: 'lf-heat', name: 'Heat Row' }, { id: 'lf-heatp', name: 'Heat Performance Row' }]],
    ['매트릭스', [{ id: 'mx-row', name: 'Rower' }]],
    ['테크노짐', [{ id: 'tg-skillrow', name: 'Skillrow' }]],
    ['워터로워', [{ id: 'wr-s4', name: 'S4 모니터' }]],
  ],
  // step: 한 칸 높이(m), spm: [최저, 최고 분당 칸 수, 첫 레벨, 끝 레벨] — 제조사 사양표
  //  레벨 → 칸 수는 사이를 고르게 나눈 추정. 한 층 = 16칸은 스테어마스터 설명서 값
  stair: [
    ['스테어마스터', [{ id: 'sm-8', name: 'Gauntlet · 8G · 8Gx · SM5', step: 0.203, spm: [24, 162, 1, 20], floor16: true }, { id: 'sm-10g', name: '10G', step: 0.203, spm: [24, 190, 1, 25], floor16: true }, { id: 'sm-4g', name: '4G', step: 0.178, spm: [24, 162, 1, 20], floor16: true }, { id: 'sm-sm3', name: 'StepMill SM3', step: 0.152, spm: [26, 162, 1, 20], floor16: true, show: ['floors', 'level', 'kcal'] }]],
    ['매트릭스', [{ id: 'mx-c50', name: 'ClimbMill C50', step: 0.143, spm: [24, 137, 1, 25], show: ['steps', 'mets', 'level', 'kcal'] }, { id: 'mx-c7x', name: 'ClimbMill C7x · C5x · C3x', step: 0.203, show: ['steps', 'mets', 'floors', 'level', 'kcal'] }]],
    ['라이프피트니스', [{ id: 'lf-powermill', name: 'PowerMill', step: 0.19, spm: [12, 185, 0, 25] }]],
    ['테크노짐', [{ id: 'tg-climb', name: 'Excite Climb', step: 0.206, show: ['floors', 'level', 'kcal'] }]],
    ['프리코', [{ id: 'pc-scl', name: 'SCL 800 · 835', step: 0.203 }]],
    ['디랙스', [{ id: 'dx-dsc6', name: 'DSC6 · DSC6X', step: 0.226, show: ['steps', 'hr', 'level', 'kcal'] }]],
  ],
};
// 모델을 고르지 않았을 때 보이는 입력칸
const CARDIO_SHOW = {
  treadmill: ['km', 'incline', 'kcal'],
  bike: ['watts', 'hr', 'level', 'km', 'kcal'],
  elliptical: ['kcal', 'watts', 'hr', 'level', 'km'],
  rower: ['km', 'watts', 'hr', 'kcal'],
  stair: ['mets', 'floors', 'steps', 'level', 'kcal'],
  home_cardio: ['hr'],
};
function cardioModel(exId, id) {
  for (const [brand, list] of CARDIO_MODELS[exId] || []) { const m = list.find(x => x.id === id); if (m) return Object.assign({ brand }, m); }
  return null;
}
