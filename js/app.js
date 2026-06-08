// 主逻辑:加载数据 -> 计算 CIELAB / 最近 Pantone -> 渲染色卡、CIELAB 散点图、描述词、数据源表。

const CATS = {
  fashion: { label: '时装周 · 包+服饰', color: '#BB2649' },
  phone:   { label: '手机厂商配色',     color: '#0F4C81' },
  car:     { label: '汽车厂商车漆',     color: '#88B04B' }
};

let DATA = [];          // 富集后的数据
let activeCats = new Set(Object.keys(CATS));

async function boot() {
  // 数据由 data/colors.js 以 window.COLORS_DATA 注入(<script> 加载),可在 file:// 下直接打开。
  const raw = window.COLORS_DATA;
  if (!raw) throw new Error('未找到数据:请确认 data/colors.js 已加载');

  DATA = raw.items.map(item => {
    const lab = ColorUtils.hexToLab(item.hex);
    const near = ColorUtils.nearestPantone(item.hex, PANTONE_LIBRARY);
    return { ...item, lab, near };
  });

  document.getElementById('meta-note').textContent = raw.meta.note;
  document.getElementById('meta-title').textContent = raw.meta.title;
  document.getElementById('stat-count').textContent = DATA.length;
  document.getElementById('stat-years').textContent = '2021–2026';
  document.getElementById('stat-pantone').textContent = PANTONE_LIBRARY.length;

  buildFilters();
  renderAll();
}

function buildFilters() {
  const wrap = document.getElementById('filters');
  Object.entries(CATS).forEach(([key, c]) => {
    const b = document.createElement('button');
    b.className = 'chip active';
    b.style.setProperty('--c', c.color);
    b.innerHTML = `<span class="dot"></span>${c.label} <em data-c="${key}"></em>`;
    b.onclick = () => {
      if (activeCats.has(key)) { activeCats.delete(key); b.classList.remove('active'); }
      else { activeCats.add(key); b.classList.add('active'); }
      renderAll();
    };
    wrap.appendChild(b);
  });
}

function visible() {
  return DATA.filter(d => activeCats.has(d.category));
}

function renderAll() {
  Object.keys(CATS).forEach(k => {
    const el = document.querySelector(`em[data-c="${k}"]`);
    if (el) el.textContent = DATA.filter(d => d.category === k).length;
  });
  renderSwatches();
  renderScatter();
  renderDescriptors();
  renderTable();
}

/* ---------- 色卡网格 ---------- */
function renderSwatches() {
  const grid = document.getElementById('swatch-grid');
  grid.innerHTML = '';
  visible().forEach(d => {
    const txt = ColorUtils.readableText(d.hex);
    const card = document.createElement('div');
    card.className = 'swatch';
    card.style.background = d.hex;
    card.style.color = txt;
    const pan = d.pantone && d.pantone.official
      ? `${d.pantone.code} · 官方`
      : `${d.near.code} · 近似 ΔE ${d.near.deltaE.toFixed(1)}`;
    card.innerHTML = `
      <div class="sw-top">
        <span class="sw-cat" style="background:${CATS[d.category].color}">${CATS[d.category].label.split(' ')[0]}</span>
        <span class="sw-season">${d.season}</span>
      </div>
      <div class="sw-body">
        <div class="sw-name">${d.nameOriginal}</div>
        <div class="sw-zh">${d.nameZh} · ${d.brand}</div>
      </div>
      <div class="sw-foot">
        <span>${d.hex.toUpperCase()}</span>
        <span>L*${d.lab.L.toFixed(0)} a*${d.lab.a.toFixed(0)} b*${d.lab.b.toFixed(0)}</span>
      </div>
      <div class="sw-pan" style="border-color:${txt}33">${pan}</div>`;
    grid.appendChild(card);
  });
}

/* ---------- CIELAB a*-b* 散点图 (SVG) ---------- */
function renderScatter() {
  const host = document.getElementById('scatter');
  const W = 560, H = 560, pad = 44, R = 128; // a*,b* 轴范围 ±128
  const sx = a => pad + (a + R) / (2 * R) * (W - 2 * pad);
  const sy = b => H - pad - (b + R) / (2 * R) * (H - 2 * pad);

  let svg = `<svg viewBox="0 0 ${W} ${H}" class="scatter-svg" role="img" aria-label="CIELAB a*-b* 散点图">`;
  // 背景色域渐变(感知近似:横 a* 红绿,纵 b* 黄蓝)
  svg += `<defs>
    <linearGradient id="ax" x1="0" x2="1"><stop offset="0" stop-color="#1f9d55"/><stop offset="1" stop-color="#d12e5a"/></linearGradient>
    <linearGradient id="ay" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#2b6cff"/><stop offset="1" stop-color="#f5d300"/></linearGradient>
  </defs>`;
  svg += `<rect x="${pad}" y="${pad}" width="${W-2*pad}" height="${H-2*pad}" fill="#fafafa" stroke="#e3e3e3"/>`;
  // 网格
  for (let v = -100; v <= 100; v += 50) {
    svg += `<line x1="${sx(v)}" y1="${pad}" x2="${sx(v)}" y2="${H-pad}" stroke="#eee"/>`;
    svg += `<line x1="${pad}" y1="${sy(v)}" x2="${W-pad}" y2="${sy(v)}" stroke="#eee"/>`;
    svg += `<text x="${sx(v)}" y="${H-pad+16}" class="ax-t" text-anchor="middle">${v}</text>`;
    svg += `<text x="${pad-8}" y="${sy(v)+4}" class="ax-t" text-anchor="end">${v}</text>`;
  }
  // 轴
  svg += `<line x1="${sx(0)}" y1="${pad}" x2="${sx(0)}" y2="${H-pad}" stroke="#bbb"/>`;
  svg += `<line x1="${pad}" y1="${sy(0)}" x2="${W-pad}" y2="${sy(0)}" stroke="#bbb"/>`;
  svg += `<text x="${W-pad}" y="${sy(0)-8}" class="ax-l" text-anchor="end">+a* 红 →</text>`;
  svg += `<text x="${pad+4}" y="${sy(0)-8}" class="ax-l">← 绿 -a*</text>`;
  svg += `<text x="${sx(0)+8}" y="${pad+12}" class="ax-l">+b* 黄 ↑</text>`;
  svg += `<text x="${sx(0)+8}" y="${H-pad-6}" class="ax-l">↓ 蓝 -b*</text>`;

  // 点:半径随 L* 略变,描边表类别
  visible().forEach(d => {
    const r = 7 + d.lab.L / 100 * 6;
    svg += `<g class="pt" data-id="${d.id}">
      <circle cx="${sx(d.lab.a)}" cy="${sy(d.lab.b)}" r="${r}" fill="${d.hex}" stroke="${CATS[d.category].color}" stroke-width="2.5"/>
      <title>${d.nameOriginal} · ${d.nameZh}
L* ${d.lab.L.toFixed(1)}  a* ${d.lab.a.toFixed(1)}  b* ${d.lab.b.toFixed(1)}
${d.hex.toUpperCase()} · ${CATS[d.category].label}</title>
    </g>`;
  });
  svg += `</svg>`;
  host.innerHTML = svg;
}

/* ---------- 描述词区(按类别聚合) ---------- */
function renderDescriptors() {
  const host = document.getElementById('desc-zone');
  host.innerHTML = '';
  visible().forEach(d => {
    const block = document.createElement('div');
    block.className = 'desc-block';
    const chips = d.descriptorsZh.map((z, i) =>
      `<span class="dchip" title="${d.descriptors[i] || ''}">${z}<small>${d.descriptors[i] || ''}</small></span>`
    ).join('');
    block.innerHTML = `
      <div class="desc-head">
        <span class="desc-sw" style="background:${d.hex}"></span>
        <div><b>${d.nameZh}</b> <span class="muted">${d.nameOriginal} · ${d.brand}</span></div>
      </div>
      <div class="dchips">${chips}</div>`;
    host.appendChild(block);
  });
}

/* ---------- 数据源表 ---------- */
function renderTable() {
  const tb = document.querySelector('#src-table tbody');
  tb.innerHTML = '';
  visible().forEach(d => {
    const tr = document.createElement('tr');
    const pan = d.pantone && d.pantone.official
      ? `<span class="badge official">${d.pantone.code}</span><div class="muted">官方色号</div>`
      : `<span class="badge approx">${d.near.code}</span><div class="muted">近似 · ΔE2000 ${d.near.deltaE.toFixed(1)}</div>`;
    const img = d.image
      ? `<img class="prod-img" src="${d.image}" alt="${d.nameOriginal}" loading="lazy" onerror="this.onerror=null;this.src='${ColorUtils.swatchDataUri(d.hex)}'">`
      : `<img class="prod-img" src="${ColorUtils.swatchDataUri(d.hex)}" alt="色样">`;
    tr.innerHTML = `
      <td><span class="cat-tag" style="background:${CATS[d.category].color}">${CATS[d.category].label.split(' ')[0]}</span></td>
      <td><b>${d.nameOriginal}</b><div class="muted">${d.nameZh}</div></td>
      <td>${d.brand}<div class="muted">${d.product} · ${d.season}</div></td>
      <td><span class="hex-chip"><i style="background:${d.hex}"></i>${d.hex.toUpperCase()}${d.approx ? ' <em class="ap">近似</em>' : ''}</span></td>
      <td class="mono">L* ${d.lab.L.toFixed(1)}<br>a* ${d.lab.a.toFixed(1)}<br>b* ${d.lab.b.toFixed(1)}</td>
      <td>${pan}</td>
      <td><a href="${d.source.url}" target="_blank" rel="noopener">${d.source.title} ↗</a></td>
      <td>${img}</td>`;
    tb.appendChild(tr);
  });
}

boot().catch(e => {
  document.body.insertAdjacentHTML('afterbegin',
    `<div style="padding:24px;background:#fee;color:#900;font-family:sans-serif">加载失败:${e.message}</div>`);
});
