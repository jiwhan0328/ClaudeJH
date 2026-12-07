// 실행: node --test scripts/test
import test from 'node:test';
import assert from 'node:assert/strict';
import { parsePrice, buildItems, mask } from '../lib.mjs';

const row = (o) => ({
  item_name: '배추', item_code: '211', kind_name: '봄', kind_code: '01', rank: '상품', rank_code: '04',
  unit: '10kg', dpr1: '12,000', dpr2: '11,800', dpr3: '10,000', dpr4: '-', dpr5: '15,000', dpr6: '9,000', dpr7: '-', ...o,
});

test('가격 문자열 변환', () => {
  assert.equal(parsePrice('12,400'), 12400);
  assert.equal(parsePrice('-'), null);
  assert.equal(parsePrice(''), null);
  assert.equal(parsePrice(undefined), null);
});

test('지역 중 최저가와 전국 평균 등락률 계산', () => {
  const items = buildItems([
    { type: 'wholesale', category: '200', region: null, json: { data: { error_code: '000', item: [row()] } } },
    { type: 'wholesale', category: '200', region: '1101', json: { data: { item: [row({ dpr1: '12,400' })] } } },
    { type: 'wholesale', category: '200', region: '2100', json: { data: { item: row({ dpr1: '11,500' }) } } },
    { type: 'wholesale', category: '200', region: '2200', json: { data: { item: [row({ dpr1: '-' })] } } },
  ]);
  assert.equal(items.length, 1);
  const it = items[0];
  assert.equal(it.best.price, 11500);
  assert.equal(it.best.region, '부산');
  assert.equal(it.regions.length, 2);
  assert.equal(it.avg, 12000);
  assert.equal(it.change.week, 20);
  assert.equal(it.change.month, -20);
  assert.equal(it.group, 'produce');
});

test('결과 없음 응답과 가격 없는 품목은 제외', () => {
  const items = buildItems([
    { type: 'retail', category: '500', region: null, json: { data: ['001'] } },
    { type: 'retail', category: '600', region: null, json: { data: { item: [row({ dpr1: '-' })] } } },
  ]);
  assert.equal(items.length, 0);
});

test('도매와 소매는 따로 집계', () => {
  const items = buildItems([
    { type: 'wholesale', category: '200', region: null, json: { data: { item: [row()] } } },
    { type: 'retail', category: '200', region: null, json: { data: { item: [row({ dpr1: '3,000', unit: '1포기' })] } } },
  ]);
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((i) => i.type).sort(), ['retail', 'wholesale']);
});

test('오류 메시지에서 키 가리기', () => {
  assert.equal(mask('url?p_cert_key=abc123&id=me', ['abc123', 'me']), 'url?p_cert_key=***&id=***');
});
