// 色彩科学工具:hex -> sRGB -> 线性RGB -> XYZ(D65) -> CIELAB,以及 CIEDE2000 色差。
// 全部为标准公式实现,无外部依赖。

const ColorUtils = (() => {
  function hexToRgb(hex) {
    const h = hex.replace('#', '').trim();
    const n = h.length === 3
      ? h.split('').map(c => c + c).join('')
      : h;
    return {
      r: parseInt(n.slice(0, 2), 16),
      g: parseInt(n.slice(2, 4), 16),
      b: parseInt(n.slice(4, 6), 16)
    };
  }

  // sRGB 分量(0-255) -> 线性化(0-1)
  function srgbToLinear(c) {
    const cs = c / 255;
    return cs <= 0.04045 ? cs / 12.92 : Math.pow((cs + 0.055) / 1.055, 2.4);
  }

  // 线性RGB -> XYZ,D65 白点,sRGB 矩阵
  function rgbToXyz({ r, g, b }) {
    const R = srgbToLinear(r), G = srgbToLinear(g), B = srgbToLinear(b);
    return {
      x: (R * 0.4124564 + G * 0.3575761 + B * 0.1804375) * 100,
      y: (R * 0.2126729 + G * 0.7151522 + B * 0.0721750) * 100,
      z: (R * 0.0193339 + G * 0.1191920 + B * 0.9503041) * 100
    };
  }

  // XYZ -> CIELAB,D65 参考白
  function xyzToLab({ x, y, z }) {
    const Xn = 95.047, Yn = 100.0, Zn = 108.883;
    const f = t => t > 0.008856 ? Math.cbrt(t) : (7.787 * t + 16 / 116);
    const fx = f(x / Xn), fy = f(y / Yn), fz = f(z / Zn);
    return {
      L: 116 * fy - 16,
      a: 500 * (fx - fy),
      b: 200 * (fy - fz)
    };
  }

  function hexToLab(hex) {
    return xyzToLab(rgbToXyz(hexToRgb(hex)));
  }

  // CIEDE2000 色差 (Sharma 等人公式)
  function deltaE2000(lab1, lab2) {
    const { L: L1, a: a1, b: b1 } = lab1;
    const { L: L2, a: a2, b: b2 } = lab2;
    const kL = 1, kC = 1, kH = 1;
    const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2);
    const Cbar = (C1 + C2) / 2;
    const Cbar7 = Math.pow(Cbar, 7);
    const G = 0.5 * (1 - Math.sqrt(Cbar7 / (Cbar7 + Math.pow(25, 7))));
    const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
    const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
    const deg = r => r * 180 / Math.PI;
    const rad = d => d * Math.PI / 180;
    const h1p = (Math.atan2(b1, a1p) === 0) ? 0 : (deg(Math.atan2(b1, a1p)) + 360) % 360;
    const h2p = (Math.atan2(b2, a2p) === 0) ? 0 : (deg(Math.atan2(b2, a2p)) + 360) % 360;
    const dLp = L2 - L1;
    const dCp = C2p - C1p;
    let dhp;
    if (C1p * C2p === 0) dhp = 0;
    else if (Math.abs(h2p - h1p) <= 180) dhp = h2p - h1p;
    else if (h2p - h1p > 180) dhp = h2p - h1p - 360;
    else dhp = h2p - h1p + 360;
    const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(rad(dhp) / 2);
    const Lbarp = (L1 + L2) / 2;
    const Cbarp = (C1p + C2p) / 2;
    let hbarp;
    if (C1p * C2p === 0) hbarp = h1p + h2p;
    else if (Math.abs(h1p - h2p) <= 180) hbarp = (h1p + h2p) / 2;
    else if (h1p + h2p < 360) hbarp = (h1p + h2p + 360) / 2;
    else hbarp = (h1p + h2p - 360) / 2;
    const T = 1 - 0.17 * Math.cos(rad(hbarp - 30))
      + 0.24 * Math.cos(rad(2 * hbarp))
      + 0.32 * Math.cos(rad(3 * hbarp + 6))
      - 0.20 * Math.cos(rad(4 * hbarp - 63));
    const dtheta = 30 * Math.exp(-Math.pow((hbarp - 275) / 25, 2));
    const Cbarp7 = Math.pow(Cbarp, 7);
    const RC = 2 * Math.sqrt(Cbarp7 / (Cbarp7 + Math.pow(25, 7)));
    const SL = 1 + (0.015 * Math.pow(Lbarp - 50, 2)) / Math.sqrt(20 + Math.pow(Lbarp - 50, 2));
    const SC = 1 + 0.045 * Cbarp;
    const SH = 1 + 0.015 * Cbarp * T;
    const RT = -Math.sin(rad(2 * dtheta)) * RC;
    return Math.sqrt(
      Math.pow(dLp / (kL * SL), 2) +
      Math.pow(dCp / (kC * SC), 2) +
      Math.pow(dHp / (kH * SH), 2) +
      RT * (dCp / (kC * SC)) * (dHp / (kH * SH))
    );
  }

  // 在 Pantone 库中找最接近色卡 (按 CIEDE2000)
  function nearestPantone(hex, library) {
    const lab = hexToLab(hex);
    let best = null, bestD = Infinity;
    for (const p of library) {
      const d = deltaE2000(lab, hexToLab(p.hex));
      if (d < bestD) { bestD = d; best = p; }
    }
    return { ...best, deltaE: bestD };
  }

  // 选取与背景对比度更高的文字色(黑/白)
  function readableText(hex) {
    const { r, g, b } = hexToRgb(hex);
    const L = (0.2126 * srgbToLinear(r) + 0.7152 * srgbToLinear(g) + 0.0722 * srgbToLinear(b));
    return L > 0.4 ? '#1a1a1a' : '#ffffff';
  }

  // 生成"产品色样"data-URI(带材质高光),作为缺图时的占位图
  function swatchDataUri(hex) {
    const txt = readableText(hex);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="90" viewBox="0 0 120 90">
      <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0" stop-color="#ffffff" stop-opacity="0.35"/>
        <stop offset="0.5" stop-color="${hex}" stop-opacity="0"/>
      </linearGradient></defs>
      <rect width="120" height="90" fill="${hex}"/>
      <rect width="120" height="90" fill="url(#g)"/>
      <text x="60" y="80" font-family="sans-serif" font-size="9" fill="${txt}" text-anchor="middle" opacity="0.7">色样(图片未获取)</text>
    </svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }

  return { hexToRgb, hexToLab, deltaE2000, nearestPantone, readableText, swatchDataUri };
})();
