/* 2025 한국인 영양소 섭취기준 (성인 19세 이상) — 손으로 옮긴 값, 앱 기능 아님
   출처: 보건복지부, 「2025 한국인 영양소 섭취기준」 국문요약본 요약표 (p.xi~xxi),
         https://www.mohw.go.kr/board.es?mid=a10411010100&bid=0019&act=view&list_no=1488446
         정오표 1~3차(2026-02-02, 02-27, 03-16) 확인: 요약표 숫자 수정 없음 (칼슘 상한 그림만 교체)
   옮긴 날: 2026-12-17. 나이 칸 순서: 19-29, 30-49, 50-64, 65-74, 75세 이상
   ear = 평균필요량, rni = 권장섭취량, ai = 충분섭취량, ul = 상한섭취량, cdrr = 만성질환위험감소섭취량
   ulFood: 상한섭취량을 음식 기록에 바로 견줘도 되는지 (false = 보충제·강화식품만 대상이라 견주지 않음) */
const KDRI_2025 = {
  source: '보건복지부, 2025 한국인 영양소 섭취기준 (국문요약본 요약표)',
  url: 'https://www.mohw.go.kr/board.es?mid=a10411010100&bid=0019&act=view&list_no=1488446',
  ages: ['19-29', '30-49', '50-64', '65-74', '75+'],
  // 에너지적정비율 (%, 19세 이상 남녀 같음, p.xi)
  amdr: { carb: [50, 65], protein: [10, 20], fat: [15, 30], satFatMax: 7, transFatMax: 1, sugarMax: 20 },
  cholesterolMax: 300, // 19세 이상 300 mg/일 미만 권고 (p.xi)
  eer: { male: [2600, 2500, 2200, 2000, 1900], female: [2000, 1900, 1700, 1600, 1500] }, // 에너지필요추정량 kcal (p.xii)
  n: {
    carb_g:       { page: 'xii', ear: { male: [100, 100, 100, 100, 100], female: [100, 100, 100, 100, 100] }, rni: { male: [130, 130, 130, 130, 130], female: [130, 130, 130, 130, 130] } },
    fiber_g:      { page: 'xii', ai: { male: [30, 30, 30, 30, 30], female: [20, 20, 25, 25, 25] } },
    protein_g:    { page: 'xiii', ear: { male: [50, 50, 50, 50, 50], female: [45, 40, 40, 40, 40] }, rni: { male: [65, 65, 60, 60, 60], female: [55, 50, 50, 50, 50] } },
    vitA_ugRAE:   { page: 'xv', ear: { male: [570, 560, 530, 520, 500], female: [460, 450, 430, 410, 410] }, rni: { male: [800, 800, 750, 700, 700], female: [650, 650, 600, 600, 600] }, ul: 3000, ulFood: true },
    vitD_ug:      { page: 'xv', ai: { male: [10, 10, 10, 15, 15], female: [10, 10, 10, 15, 15] }, ul: 100, ulFood: true },
    vitE_mg:      { page: 'xv', ai: { male: [12, 12, 12, 12, 12], female: [12, 12, 12, 12, 12] }, ul: 540, ulFood: true },
    vitK_ug:      { page: 'xv', ai: { male: [75, 75, 75, 75, 75], female: [65, 65, 65, 65, 65] } },
    vitC_mg:      { page: 'xvi', ear: { male: [75, 75, 75, 75, 75], female: [75, 75, 75, 75, 75] }, rni: { male: [100, 100, 100, 100, 100], female: [100, 100, 100, 100, 100] }, ul: 2000, ulFood: true },
    vitB1_mg:     { page: 'xvi', ear: { male: [1.0, 1.0, 1.0, 0.9, 0.9], female: [0.9, 0.9, 0.9, 0.8, 0.7] }, rni: { male: [1.2, 1.2, 1.2, 1.1, 1.1], female: [1.1, 1.1, 1.1, 1.0, 0.8] } },
    vitB2_mg:     { page: 'xvi', ear: { male: [1.3, 1.3, 1.3, 1.2, 1.1], female: [1.0, 1.0, 1.0, 0.9, 0.8] }, rni: { male: [1.5, 1.5, 1.5, 1.4, 1.4], female: [1.2, 1.2, 1.2, 1.1, 1.0] } },
    niacin_mg:    { page: 'xvi', ear: { male: [12, 12, 12, 11, 10], female: [11, 11, 11, 10, 9] }, rni: { male: [14, 14, 14, 13, 12], female: [13, 13, 13, 12, 11] }, ul: '35/850', ulFood: false },
    vitB6_mg:     { page: 'xvii', ear: { male: [1.3, 1.3, 1.3, 1.3, 1.3], female: [1.2, 1.2, 1.2, 1.2, 1.2] }, rni: { male: [1.5, 1.5, 1.5, 1.5, 1.5], female: [1.4, 1.4, 1.4, 1.4, 1.4] }, ul: 50, ulFood: true },
    folate_ugDFE: { page: 'xvii', ear: { male: [320, 320, 320, 320, 320], female: [320, 320, 320, 320, 320] }, rni: { male: [400, 400, 400, 400, 400], female: [400, 400, 400, 400, 400] }, ul: 1000, ulFood: false },
    vitB12_ug:    { page: 'xvii', ear: { male: [2.0, 2.0, 2.0, 2.0, 2.0], female: [2.0, 2.0, 2.0, 2.0, 2.0] }, rni: { male: [2.4, 2.4, 2.4, 2.4, 2.4], female: [2.4, 2.4, 2.4, 2.4, 2.4] } },
    calcium_mg:   { page: 'xix', ear: { male: [650, 650, 650, 650, 650], female: [500, 500, 650, 600, 600] }, rni: { male: [800, 800, 800, 800, 800], female: [650, 650, 750, 750, 750] }, ul: { male: [3000, 2500, 2500, 2500, 2500], female: [2500, 2000, 2000, 2000, 2000] }, ulFood: true },
    phosphorus_mg:{ page: 'xix', ear: { male: [540, 540, 540, 540, 540], female: [540, 540, 540, 540, 540] }, rni: { male: [650, 650, 650, 650, 650], female: [650, 650, 650, 650, 650] }, ul: { male: [3500, 3500, 3500, 3500, 3000], female: [3500, 3500, 3500, 3500, 3000] }, ulFood: true },
    sodium_mg:    { page: 'xix', ai: { male: [1500, 1500, 1500, 1300, 1200], female: [1500, 1500, 1500, 1300, 1200] }, cdrr: { male: [2300, 2300, 2300, 1900, 1800], female: [2300, 2300, 2300, 1900, 1800] } },
    potassium_mg: { page: 'xix', ai: { male: [3500, 3500, 3500, 3500, 3500], female: [3500, 3500, 3500, 3500, 3500] } },
    magnesium_mg: { page: 'xix', ear: { male: [300, 310, 310, 310, 310], female: [240, 240, 240, 240, 240] }, rni: { male: [360, 380, 380, 380, 380], female: [280, 280, 280, 280, 280] }, ul: 350, ulFood: false },
    iron_mg:      { page: 'xx', ear: { male: [6, 6, 6, 6, 5], female: [7, 7, 5, 4, 4] }, rni: { male: [8, 8, 8, 8, 7], female: [12, 12, 7, 6, 6] }, ul: 45, ulFood: true },
    zinc_mg:      { page: 'xx', ear: { male: [9, 8, 8, 8, 7], female: [7, 7, 6, 6, 6] }, rni: { male: [10, 10, 10, 9, 9], female: [8, 8, 8, 7, 7] }, ul: 35, ulFood: true },
  },
};
