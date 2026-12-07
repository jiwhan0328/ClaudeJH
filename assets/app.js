// 식자재 시세 한눈에 — 화면 그리기
{
  const $ = (s) => document.querySelector(s);
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const won = (n) => (n == null ? '–' : n.toLocaleString('ko-KR') + '원');
  const DEFAULT_SHOPS = [
    { name: '쿠팡', url: 'https://www.coupang.com/np/search?q={q}' },
    { name: '네이버쇼핑', url: 'https://search.shopping.naver.com/search/all?query={q}' },
  ];

  const state = { data: null, shops: DEFAULT_SHOPS, fav: [], pantry: [], tab: 'all', type: 'wholesale', q: '', favOnly: true, open: new Set() };
  try {
    const saved = JSON.parse(localStorage.getItem('sise-view') || '{}');
    if (saved.type) state.type = saved.type;
    if (typeof saved.favOnly === 'boolean') state.favOnly = saved.favOnly;
  } catch (e) { /* 저장 안 돼도 괜찮음 */ }
  const save = () => { try { localStorage.setItem('sise-view', JSON.stringify({ type: state.type, favOnly: state.favOnly })); } catch (e) {} };

  async function getJson(url) {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) throw new Error(url + ' ' + res.status);
    return res.json();
  }

  async function load() {
    let data = null;
    try {
      data = await getJson('data/prices.json');
      if (!Array.isArray(data.items) || data.items.length === 0) data = null;
    } catch (e) { data = null; }
    if (!data) {
      try { data = await getJson('data/sample-prices.json'); } catch (e) { data = null; }
    }
    try { state.shops = (await getJson('config/shops.json')).shops || DEFAULT_SHOPS; } catch (e) {}
    try { const f = await getJson('config/favorites.json'); state.fav = f.names || []; state.pantry = f.pantry || []; } catch (e) {}
    state.data = data;
    renderMeta();
    render();
  }

  function renderMeta() {
    const d = state.data;
    if (!d) { $('#meta').textContent = '시세 데이터를 불러오지 못했어요. 잠시 후 다시 열어주세요.'; return; }
    const t = d.generatedAt ? new Date(d.generatedAt) : null;
    const upd = t ? `${t.getMonth() + 1}월 ${t.getDate()}일 ${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')} 갱신` : '';
    $('#meta').textContent = `조사일 ${d.surveyDate || '–'} · ${upd} · ${state.type === 'wholesale' ? '도매' : '소매'} 기준`;
    const days = d.surveyDate ? (Date.now() - new Date(d.surveyDate + 'T00:00:00+09:00')) / 86400e3 : 0;
    const stale = !d.isSample && days > 4;
    $('#sample').textContent = d.isSample ? '예시 데이터입니다. 실제 시세가 아니에요. KAMIS 키를 넣으면 매일 실제 가격으로 바뀝니다.'
      : `시세가 ${Math.floor(days)}일 동안 갱신되지 않았어요. 오래된 가격일 수 있습니다.`;
    $('#sample').hidden = !(d.isSample || stale);
    if (d.source?.name) $('#source').textContent = '출처: ' + d.source.name;
  }

  function shopLinks(name) {
    return state.shops.map((s) => `<a href="${esc(s.url.replace('{q}', encodeURIComponent(name)))}" target="_blank" rel="noopener">${esc(s.name)} ↗</a>`).join('');
  }

  function chg(v) {
    if (v == null) return '<span class="flat">–</span>';
    if (v > 0) return `<span class="up">▲${v.toFixed(1)}%</span>`;
    if (v < 0) return `<span class="dn">▼${Math.abs(v).toFixed(1)}%</span>`;
    return '<span class="flat">0.0%</span>';
  }

  function visibleItems() {
    const q = state.q.trim();
    return (state.data?.items || []).filter((it) => {
      if (it.type !== state.type) return false;
      if (state.tab === 'produce' && it.group !== 'produce') return false;
      if (state.tab === 'animal' && it.group === 'produce') return false;
      if (q) return (it.name + it.kind + it.category).includes(q);
      if (state.favOnly && state.fav.length) { const full = it.name + ' ' + it.kind; return state.fav.some((f) => full.includes(f)); }
      return true;
    });
  }

  function renderMovers() {
    const items = (state.data?.items || []).filter((i) => i.type === state.type && i.change?.week != null);
    const up = [...items].sort((a, b) => b.change.week - a.change.week).filter((i) => i.change.week > 0).slice(0, 3);
    const dn = [...items].sort((a, b) => a.change.week - b.change.week).filter((i) => i.change.week < 0).slice(0, 3);
    const li = (i, cls) => `<li><span>${esc(i.name)}${i.kind && i.kind !== i.name ? ' ' + esc(i.kind) : ''}</span><span class="${cls}">${cls === 'u' ? '▲' : '▼'}${Math.abs(i.change.week).toFixed(1)}%</span></li>`;
    $('#movers').innerHTML =
      `<div class="mv"><h2>이번 주 많이 오른 품목</h2><ol>${up.map((i) => li(i, 'u')).join('') || '<li>없음</li>'}</ol></div>` +
      `<div class="mv"><h2>이번 주 많이 내린 품목</h2><ol>${dn.map((i) => li(i, 'd')).join('') || '<li>없음</li>'}</ol></div>`;
  }

  function row(it) {
    const open = state.open.has(it.id);
    const max = Math.max(...it.regions.map((r) => r.price), 1);
    const bars = it.regions.map((r, i) =>
      `<div class="br${i === 0 ? ' min' : ''}"><span>${esc(r.region)}</span><i style="width:${Math.max(4, (r.price / max) * 100).toFixed(1)}%"></i><span>${won(r.price)}</span></div>`).join('');
    const p = it.prev || {};
    return `<div class="row${open ? ' open' : ''}">
      <button class="row-main" data-id="${esc(it.id)}" aria-expanded="${open}">
        <span class="nm"><b>${esc(it.name)}</b><small>${esc([it.kind, it.rank, it.unit].filter(Boolean).join(' · '))}</small></span>
        <span class="best"><span class="p">${won(it.best?.price)}</span><small>${esc(it.best?.region)} · 가장 낮음</small></span>
        <span class="num avg">${won(it.avg)}</span>
        <span class="num c1">${chg(it.change?.week)}</span>
        <span class="num c2">${chg(it.change?.month)}</span>
        <span class="chev" aria-hidden="true">▾</span>
      </button>
      ${open ? `<div class="detail">
        <div><h3>지역별 오늘 가격 (${esc(it.unit)})</h3><div class="bars">${bars || '<p class="hist">지역별 가격이 없어요.</p>'}</div>
          <p class="hist">전국 평균 기준 · 어제 ${won(p.day)} · 1주 전 ${won(p.week)} · 1달 전 ${won(p.month)} · 1년 전 ${won(p.year)}</p></div>
        <div><h3>구매처에서 찾아보기</h3><div class="shops">${shopLinks(it.name)}</div></div>
      </div>` : ''}
    </div>`;
  }

  function renderPantry() {
    const q = state.q.trim();
    const names = state.pantry.filter((n) => !q || n.includes(q));
    if (q && !names.includes(q)) names.unshift(q);
    $('#pantry').innerHTML = `<p>식용유·장류·소스 같은 가공품은 정부가 공개하는 시세가 없어요. 대신 품목을 누르면 여러 구매처의 검색 결과를 바로 열 수 있습니다. 위 검색창에 원하는 품목을 입력해도 돼요.</p>
      <div class="pgrid">${names.map((n) => `<div class="pcard"><b>${esc(n)}</b><div class="shops">${shopLinks(n)}</div></div>`).join('')}</div>`;
  }

  function render() {
    renderMeta();
    renderMovers();
    const pantry = state.tab === 'pantry';
    $('#pantry').hidden = !pantry;
    $('#board').hidden = pantry;
    document.querySelector('.board-head').hidden = pantry;
    $('#fav').checked = state.favOnly;
    document.querySelectorAll('#type button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.type === state.type)));
    document.querySelectorAll('#tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === state.tab)));
    if (pantry) { renderPantry(); return; }
    if (!state.data) { $('#board').innerHTML = '<p class="empty">시세 데이터를 불러오지 못했어요.</p>'; return; }
    const items = visibleItems();
    $('#board').innerHTML = items.length ? items.map(row).join('')
      : `<p class="empty">${state.q ? `‘${esc(state.q)}’에 맞는 품목이 없어요. ` : '보여줄 품목이 없어요. '}${[state.type === 'wholesale' ? '소매로 바꿔' : '', state.favOnly && !state.q ? '‘자주 쓰는 품목만’을 꺼' : ''].filter(Boolean).join('보거나 ')}${state.type === 'wholesale' || (state.favOnly && !state.q) ? '보세요.' : ''}</p>`;
  }

  $('#board').addEventListener('click', (e) => {
    const b = e.target.closest('.row-main');
    if (!b) return;
    const id = b.dataset.id;
    state.open.has(id) ? state.open.delete(id) : state.open.add(id);
    render();
  });
  $('#q').addEventListener('input', (e) => { state.q = e.target.value; render(); });
  $('#tabs').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.tab = b.dataset.tab; render(); } });
  $('#type').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { state.type = b.dataset.type; save(); render(); } });
  $('#fav').addEventListener('change', (e) => { state.favOnly = e.target.checked; save(); render(); });

  load();
}
