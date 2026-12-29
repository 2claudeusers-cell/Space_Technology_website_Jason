(() => {
  const D = window.DATA, $ = id => document.getElementById(id), f = n => Number(n).toLocaleString('zh-TW');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const COOK = '便當自助餐';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const K = { cooked: css('--cooked'), fresh: css('--fresh'), bike: css('--bike'), plan: css('--plan'), park: css('--park'), temple: css('--temple'), deep: css('--deep'), ink: css('--ink') };
  let mode = 'walk', time = 10, view = 'have';

  const map = L.map('map', { preferCanvas: true, scrollWheelZoom: false, zoomSnap: .5 }).setView([25.0012, 121.5398], 16);
  map.on('click', () => { map.scrollWheelZoom.enable(); $('maphint').hidden = true; }); map.on('mouseout', () => map.scrollWheelZoom.disable());
  L.tileLayer('https://wmts.nlsc.gov.tw/wmts/EMAP01/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 19, opacity: .75, attribution: '底圖：國土測繪中心' }).addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  map.createPane('area').style.zIndex = 350; map.createPane('line').style.zIndex = 380;
  const areaR = L.svg({ pane: 'area' }), lineR = L.canvas({ pane: 'line' });

  const dot = (p, c, r, pop, o = {}) => L.circleMarker([p[0], p[1]], { radius: r, color: '#fff', weight: 1, fillColor: c, fillOpacity: .95, ...o }).bindPopup(pop);
  const glyph = (p, html, pop, s = 18) => L.marker([p[0], p[1]], { icon: L.divIcon({ className: '', html, iconSize: [s, s] }), title: p[2] || '' }).bindPopup(pop);
  const sq = (c, t = '') => `<div style="width:18px;height:18px;background:${c};border:2px solid #fff;border-radius:3px;box-shadow:0 0 3px #0006;color:#fff;font:700 12px/14px sans-serif;text-align:center">${t}</div>`;
  const star = `<div style="font-size:26px;line-height:20px;color:${K.deep};text-shadow:0 0 3px #fff,0 0 3px #fff">★</div>`;
  const tri = `<svg width="18" height="17" style="display:block"><path d="M9 1 17 16H1Z" fill="${K.cooked}" stroke="#fff" stroke-width="1.5"/></svg>`;
  const group = (a, fn) => L.layerGroup(a.map(fn));
  const poly = (g, style) => L.geoJSON({ type: 'Feature', geometry: g, properties: {} }, { pane: 'area', renderer: areaR, interactive: false, style });

  // 店家細類：[營業登記細類, 圖例名稱, 圖例形狀, 顏色, 半徑, 說明]
  const CATS = [
    ['蔬果零售', '蔬果店', '', K.fresh, 6, '買得到生鮮蔬菜'],
    ['超級市場', '超市（營業登記）', 'sq', K.fresh, 0, '買得到生鮮蔬菜'],
    ['肉品水產零售', '肉品水產店', '', '#6fb1f0', 5, '買得到肉和海鮮'],
    [COOK, '便當自助餐', 'tri', K.cooked, 0, '有蔬菜可以選的熟食'],
    ['其他餐飲', '餐廳與小吃', '', '#a8642a', 4, '蔬菜多寡要看店家，圖資分不出來'],
    ['便利商店', '便利商店', '', '#2f9e6b', 4, '便利商店'],
    ['飲料店', '飲料店', '', '#b07cc6', 3.5, '買不到蔬菜'],
    ['其他食品零售', '其他食品店', '', '#8b98a5', 3, '麵包、零食、茶葉等'],
    ['其他綜合零售', '其他零售', '', '#b9c2ca', 3, '雜貨等']
  ];
  const catL = {}; CATS.forEach(c => catL[c[0]] = L.layerGroup());
  const drawShops = () => {
    const col = mode === 'walk' ? 4 : 5; CATS.forEach(c => catL[c[0]].clearLayers());
    D.shops.forEach(s => {
      const c = CATS.find(x => x[0] === s[3]); if (!c) return;
      const on = s[col] <= time, pop = `<b>${esc(s[2] || c[1])}</b><p>${esc(c[1])}：${c[5]}</p><p>${on ? `在${mode === 'walk' ? '走路' : '騎腳踏車'} ${s[col]} 分鐘範圍內` : '不在目前範圍內'}</p>`;
      let m;
      if (c[2] === 'tri') { m = glyph([s[0], s[1], s[2] || c[1]], tri, pop); m.setOpacity(on ? 1 : .35); }
      else if (c[2] === 'sq') { m = glyph([s[0], s[1], s[2] || c[1]], sq(c[3]), pop); m.setOpacity(on ? 1 : .35); }
      else m = dot(s, c[3], c[4], pop, { weight: c[4] > 4 ? 1 : 0, fillOpacity: on ? .95 : .22 });
      m.addTo(catL[c[0]]);
    });
  };

  const iso = L.layerGroup(), yb = L.layerGroup(), ybM = {};
  const ybPop = (s, live) => `<b>YouBike ${esc(s[2])}</b><p>總車位 ${s[4]} 個</p>` + (live ? `<p>現在可借 ${live.available_rent_bikes} 輛，可還 ${live.available_return_bikes} 位</p>` : '');
  D.youbike.forEach(s => { ybM[s[3]] = [s, dot(s, K.bike, 6, ybPop(s)).addTo(yb)]; });
  let live = false;
  const loadLive = async () => {
    if (live) return; live = true;
    try {
      const a = await (await fetch('https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json')).json(); let t = '';
      a.forEach(s => { const m = ybM[s.sno]; if (m) { m[1].setPopupContent(ybPop(m[0], s)); t = s.mday || t; } });
      $('ybnote').textContent = `YouBike 已更新為即時車輛數（${t}）。點站點看可借和可還數量。`;
    } catch { live = false; $('ybnote').textContent = 'YouBike 即時資料暫時讀不到，改顯示 2026 年 12 月 22 日的站點資料。'; }
  };

  const mkVillage = () => L.geoJSON(D.village, {
    pane: 'area', renderer: areaR, style: { color: K.ink, weight: 3, fill: true, fillOpacity: 0 },
    onEachFeature: (x, l) => { const p = x.properties; l.bindTooltip(p['里'], { permanent: true, direction: 'center', className: 'vlabel' }).bindPopup(`<b>${p['里']}</b><p>人口 ${f(p['人口'])} 人，面積 ${p['公頃']} 公頃</p><p>15 到 64 歲 ${f(p['15到64歲'])} 人<br>65 歲以上 ${f(p['65歲以上'])} 人</p><p>115 年 11 月資料</p>`); }
  });
  const mkSuper = () => group(D.super, s => glyph(s, sq(K.deep), `<b>${esc(s[2])}</b><p>市場處列管的超級市場</p>`));
  const mkMarket = () => group(D.market, s => glyph(s, star, `<b>${esc(s[2])}</b><p>傳統市場</p>`, 24));
  const shade = group(D.treepit, s => L.circle([s[0], s[1]], { radius: s[2] === '樹穴' ? 4.5 : 2.5, stroke: false, fillColor: '#1f7a3a', fillOpacity: .38, interactive: false }));
  const plan = group(D.sites, s => L.marker([s[0], s[1]], { icon: L.divIcon({ className: 'pin', html: s[3], iconSize: [34, 34] }), title: s[2], zIndexOffset: 900 }).bindPopup(`<b>${s[3]}｜${esc(s[2])}</b><p>${esc(s[4])}</p>${s[5] ? `<p>選點評分 ${s[5]} 分</p>` : ''}`));
  const routes = group(D.routes, r => L.geoJSON(r.g, { pane: 'line', style: { color: K.plan, weight: 5, dashArray: '9 7' } }).bindPopup(`<b>萬隆站到${esc(r.to)}</b><p>${r.m} 公尺，走路約 ${Math.round(r.min)} 分鐘</p>`));
  const cand = group(D.cand, c => dot([...c.p], '#f2a600', 7, `<b>第 ${c['排名']} 名 ${esc(c['名稱'])}</b><p>${c['總分']} 分</p>`, { color: K.ink }));
  const G = D.gap, RED = '#c62828';
  const parkPop = p => `<b>${esc(p[2])}</b><p>小型車 ${f(p[3])} 格</p><p>${esc(p[5])}</p><p>開放時間：${esc(p[6])}</p><p>${p[7] ? `離兩里的里界約 ${p[7]} 公尺` : '在兩里內'}</p>`;
  const parkL = k => group(D.parking.filter(p => p[4] === k), p => glyph(p, sq(k === '時' ? '#1b64be' : '#8b98a5', 'P'), parkPop(p)));

  const BUS = D.bus, PUR = '#6a3fa0';
  const busPop = p => `<b>${esc(p[2])}</b><p>${esc(p[3])}</p><p>停靠 ${p[4].length} 條路線：${esc(p[4].join('、'))}</p>`;
  const shopL = (k, html, word) => group(D.shops.filter(s => s[3] === k), s => glyph([s[0], s[1], s[2] || word], html, `<b>${esc(s[2] || word)}</b><p>${word}</p>`));
  // 四張圖：[代號, 按鈕名稱, 說明, 圖層清單]。圖層：[小標題] 或 [名稱, 圖例形狀, 顏色, 圖層, 預設開, 開啟時要做的事]
  const VIEWS = [
    ['have', '現況設施', '現在有哪些買菜和吃飯的地方。切換交通方式和時間，看範圍內的店家怎麼變化。', [
      ['買菜'],
      ['蔬果店', '', K.fresh, catL['蔬果零售'], 1], ['超市（營業登記）', 'sq', K.fresh, catL['超級市場'], 1],
      ['超級市場（市場處列管）', 'sq', K.deep, mkSuper(), 1], ['傳統市場（公有）', 'star', K.deep, mkMarket(), 1],
      ['肉品水產店', '', '#6fb1f0', catL['肉品水產零售'], 1],
      ['晚餐熟食'],
      ['便當自助餐（有蔬菜可以選）', 'tri', K.cooked, catL[COOK], 1], ['餐廳與小吃（蔬菜多寡看店家）', '', '#a8642a', catL['其他餐飲'], 1],
      ['便利商店', '', '#2f9e6b', catL['便利商店'], 0],
      ['其他店家'],
      ['飲料店', '', '#b07cc6', catL['飲料店'], 0],
      ['其他食品店（麵包、零食等）', '', '#8b98a5', catL['其他食品零售'], 0], ['其他零售', '', '#b9c2ca', catL['其他綜合零售'], 0],
      ['交通與環境'],
      ['YouBike 站', '', K.bike, yb, 0, loadLive], ['捷運車站', 'sq', K.ink, group(D.mrt, s => glyph(s, sq(K.ink), `<b>${esc(s[2])}</b>`)), 1],
      ['標線型人行道', 'sq', K.bike, L.geoJSON({ type: 'Feature', geometry: D.sidewalk, properties: {} }, { pane: 'line', renderer: lineR, style: { color: K.bike, weight: 1.5, fillOpacity: .7 } }), 0],
      ['行道樹遮蔭', '', '#1f7a3a', shade, 0],
      ['公園', '', K.park, group(D.park, s => dot(s, K.park, 7, `<b>${esc(s[2])}</b><p>${s[3] ? f(s[3]) + ' 平方公尺' : ''}</p>`)), 0],
      ['宗教團體', '', K.temple, group(D.temple, s => dot(s, K.temple, 6, `<b>${esc(s[2])}</b><p>${esc(s[3])}</p>`)), 0],
      ['範圍'],
      ['從萬隆站出發的等時圈', 'sq', '#84b9f3', iso, 1], ['里界與人口', 'box', K.ink, mkVillage(), 1]
    ]],
    ['bus', '公車站牌', '搭公車回家的人，下車後走路 5 分鐘內買得到什麼。點站牌看停靠的路線。', [
      ['公車'],
      ['公車站牌', 'sq', PUR, group(BUS.stops, p => glyph(p, sq(PUR, '公'), busPop(p))), 1],
      ['從站牌走路 5 分鐘的範圍', 'sq', '#c9b3e6', poly(BUS.iso, { color: PUR, weight: 1.5, fillColor: PUR, fillOpacity: .07 }), 1],
      ['從捷運萬隆站走路 5 分鐘的範圍', 'box', '#1b64be', poly(D.walk[5].g, { color: '#1b64be', weight: 2.5, dashArray: '6 5', fillOpacity: 0 }), 1],
      ['買菜'],
      ['超市（營業登記）', 'sq', K.fresh, shopL('超級市場', sq(K.fresh), '超市'), 1],
      ['蔬果店', '', K.fresh, group(D.shops.filter(s => s[3] === '蔬果零售'), s => dot(s, K.fresh, 6, `<b>${esc(s[2])}</b><p>蔬果店</p>`)), 1],
      ['肉品水產店', '', '#6fb1f0', group(D.shops.filter(s => s[3] === '肉品水產零售'), s => dot(s, '#6fb1f0', 5, `<b>${esc(s[2])}</b><p>肉品水產店</p>`)), 0],
      ['晚餐熟食'],
      ['便當自助餐', 'tri', K.cooked, shopL(COOK, tri, COOK), 1],
      ['範圍'],
      ['捷運車站', 'sq', K.ink, group(D.mrt, s => glyph(s, sq(K.ink), `<b>${esc(s[2])}</b>`)), 1], ['里界與人口', 'box', K.ink, mkVillage(), 1]
    ]],
    ['need', '服務缺口', '哪些地方走不到，以及我們建議補在哪裡。紅色是走路 3 分鐘內沒有便當自助餐的地方。', [
      ['有蔬菜的熟食'],
      ['走路 3 分鐘內沒有便當自助餐的地方', 'sq', RED, poly(G.gap_ck3, { color: RED, weight: 1, fillColor: RED, fillOpacity: .45 }), 1],
      ['便當自助餐走路 3 分鐘的範圍', 'sq', '#f9b48f', poly(G.ck3, { color: K.cooked, weight: 1.5, fillColor: K.cooked, fillOpacity: .13 }), 1],
      ['便當自助餐', 'tri', K.cooked, group(D.shops.filter(s => s[3] === COOK), s => glyph([s[0], s[1], s[2] || COOK], tri, `<b>${esc(s[2] || COOK)}</b><p>便當自助餐</p>`)), 1],
      ['傳統市場'],
      ['走路 10 分鐘內到不了傳統市場的地方', 'sq', '#7b1fa2', poly(G.gap_mk10, { color: '#7b1fa2', weight: 1, fillColor: '#7b1fa2', fillOpacity: .28 }), 0],
      ['傳統市場走路 10 分鐘的範圍', 'sq', '#84b9f3', poly(G.mk10, { color: '#1b64be', weight: 1.5, fillColor: '#84b9f3', fillOpacity: .2 }), 0],
      ['傳統市場（公有）', 'star', K.deep, mkMarket(), 1],
      ['我們建議補上的'],
      ['晚餐三站', '', K.plan, plan, 1],
      ['A、B 兩站走路 3 分鐘的範圍', 'box', K.plan, poly(G.ab3, { color: K.plan, weight: 2.5, dashArray: '6 5', fillColor: '#fff', fillOpacity: .35 }), 1],
      ['從萬隆站走過去的路線', 'sq', K.plan, routes, 0], ['候選地點評分', '', '#f2a600', cand, 0],
      ['範圍'],
      ['里界與人口', 'box', K.ink, mkVillage(), 1]
    ]],
    ['car', '停車供給', '兩里和周邊 800 公尺內登記的停車場。點 P 看車位數和收費。', [
      ['停車'],
      ['可以臨停的停車場（計時或計次）', 'sq', '#1b64be', parkL('時'), 1], ['只收月租的停車場', 'sq', '#8b98a5', parkL('月'), 1],
      ['開車順路買菜'],
      ['超市（營業登記）', 'sq', K.fresh, group(D.shops.filter(s => s[3] === '超級市場'), s => glyph([s[0], s[1], s[2]], sq(K.fresh), `<b>${esc(s[2])}</b><p>超市</p>`)), 1],
      ['超級市場（市場處列管）', 'sq', K.deep, mkSuper(), 1], ['傳統市場（公有）', 'star', K.deep, mkMarket(), 1],
      ['開車順路買熟食'],
      ['便當自助餐', 'tri', K.cooked, shopL(COOK, tri, COOK), 1],
      ['範圍'],
      ['里界與人口', 'box', K.ink, mkVillage(), 1]
    ]]
  ];

  const ROWS = {}, BOX = {};
  VIEWS.forEach(v => {
    const box = BOX[v[0]] = document.createElement('div'); box.hidden = true; ROWS[v[0]] = []; $('layers').append(box);
    v[3].forEach(r => {
      if (r.length === 1) { const h = document.createElement('h3'); h.textContent = r[0]; box.append(h); return; }
      const l = document.createElement('label'); l.className = 'lay';
      l.innerHTML = `<input type="checkbox"${r[4] ? ' checked' : ''}><span class="sw ${r[1]}" style="--c:${r[2]}"></span><span>${esc(r[0])}</span>`;
      const inp = l.firstChild, apply = () => { if (view === v[0] && inp.checked) { r[3].addTo(map); if (r[5]) r[5](); } else r[3].remove(); };
      inp.onchange = () => { apply(); syncAll(); }; box.append(l); ROWS[v[0]].push({ inp, apply });
    });
  });
  const syncAll = () => { const n = ROWS[view].filter(r => r.inp.checked).length, a = $('all'); a.checked = n === ROWS[view].length; a.indeterminate = n > 0 && !a.checked; };
  $('all').onchange = e => { ROWS[view].forEach(r => { r.inp.checked = e.target.checked; r.apply(); }); syncAll(); };

  const bar = (l, v, max, c, u = '') => `<div class="bar" title="${l}：${v}${u}"><span>${l}</span><i><u style="width:${100 * v / max}%;--c:${c}"></u></i><b>${f(v)}${u}</b></div>`;
  const readout = () => {
    if (view === 'need') {
      const p = G.pct;
      return `<div>兩里的面積裡</div><div class="big">${p.ck3}%</div><div>走路 3 分鐘內有便當自助餐</div><div class="bars">${bar('現況', p.ck3, 100, '#8b98a5', '%') + bar('加上 A、B', p.ck3ab, 100, K.cooked, '%') + bar('傳統市場', p.mk10, 100, K.deep, '%')}</div><p class="note">「傳統市場」是走路 10 分鐘內到得了公有市場的面積比例。超市和蔬果店走路 5 分鐘的範圍已經蓋住兩里全部，所以地圖上不另外畫。</p>`;
    }
    if (view === 'car') {
      const a = D.parking, h = a.filter(p => p[4] === '時'), inn = a.filter(p => !p[7]);
      return `<div>兩里和周邊 800 公尺內</div><div class="big">${a.length} 處停車場</div><div class="bars">${bar('可以臨停', h.length, a.length, '#1b64be', ' 處') + bar('只收月租', a.length - h.length, a.length, '#8b98a5', ' 處') + bar('在兩里內', inn.length, a.length, K.plan, ' 處')}</div><p class="note">兩里內只有 ${inn.length} 處，共 ${inn.reduce((s, p) => s + p[3], 0)} 格，其他都在里界外。受訪者 C 說車位難找，只能用租的。這裡不含路邊停車格和大樓自己的車位，也沒有即時的剩餘車位。</p><p class="note">從可以計時停車的停車場走路 3 分鐘內：${D.carshop.super15[1]} 家超市有 ${D.carshop.super15[0]} 家，走路 15 分鐘圈內的 ${D.carshop.cook15[1]} 家便當自助餐有 ${D.carshop.cook15[0]} 家，走路 10 分鐘圈內的 ${D.carshop.cook10[1]} 家便當自助餐只有 ${D.carshop.cook10[0]} 家。開車買菜停得到車，順路買熟食比較難。</p>`;
    }
    if (view === 'bus') {
      const t = BUS.sum, m = BUS.mrt5, v = [['便當自助餐', t[1], K.cooked], ['蔬果店', t[3], K.fresh], ['肉品水產', t[4], '#6fb1f0'], ['超市', t[2], K.fresh], ['傳統市場', t[5], K.deep]], mx = Math.max(...v.map(x => x[1]));
      return `<div>${BUS.by.length} 個公車站走路 5 分鐘內</div><div class="big">${f(t[0])} 家店</div><div class="bars">${v.map(x => bar(x[0], x[1], mx, x[2])).join('')}</div><p class="note">從捷運萬隆站出口走路 5 分鐘是 ${f(m[0])} 家店，超市 ${m[2]} 家，便當自助餐 ${m[1]} 家。搭公車可以選在不同的站下車，超市的選擇比較多，便當自助餐只多 ${t[1] - m[1]} 家。</p><p class="note">兩里和里界旁共 ${BUS.stops.length} 支站牌，${BUS.routes} 條路線停靠，都在羅斯福路和興隆路上，里的內部沒有站牌。這裡只算站牌周邊的店，沒有算班次和等車的時間。</p>`;
    }
    const c = D.counts[mode + time], word = mode === 'walk' ? '走路' : '騎腳踏車';
    const v = [['便當自助餐', c[COOK], K.cooked], ['蔬果店', c['蔬果零售'], K.fresh], ['肉品水產', c['肉品水產零售'], '#6fb1f0'], ['超市', c['超級市場'], K.fresh], ['傳統市場', c._market, K.deep]], mx = Math.max(...v.map(x => x[1]));
    return `<div>${word} ${time} 分鐘內</div><div class="big">${f(c.total)} 家店</div><div class="bars">${v.map(x => bar(x[0], x[1], mx, x[2])).join('')}</div><p class="note">其餘是餐廳、小吃、飲料店、超商等。早餐店只在早上營業，下班後用不到，沒有列入。超市依營業登記計算，和市場處列管的超級市場不同。${mode === 'bike' ? '騎腳踏車範圍跨到新北市，但只計算臺北市的店，數字偏低。地圖只畫兩里附近的店。' : ''}</p>`;
  };
  const update = fit => {
    const z = D[mode][time];
    [['mode', mode], ['time', String(time)], ['view', view]].forEach(([i, v]) => $(i).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === v)));
    VIEWS.forEach(v => { BOX[v[0]].hidden = v[0] !== view; if (v[0] === view) $('viewnote').textContent = v[2]; });
    $('havectl').hidden = view !== 'have';
    iso.clearLayers(); const g = L.geoJSON(z.g, { pane: 'area', renderer: areaR, interactive: false, style: { color: '#1b64be', weight: 2, fillColor: '#84b9f3', fillOpacity: .22 } }).addTo(iso);
    drawShops(); Object.values(ROWS).flat().forEach(r => r.apply());
    if (fit) map.fitBounds(view === 'have' ? g.getBounds() : L.geoJSON(D.village).getBounds().pad(view === 'car' ? .9 : view === 'bus' ? .45 : .25), { padding: [12, 12], animate: false });
    $('readout').innerHTML = readout(); syncAll();
  };
  const seg = (id, items, cb) => items.forEach(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = t; b.onclick = () => { cb(k); update(true); }; $(id).append(b); });
  seg('view', VIEWS.map(v => [v[0], v[1]]), k => view = k);
  seg('mode', [['walk', '走路'], ['bike', '騎腳踏車']], k => mode = k);
  seg('time', [['5', '5 分'], ['10', '10 分'], ['15', '15 分']], k => time = +k);
  const q = new URLSearchParams(location.search).get('view'); if (ROWS[q]) view = q;
  update(true);
  document.querySelectorAll('[data-go]').forEach(a => a.onclick = e => { e.preventDefault(); view = a.dataset.go; update(true); $('mapsec').scrollIntoView(); });

  const p = G.pct;
  $('b1').textContent = p.mk10 + '%'; $('b2').textContent = p.ck3 + '%'; $('b3').textContent = p.ck3ab + '%';
  const by = n => D.cand.find(c => c['名稱'] === n), A = by('萬和1號公園'), B = by('萬有2號公園');
  const why = c => [`候選地點第 ${c['排名']} 名，${c['總分']} 分`, `300 公尺內有 ${c['服務門牌']} 個兩里內門牌`, `離最近的 YouBike 站約 ${c['距YouBike']} 公尺`, `離最近的便當自助餐約 ${c['距自助餐']} 公尺`];
  const li = a => a.map(x => `<li>${x}</li>`).join('');
  $('whyA').innerHTML = li(why(A)); $('whyB').innerHTML = li(why(B));
  $('whyC').innerHTML = li(['在兩里交界，是搭捷運下班的出站點', `走路 5 分鐘內有 ${D.counts.walk5._youbike} 個 YouBike 站`, 'A、B 兩站走路都在 7 分鐘內']);
  $('after').innerHTML = bar('現況', D.cover.cooked[150], 100, '#8b98a5', '%') + bar('只加 B 站', D.cover.afterB[150], 100, K.cooked, '%') + bar('加上 A、B 兩站', D.cover.after[150], 100, K.cooked, '%');
  $('serve').textContent = Math.round(100 * D.cover.serve300 / D.cover.n) + '%';
  $('routes').tBodies[0].innerHTML = D.routes.map(r => `<tr><td>萬隆站到${r.to}</td><td class="n">${r.m} 公尺</td><td class="n">約 ${Math.round(r.min)} 分鐘</td><td class="n">${r.sw}%</td><td class="n">${r.pit} 處</td><td>${(r.sw < 40 ? '先確認哪些路段沒有實體人行道，再補畫標線' : '補上中斷的人行標線') + (r.pit ? '' : '；沿線沒有行道樹遮蔭')}</td></tr>`).join('');
  $('cand').tBodies[0].innerHTML = D.cand.map(c => { const s = D.sites.find(x => x[2] === c['名稱']); return `<tr${s ? ' class="pick"' : ''}><td>${c['排名']}. ${c['名稱']}${s ? `（入選 ${s[3]}）` : ''}</td><td class="n">${c['總分'].toFixed(1)}</td><td class="n">${c['服務門牌']}</td><td class="n">${c['距自助餐']} 公尺</td><td class="n">${c['距YouBike']} 公尺</td><td class="n">${c['樹穴數']}</td></tr>`; }).join('');
  $('shots').innerHTML = ['研究範圍與人口', '走路 15 分鐘內的買菜與熟食店家', '步行等時圈', '騎腳踏車等時圈', '買菜路線、人行道與樹穴', '候選地點評分（遮蔭多加分的版本）', '公車站牌走路 5 分鐘的範圍', '計時停車場走路 3 分鐘的範圍'].map((t, i) => `<figure><a href="maps/map${i + 1}.png"><img src="maps/map${i + 1}.png" alt="QGIS 地圖：${t}" loading="lazy" width="1637" height="1158"></a><figcaption>圖 ${i + 1}　${t}</figcaption></figure>`).join('');
})();
