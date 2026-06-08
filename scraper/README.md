# 流行色数据采集 ETL(scraper)

用脚本把「颜色名 / hex / 官方描述词 / 官方图片」批量采集下来,计算 CIELAB 与最接近 Pantone,
**图片下载到本地**,生成网页直接读取的 `../data/colors.js`(与 `../data/colors.json`)。

> 为什么用脚本而不是手写:要达到「几百条 + 每条官网精确配图 + 描述词准确对应」,只能自动化。
> 图片存到本地后,网页加载不再受官网防盗链影响。

## 运行
```bash
cd scraper
pip install -r requirements.txt

python scrape_colors.py            # 仅用 seeds/ 精选种子(离线可跑,保证有输出)
python scrape_colors.py --online   # 额外联网抓取 Pantone 色卡库 + 各车厂色卡(上量到几百条)
python scrape_colors.py --online --limit 600
```
跑完刷新 `../index.html` 即可看到新数据(网页会自动加载 `data/colors.js`,无此文件则回退到内置数据)。

## 三个数据源(adapter)
| adapter | 联网 | 产出 | 准确度 |
|---|---|---|---|
| `seeds/*.json` | 否 | 团队维护的「品牌官网精确条目」 | 最高(人工核对官网) |
| Pantone 纺织色卡库 | 是 | 时装/纺织颜色标准 TCX/TPG,带官方色号+hex,量大 | 高 |
| 车厂色卡 | 是 | 按品牌抓车漆色名+hex+图 | 中高(依站点) |

## 上量到几百条的正确姿势
1. **优先扩充 `seeds/`**:每条带 `image_url`(官网该颜色实拍图)与 `source`,脚本会自动下载图、算 CIELAB、配 Pantone。格式见 `seeds/example_seed.json`。这是「官网精确配图 + 描述词准确」的可靠来源。
2. **开 `--online`**:Pantone 色卡库一项即可贡献数百条纺织标准色(时装分析的基准盘);车厂色卡按 `CAR_BRANDS` 列表逐个品牌抓。
3. 各站点 HTML 会变,**若某 adapter 抓取为 0**,打开 `scrape_colors.py` 按 `adapter_*` 里的注释微调 CSS 选择器 / URL(已用占位 URL 标出需替换处)。

## 字段schema(seeds 与输出)
```jsonc
{
  "category": "phone | car | fashion | pantone",
  "brand": "Apple", "product": "iPhone 16 Pro", "season": "2024",
  "week": "米兰",                       // 仅时装周(fashion)需要
  "nameOriginal": "Desert Titanium", "nameZh": "沙漠色钛金属",
  "hex": "#C6A684", "approx": true,      // 金属/钛/珠光漆为近似值时 true
  "pantone_official": "PANTONE 11-4201", // 仅有官方色号时填,否则脚本自动配最接近色卡
  "descriptors": ["warm","earthy"],      // 英文官方/媒体描述词
  "descriptorsZh": ["温暖","大地色"],     // 中文,与英文一一对应
  "source": {"title": "...", "url": "https://官网/出处"},
  "image_url": "https://官网该颜色实拍图.png"   // 脚本下载到本地;null 则网页用 CIELAB 色样
}
```

## 合规
脚本设了请求延时与磁盘缓存(`.cache/`),仅供研究/内部分析。请遵守目标站点 robots.txt 与服务条款,
图片版权归原站/品牌所有,商用前请自行确认授权。
