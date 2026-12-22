(() => {
  const D = window.DATA, $ = id => document.getElementById(id), f = n => Number(n).toLocaleString('zh-TW');
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const FRESH = ['蔬果零售', '肉品水產零售', '超級市場'], COOK = '便當自助餐';
  const css = n => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const K = { cooked: css('--cooked'), fresh: css('--fresh'), bike: css('--bike'), plan: css('--plan'), park: css('--park'), temple: css('--temple'), deep: css('--deep'), ink: css('--ink') };
  let mode = 'walk', time = 10;

  const map = L.map('map', { preferCanvas: true, scrollWheelZoom: false, zoomSnap: .5 }).setView([25.0012, 121.5398], 16);
  map.on('click', () => map.scrollWheelZoom.enable()); map.on('mouseout', () => map.scrollWheelZoom.disable());
  L.tileLayer('https://wmts.nlsc.gov.tw/wmts/EMAP01/default/GoogleMapsCompatible/{z}/{y}/{x}', { maxZoom: 19, opacity: .75, attribution: '底圖：國土測繪中心' }).addTo(map);
  L.control.scale({ imperial: false }).addTo(map);
  map.createPane('area').style.zIndex = 350; map.createPane('line').style.zIndex = 380;
  const areaR = L.svg({ pane: 'area' }), lineR = L.canvas({ pane: 'line' });

  const dot = (p, c, r, pop, o = {}) => L.circleMarker([p[0], p[1]], { radius: r, color: '#fff', weight: 1, fillColor: c, fillOpacity: .95, ...o }).bindPopup(pop);
  const glyph = (p, html, pop, s = 18) => L.marker([p[0], p[1]], { icon: L.divIcon({ className: '', html, iconSize: [s, s] }), title: p[2] || '' }).bindPopup(pop);
  const sq = c => `<div style="width:18px;height:18px;background:${c};border:2px solid #fff;border-radius:3px;box-shadow:0 0 3px #0006"></div>`;
  const star = `<div style="font-size:26px;line-height:20px;color:${K.deep};text-shadow:0 0 3px #fff,0 0 3px #fff">★</div>`;
  const tri = `<svg width="18" height="17" style="display:block"><path d="M9 1 17 16H1Z" fill="${K.cooked}" stroke="#fff" stroke-width="1.5"/></svg>`;

  const shops = L.layerGroup(), iso = L.layerGroup().addTo(map), yb = L.layerGroup(), ybM = {};
  const ybPop = (s, live) => `<b>YouBike ${esc(s[2])}</b><p>總車位 ${s[4]} 個</p>` + (live ? `<p>現在可借 ${live.available_rent_bikes} 輛，可還 ${live.available_return_bikes} 位</p>` : '');
  D.youbike.forEach(s => { ybM[s[3]] = [s, dot(s, K.bike, 6, ybPop(s)).addTo(yb)]; });

  const drawShops = () => {
    shops.clearLayers();
    const col = mode === 'walk' ? 4 : 5;
    [...D.shops].sort((a, b) => (a[3] === COOK) - (b[3] === COOK) || FRESH.includes(a[3]) - FRESH.includes(b[3])).forEach(s => {
      const on = s[col] <= time, pop = `<b>${esc(s[2] || s[3])}</b><p>${esc(s[3])}</p><p>${on ? `在${mode === 'walk' ? '走路' : '騎腳踏車'} ${s[col]} 分鐘範圍內` : '不在目前範圍內'}</p>`;
      if (s[3] === COOK) { const m = glyph([s[0], s[1], s[2] || s[3]], tri, pop); m.setOpacity(on ? 1 : .35); m.addTo(shops); }
      else if (FRESH.includes(s[3])) dot(s, K.fresh, 6, pop, { fillOpacity: on ? .95 : .25 }).addTo(shops);
      else dot(s, '#8b98a5', 3, pop, { weight: 0, fillOpacity: on ? .75 : .18 }).addTo(shops);
    });
  };

  const village = L.geoJSON(D.village, {
    pane: 'area', renderer: areaR, style: { color: K.ink, weight: 3, fill: true, fillOpacity: 0 },
    onEachFeature: (x, l) => { const p = x.properties; l.bindTooltip(p['里'], { permanent: true, direction: 'center', className: 'vlabel' }).bindPopup(`<b>${p['里']}</b><p>人口 ${f(p['人口'])} 人，面積 ${p['公頃']} 公頃</p><p>15 到 64 歲 ${f(p['15到64歲'])} 人<br>65 歲以上 ${f(p['65歲以上'])} 人</p><p>115 年 11 月資料</p>`); }
  });
  const group = (a, fn) => L.layerGroup(a.map(fn));
  const R = D.range, r2 = k => [R[k]['研究範圍內'], R[k]['研究範圍內'] + R[k]['外擴500公尺內'] + R[k]['外擴1公里內']];
  const pop0 = D.village.reduce((s, v) => s + v.properties['人口'], 0);
  const url = i => `https://data.gov.tw/dataset/${i}`;
  // [編號, 名稱, 色票, 顏色, 圖層, 預設開, 計數, 發現, 用途, 機關, 資料集]
  const LAY = [
    [1, '超級市場（市場處列管）', 'sq', K.deep, group(D.super, s => glyph(s, sq(K.deep), `<b>${esc(s[2])}</b><p>市場處列管的超級市場</p>`)), 1, r2('super'), '兩里內沒有，最近的是萬和和花木兩處', '確認下班買菜的主要去處', '市場處', [121596]],
    [2, '傳統市場', 'star', K.deep, group(D.market, s => glyph(s, star, `<b>${esc(s[2])}</b><p>傳統市場</p>`, 24)), 1, r2('market'), '走路 10 分鐘內沒有市場處列管的市場，最近的是公有興隆市場', '說明為什麼要補傍晚買菜點', '市場處', [121593]],
    [3, '餐飲與食品店家', 'tri', K.cooked, shops, 1, r2('shops'), `店很多，但兩里內便當自助餐只有 ${D.in[COOK]} 家`, '計算買菜和熟食的選擇', '財政部', [9400]],
    [4, 'YouBike 站', '', K.bike, yb, 0, r2('youbike'), '站點密，適合幫忙載重物', '選點評分 20 分', '交通局', [137993]],
    [5, '捷運車站', 'sq', K.ink, group(D.mrt, s => glyph(s, sq(K.ink), `<b>${esc(s[2])}</b>`)), 1, r2('mrt'), '萬隆站就在研究範圍內', '等時圈起點、取物櫃地點', '捷運工程局', [121140]],
    [6, '標線型人行道', 'sq', K.bike, L.geoJSON({ type: 'Feature', geometry: D.sidewalk, properties: {} }, { pane: 'line', renderer: lineR, style: { color: K.bike, weight: 1.5, fillOpacity: .7 } }), 0, r2('sidewalk'), '兩里內只有 3 段；原始圖資混有其他標線，已先排除', '檢查買菜路線、選點評分 10 分', '交通管制工程處', [145867]],
    [7, '人行道樹穴', '', '#8a5a2b', group(D.treepit, s => dot(s, s[2] === '樹穴' ? '#8a5a2b' : '#c9a27a', 3, `<b>${s[2]}</b>`, { weight: 0 })), 0, r2('treepit'), '集中在羅斯福路等大馬路和學校周邊', '找出路面可能不平的路段、選點評分 10 分', '新建工程處', [134908]],
    [8, '公園', '', K.park, group(D.park, s => dot(s, K.park, 7, `<b>${esc(s[2])}</b><p>${s[3] ? f(s[3]) + ' 平方公尺' : ''}</p>`)), 0, r2('park'), '兩里內沒有，但緊鄰里界就有好幾處', '方案候選地點', '公園處', [128366]],
    [9, '宗教團體', '', K.temple, group(D.temple, s => dot(s, K.temple, 6, `<b>${esc(s[2])}</b><p>${esc(s[3])}</p>`)), 0, r2('temple'), '走路 10 分鐘內多是教會，宮廟只有 1 處', '方案候選地點，評分後不採用', '民政局', [121141]],
    [10, '里界與人口', 'box', K.ink, village, 1, ['2 里', '－'], `共 ${f(pop0)} 人，其中 15 到 64 歲 ${f(D.village.reduce((s, v) => s + v.properties['15到64歲'], 0))} 人`, '界定範圍、估計服務對象', '民政局', [121424, 136896]]
  ];
  const plan = group(D.sites, s => L.marker([s[0], s[1]], { icon: L.divIcon({ className: 'pin', html: s[3], iconSize: [34, 34] }), title: s[2], zIndexOffset: 900 }).bindPopup(`<b>${s[3]}｜${esc(s[2])}</b><p>${esc(s[4])}</p>${s[5] ? `<p>選點評分 ${s[5]} 分</p>` : ''}`));
  const routes = group(D.routes, r => L.geoJSON(r.g, { pane: 'line', style: { color: K.plan, weight: 5, dashArray: '9 7' } }).bindPopup(`<b>萬隆站到${esc(r.to)}</b><p>${r.m} 公尺，走路約 ${Math.round(r.min)} 分鐘</p>`));
  const cand = group(D.cand, c => dot([...c.p], '#f2a600', 7, `<b>第 ${c['排名']} 名 ${esc(c['名稱'])}</b><p>${c['總分']} 分</p>`, { color: K.ink }));
  const LAY2 = [['建議方案地點', '', K.plan, plan, 1], ['買菜路線', 'sq', K.plan, routes, 1], ['候選地點評分', '', '#f2a600', cand, 0], ['等時圈', 'sq', '#84b9f3', iso, 1]];

  const SETS = [];
  const row = (box, html, sw, c, ly, on, cb) => {
    const l = document.createElement('label'); l.className = 'lay';
    l.innerHTML = `<input type="checkbox"${on ? ' checked' : ''}><span class="sw ${sw}" style="--c:${c}"></span><span>${html}</span>`;
    const set = v => { v ? ly.addTo(map) : ly.remove(); if (v && cb) cb(); };
    l.firstChild.onchange = e => set(e.target.checked); box.append(l); set(on);
    SETS.push(v => { l.firstChild.checked = v; set(v); });
  };
  let live = false;
  const loadLive = async () => {
    if (live) return; live = true;
    try {
      const a = await (await fetch('https://tcgbusfs.blob.core.windows.net/dotapp/youbike/v2/youbike_immediate.json')).json(); let t = '';
      a.forEach(s => { const m = ybM[s.sno]; if (m) { m[1].setPopupContent(ybPop(m[0], s)); t = s.mday || t; } });
      $('ybnote').textContent = `YouBike 已更新為即時車輛數（${t}）。點站點看可借和可還數量。`;
    } catch { live = false; $('ybnote').textContent = 'YouBike 即時資料暫時讀不到，改顯示 2026 年 12 月 22 日的站點資料。'; }
  };
  LAY.forEach(l => row($('layers'), `${l[0]}. ${l[1]}`, l[2], l[3], l[4], l[5], l[0] === 4 && loadLive));
  LAY2.forEach(l => row($('layers2'), l[0], l[1], l[2], l[3], l[4]));

  const bar = (l, v, max, c, u = '') => `<div class="bar" title="${l}：${v}${u}"><span>${l}</span><i><u style="width:${100 * v / max}%;--c:${c}"></u></i><b>${f(v)}${u}</b></div>`;
  const update = fit => {
    const c = D.counts[mode + time], z = D[mode][time], word = mode === 'walk' ? '走路' : '騎腳踏車';
    [['mode', mode], ['time', String(time)]].forEach(([i, v]) => $(i).querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === v)));
    iso.clearLayers(); const g = L.geoJSON(z.g, { pane: 'area', renderer: areaR, interactive: false, style: { color: '#1b64be', weight: 2, fillColor: '#84b9f3', fillOpacity: .22 } }).addTo(iso);
    village.bringToFront(); drawShops(); if (fit) map.fitBounds(g.getBounds(), { padding: [12, 12], animate: false });
    const v = [['便當自助餐', c[COOK], K.cooked], ['蔬果店', c['蔬果零售'], K.fresh], ['肉品水產', c['肉品水產零售'], K.fresh], ['超市', c['超級市場'], K.fresh], ['傳統市場', c._market, K.fresh]], mx = Math.max(...v.map(x => x[1]));
    $('readout').innerHTML = `<div>${word} ${time} 分鐘內</div><div class="big">${f(c.total)} 家店</div><div class="bars">${v.map(x => bar(x[0], x[1], mx, x[2])).join('')}</div><p class="note">其餘是餐廳、飲料店、早餐店、超商等。超市依營業登記計算，和圖資 1 的列管超市不同。${mode === 'bike' ? '騎腳踏車範圍跨到新北市，但只計算臺北市的店，數字偏低；地圖只畫兩里附近的店。' : ''}</p>`;
  };
  // 情境：[名稱, 交通方式, 時間, 開啟的圖層（0 到 9 是十項圖資，10 方案地點，11 買菜路線，12 候選地點，13 等時圈）, 說明]
  const SC = [
    ['下班走路買菜', 'walk', 10, [0, 1, 2, 4, 9, 13], '走路 10 分鐘內的超市、傳統市場和店家。藍色圓點是蔬果、肉品水產和超市。'],
    ['買有蔬菜的熟食', 'walk', 10, [2, 4, 9, 10, 11, 13], '橘色三角形是便當自助餐。紅色 A、B、C 是我們建議補上的晚餐三站。'],
    ['騎腳踏車去市場', 'bike', 10, [0, 1, 3, 4, 9, 13], '騎腳踏車 10 分鐘內的傳統市場、超市和 YouBike 站。'],
    ['看晚餐三站', 'walk', 10, [4, 7, 9, 10, 11, 12], '候選地點的評分、入選的三站，以及從萬隆站走過去的路線。']
  ];
  const clearScene = () => $('scene').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', false));
  SC.forEach(sc => { const b = document.createElement('button'); b.type = 'button'; b.textContent = sc[0]; b.setAttribute('aria-pressed', false);
    b.onclick = () => { mode = sc[1]; time = sc[2]; SETS.forEach((fn, i) => fn(sc[3].includes(i))); update(true); clearScene(); b.setAttribute('aria-pressed', true); $('scenenote').textContent = sc[4]; };
    $('scene').append(b); });
  const seg = (id, items, cb) => items.forEach(([k, t]) => { const b = document.createElement('button'); b.type = 'button'; b.dataset.k = k; b.textContent = t; b.onclick = () => { cb(k); update(true); clearScene(); }; $(id).append(b); });
  seg('mode', [['walk', '走路'], ['bike', '騎腳踏車']], k => mode = k);
  seg('time', [['5', '5 分'], ['10', '10 分'], ['15', '15 分']], k => time = +k);
  update(true);

  $('tbl').tBodies[0].innerHTML = LAY.map(l => `<tr><td>${l[0]}. ${l[1]}</td><td class="n">${typeof l[6][0] === 'number' ? f(l[6][0]) : l[6][0]}</td><td class="n">${typeof l[6][1] === 'number' ? f(l[6][1]) : l[6][1]}</td><td>${l[7]}</td><td>${l[8]}</td><td>${l[10].map((i, n) => `<a href="${url(i)}">${n ? '人口' : l[9]}</a>`).join('、')}</td></tr>`).join('');
  const by = n => D.cand.find(c => c['名稱'] === n), A = by('萬和1號公園'), B = by('萬有2號公園');
  const why = c => [`候選地點第 ${c['排名']} 名，${c['總分']} 分`, `300 公尺內有 ${c['服務門牌']} 個兩里內門牌`, `離最近的 YouBike 站約 ${c['距YouBike']} 公尺`, `離最近的便當自助餐約 ${c['距自助餐']} 公尺`];
  const li = a => a.map(x => `<li>${x}</li>`).join('');
  $('whyA').innerHTML = li(why(A)); $('whyB').innerHTML = li(why(B));
  $('whyC').innerHTML = li(['在兩里交界，是搭捷運下班的出站點', `走路 5 分鐘內有 ${D.counts.walk5._youbike} 個 YouBike 站`, 'A、B 兩站走路都在 7 分鐘內']);
  $('after').innerHTML = bar('現況', D.cover.cooked[150], 100, '#8b98a5', '%') + bar('只加 B 站', D.cover.afterB[150], 100, K.cooked, '%') + bar('加上 A、B 兩站', D.cover.after[150], 100, K.cooked, '%');
  $('serve').textContent = Math.round(100 * D.cover.serve300 / D.cover.n) + '%';
  $('routes').tBodies[0].innerHTML = D.routes.map(r => `<tr><td>萬隆站到${r.to}</td><td class="n">${r.m} 公尺</td><td class="n">約 ${Math.round(r.min)} 分鐘</td><td class="n">${r.sw}%</td><td class="n">${r.pit} 處</td><td>${(r.sw < 40 ? '先確認哪些路段沒有實體人行道，再補畫標線' : '補上中斷的人行標線') + (r.pit ? '；檢查樹穴旁的路面' : '')}</td></tr>`).join('');
  $('cand').tBodies[0].innerHTML = D.cand.map(c => { const s = D.sites.find(x => x[2] === c['名稱']); return `<tr${s ? ' class="pick"' : ''}><td>${c['排名']}. ${c['名稱']}${s ? `（入選 ${s[3]}）` : ''}</td><td class="n">${c['總分'].toFixed(1)}</td><td class="n">${c['服務門牌']}</td><td class="n">${c['距自助餐']} 公尺</td><td class="n">${c['距YouBike']} 公尺</td><td class="n">${c['樹穴數']}</td></tr>`; }).join('');
  $('shots').innerHTML = ['研究範圍與人口', '走路 15 分鐘內的買菜與熟食店家', '步行等時圈', '騎腳踏車等時圈', '買菜路線、人行道與樹穴', '候選地點評分'].map((t, i) => `<figure><a href="maps/map${i + 1}.png"><img src="maps/map${i + 1}.png" alt="QGIS 地圖：${t}" loading="lazy" width="1637" height="1158"></a><figcaption>圖 ${i + 1}　${t}</figcaption></figure>`).join('');
})();
