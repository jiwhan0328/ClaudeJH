// KAMIS 응답을 사이트용 데이터로 바꾸는 함수들 (네트워크 없이 테스트 가능)

// 부류 코드 → 사이트 분류
export const CATEGORIES = {
  '100': { name: '식량작물', group: 'produce' },
  '200': { name: '채소류', group: 'produce' },
  '300': { name: '특용작물', group: 'produce' },
  '400': { name: '과일류', group: 'produce' },
  '500': { name: '축산물', group: 'meat' },
  '600': { name: '수산물', group: 'seafood' },
};

// 지역 코드 (KAMIS 문서 기준)
export const REGIONS = {
  wholesale: { '1101': '서울', '2100': '부산', '2200': '대구', '2401': '광주', '2501': '대전' },
  retail: {
    '1101': '서울', '2100': '부산', '2200': '대구', '2300': '인천', '2401': '광주', '2501': '대전',
    '2601': '울산', '3111': '수원', '3211': '춘천', '3311': '청주', '3511': '전주', '3711': '포항',
    '3911': '제주', '3113': '의정부', '3613': '순천', '3714': '안동', '3814': '창원', '3145': '용인',
  },
};

// "12,400" → 12400, "-" 나 빈 값 → null
export function parsePrice(v) {
  if (v == null) return null;
  const n = Number(String(v).replace(/[,\s원]/g, ''));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : null;
}

// KAMIS 응답에서 품목 배열 꺼내기 (결과 없음이면 빈 배열)
export function itemsOf(json) {
  const item = json?.data?.item;
  if (Array.isArray(item)) return item;
  if (item && typeof item === 'object') return [item];
  return [];
}

const keyOf = (r, type) => [type, r.item_code, r.kind_code, r.rank_code, r.unit].join('|');
const pct = (now, before) => (now && before ? Math.round(((now - before) / before) * 1000) / 10 : null);

// responses: [{ type: 'wholesale'|'retail', category: '200', region: '1101'|null, json }]
// region 이 null 이면 전국 평균 응답
export function buildItems(responses) {
  const map = new Map();
  for (const { type, category, region, json } of responses) {
    const cat = CATEGORIES[category];
    if (!cat) continue;
    for (const r of itemsOf(json)) {
      const today = parsePrice(r.dpr1);
      const key = keyOf(r, type);
      if (!map.has(key)) {
        map.set(key, {
          id: key.replace(/\|/g, '-').replace(/\s+/g, ''),
          name: String(r.item_name || '').trim(),
          kind: String(r.kind_name || '').trim(),
          rank: String(r.rank || '').trim(),
          unit: String(r.unit || '').trim(),
          type,
          category: cat.name,
          group: cat.group,
          avg: null,
          prev: {},
          regions: [],
        });
      }
      const it = map.get(key);
      if (region == null) {
        it.avg = today;
        it.prev = {
          day: parsePrice(r.dpr2),
          week: parsePrice(r.dpr3),
          month: parsePrice(r.dpr5),
          year: parsePrice(r.dpr6),
          normal: parsePrice(r.dpr7),
        };
      } else if (today) {
        it.regions.push({ region: REGIONS[type][region] || region, price: today });
      }
    }
  }
  const out = [];
  for (const it of map.values()) {
    if (!it.name) continue;
    it.regions.sort((a, b) => a.price - b.price);
    const best = it.regions[0] || (it.avg ? { region: '전국 평균', price: it.avg } : null);
    if (!best) continue; // 오늘 가격이 하나도 없는 품목은 뺌
    it.best = best;
    it.change = { week: pct(it.avg, it.prev.week), month: pct(it.avg, it.prev.month) };
    out.push(it);
  }
  return out.sort((a, b) => a.name.localeCompare(b.name, 'ko') || a.kind.localeCompare(b.kind, 'ko'));
}

// 오류 메시지에서 키 가리기
export function mask(text, secrets) {
  let s = String(text);
  for (const k of secrets) if (k) s = s.split(k).join('***');
  return s;
}
