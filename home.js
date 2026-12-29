(() => {
  const D = window.DATA, C = D.counts, f = n => n.toLocaleString('zh-TW');
  const V = {
    shops15: f(C.walk15.total), shops10: f(C.walk10.total), market10: C.walk10._market + ' 處',
    cooked10: C.walk10['便當自助餐'], cookedpct: Math.round(100 * C.walk10['便當自助餐'] / C.walk10.total) + '%',
    yb10: C.walk10._youbike, park10: C.walk10._park, cookedin: D.in['便當自助餐'], doors: f(D.cover.n),
    busn: D.bus.by.length, bussuper: D.bus.sum[2], buscook: D.bus.sum[1], mrtsuper: D.bus.mrt5[2], cookbike10: C.bike10['便當自助餐'],
    carsuper: D.carshop.super15[1], carcookall: D.carshop.cook10[1], carcook: D.carshop.cook10[0]
  };
  document.querySelectorAll('[data-v]').forEach(e => e.textContent = V[e.dataset.v]);

  // 日常路徑：[停留點, 時間, 卡點說明]
  const P = {
    A: ['搭公車、捷運上班，晚餐多半自己煮', [['家', '早上 7:30 到 9:00'], ['公司', '白天，搭公車、捷運去'], ['離開公司', '下午 5 點前後，避開尖峰'], ['超市', '傍晚，走路約 5 分鐘', '品項賣完、價格高、要排隊'], ['回家煮飯', '傍晚到晚上', '家務占掉運動時間']]],
    B: ['搭公車上班，晚餐買外食', [['家', '早上 8 點多'], ['公司', '白天，搭公車去'], ['回到住家附近', '下班後，時間不固定'], ['麵店或便當店', '走路 10 分鐘內', '選擇少、蔬菜少'], ['回家', '晚上', '想運動，附近沒有運動中心']]],
    C: ['開車上班，負責買全家的外食', [['家', '早上 8 點前後，開車'], ['公司', '白天'], ['停車', '下班後，有時超過晚上 9 點', '車位難找，只能租'], ['買外食', '晚上', '便當很快吃膩'], ['回家', '晚上']]],
    D: ['公車上班、騎 YouBike 下班，晚餐自己煮', [['家', '早上 8:30 前後'], ['公司', '白天，搭公車去'], ['騎 YouBike', '傍晚，下班後', '路面不平、大路口難過'], ['順路拿團購的菜', '傍晚', '食材重，不想提著走'], ['回家煮飯', '晚上 6 點多']]],
    E: ['開車上班，較晚到家', [['家', '早上 7 點多'], ['開車經過公館', '早上', '路口塞車、紅燈多'], ['公司', '到晚上 7 點多'], ['回家吃飯', '晚上 8 點多'], ['運動、順路補貨', '晚上']]]
  };
  const who = document.getElementById('who'), box = document.getElementById('path');
  const show = k => {
    who.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k));
    box.innerHTML = `<p style="margin-top:18px"><b>受訪者 ${k}</b>：${P[k][0]}</p><ol class="route" style="--rc:var(--fresh)">` +
      P[k][1].map(([n, t, w]) => `<li${w ? ' class="stuck"' : ''}><b>${n}</b><span class="t">${t}</span>${w ? `<span class="why">${w}</span>` : ''}</li>`).join('') + '</ol>';
  };
  Object.keys(P).forEach(k => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.k = k; b.textContent = '受訪者 ' + k; b.onclick = () => show(k); who.append(b);
  });
  show('A');

  const bar = (l, v, c) => `<div class="bar" title="${l}：${v}%"><span>${l}</span><i><u style="width:${v}%;--c:${c}"></u></i><b>${v}%</b></div>`;
  document.getElementById('cover').innerHTML = bar('蔬果店、超市或市場', D.cover.veg[150], 'var(--fresh)') + bar('便當自助餐', D.cover.cooked[150], 'var(--cooked)');
})();
