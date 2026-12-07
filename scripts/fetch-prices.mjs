// 매일 KAMIS(농산물유통정보) 시세를 받아 data/prices.json 으로 저장합니다.
// 필요한 환경변수: KAMIS_CERT_KEY (인증키), KAMIS_CERT_ID (KAMIS 회원 아이디)
import { writeFile, mkdir } from 'node:fs/promises';
import { CATEGORIES, REGIONS, buildItems, itemsOf, parsePrice, mask } from './lib.mjs';

const KEY = process.env.KAMIS_CERT_KEY;
const ID = process.env.KAMIS_CERT_ID;
const OUT = new URL('../data/prices.json', import.meta.url);
const ENDPOINT = 'http://www.kamis.or.kr/service/price/xml.do';
const TYPES = { wholesale: '02', retail: '01' };

if (!KEY || !ID) {
  console.log('키 없음 → 건너뜀 (KAMIS_CERT_KEY, KAMIS_CERT_ID 를 GitHub Secrets 에 넣으면 실제 시세를 받아옵니다)');
  process.exit(0);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function call({ type, category, region, day }) {
  const q = new URLSearchParams({
    action: 'dailyPriceByCategoryList',
    p_product_cls_code: TYPES[type],
    p_item_category_code: category,
    p_regday: day,
    p_convert_kg_yn: 'N',
    p_cert_key: KEY,
    p_cert_id: ID,
    p_returntype: 'json',
  });
  if (region) q.set('p_country_code', region);
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(`${ENDPOINT}?${q}`, { signal: AbortSignal.timeout(20000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      const json = JSON.parse(text);
      const code = json?.data?.error_code ?? json?.error_code;
      if (code === '900') throw new Error('인증 실패(900): 키 또는 아이디를 확인하세요');
      return json;
    } catch (e) {
      if (attempt === 3 || String(e.message).includes('900')) throw e;
      await sleep(1000 * attempt);
    }
  }
}

// 한국 시간 기준 날짜 (YYYY-MM-DD)
function kstDate(offsetDays = 0) {
  const d = new Date(Date.now() + 9 * 3600e3 - offsetDays * 86400e3);
  return d.toISOString().slice(0, 10);
}

async function main() {
  // 주말·공휴일엔 조사가 없으니 최근 7일 중 가격이 있는 날을 찾음
  let day = null;
  for (let i = 0; i < 7 && !day; i++) {
    const d = kstDate(i);
    const json = await call({ type: 'wholesale', category: '200', region: null, day: d });
    if (itemsOf(json).some((r) => parsePrice(r.dpr1))) day = d;
    await sleep(200);
  }
  if (!day) throw new Error('최근 7일 동안 조사 가격이 없습니다');
  console.log('조사일:', day);

  const responses = [];
  for (const type of Object.keys(TYPES)) {
    for (const category of Object.keys(CATEGORIES)) {
      for (const region of [null, ...Object.keys(REGIONS[type])]) {
        try {
          const json = await call({ type, category, region, day });
          responses.push({ type, category, region, json });
        } catch (e) {
          console.warn(`실패: ${type} ${category} ${region ?? '전국'} → ${mask(e.message, [KEY, ID])}`);
        }
        await sleep(150);
      }
    }
  }

  const items = buildItems(responses);
  console.log('정리된 품목 수:', items.length);
  if (items.length === 0) throw new Error('품목이 0개라 기존 데이터를 그대로 둡니다');

  const data = {
    isSample: false,
    generatedAt: new Date().toISOString(),
    surveyDate: day,
    source: { name: '한국농수산식품유통공사 KAMIS 농산물유통정보', url: 'https://www.kamis.or.kr' },
    items,
  };
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(OUT, JSON.stringify(data, null, 1) + '\n');
  console.log('저장 완료: data/prices.json');
}

main().catch((e) => {
  console.error('오류:', mask(e.message, [KEY, ID]));
  process.exit(1);
});
