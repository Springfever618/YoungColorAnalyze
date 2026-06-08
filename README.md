# 近五年(2021–2026)全球流行色可视化 · 小样验证版

把国际时装周(包+服饰)、知名手机厂商、知名车厂的代表色采集下来,用 **CIELAB + Pantone** 标准可视化,并附带可点击溯源的数据源表(颜色原名 / 来源网址 / 产品图片)。

## 目录结构
```
26流行色c/
├─ index.html          # 页面入口
├─ css/style.css       # 样式
├─ js/
│  ├─ color-utils.js   # hex→CIELAB、CIEDE2000 色差、最近 Pantone 匹配
│  ├─ pantone-data.js  # 内置 Pantone 参考色卡库
│  └─ app.js           # 加载数据、渲染色卡/散点图/描述词/源表
├─ data/
│  ├─ colors.js        # 数据集(页面实际加载,window.COLORS_DATA,~22 条小样)
│  └─ colors.json      # 同内容 JSON 副本(可选,供数据交换用)
└─ README.md
```

## 如何打开
**直接双击 `index.html`** 即可在浏览器打开 —— 数据以 `<script>` 加载(`data/colors.js` 注入 `window.COLORS_DATA`),无需本地服务器、无 CORS 限制。

> 若想用纯 JSON 数据流(需本地服务器),`data/colors.json` 是内容一致的副本,可自行改造为 `fetch` 版本。

## 功能
- **色卡总览**:每张卡显示 hex、L*a*b*、Pantone(官方色号或近似匹配)。
- **CIELAB 散点图**:a*–b* 平面分布,点大小随 L*,描边色分类别,悬停看精确值。
- **宣传描述词**:各色在官方/媒体宣传中的描述词(中英对照)。
- **数据源表**:颜色原名、中文名、品牌产品、HEX、CIELAB、Pantone、来源网址、产品图片。
- 顶部按类别筛选(时装周 / 手机 / 汽车)。

## 颜色标准说明
- **CIELAB**:由 hex 经 sRGB→线性化→XYZ(D65 白点)→CIELAB 标准公式实时计算。
- **Pantone**:仅 Pantone 历年"年度代表色"为官方色号(标"官方");其余颜色按 **CIEDE2000** 色差在内置色卡库中匹配最接近色号(标"近似 + ΔE 值")。
- **approx 标记**:金属漆 / 钛金属 / 珠光等材质无法用单一 hex 精确表达,这类 hex 取自权威色彩库的近似值。

## 数据现状(小样验证)
当前 ~22 条,覆盖 2021–2026:时装周 11(含 Pantone 年度色 7 + SS25/SS26 趋势色)、手机 5(Apple / 三星)、汽车 6(保时捷 / 特斯拉 / 宝马 / 雪佛兰)。每条均带真实来源网址。
**产品图片**列目前多数以 CIELAB 色样占位,全量版将逐行接入真实产品照片(代码已实现 `<img>` 加载 + 失败回退色样)。

## 扩量到全量
在 `data/colors.json` 的 `items` 数组追加同结构对象即可,页面自动渲染。可扩充 `js/pantone-data.js` 的色卡库以提升 Pantone 匹配精度。
