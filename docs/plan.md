# 理智加载中 · 开发与验收计划

**提交截止时间为 2026 年 12 月 21 日 17:00。** 见《移动项目开发》12.3《期末要求》第 1、12 页。

| 日期 | 重点 | 验收内容 |
| --- | --- | --- |
| 12/14 | 需求与三页导航 | 从首页进入清单，按商品编号打开详情，编号无效时能返回 |
| 12/15 | F1 心愿接口、F2 草稿 | 核对新增与编辑请求，重启后检查草稿是否保留 |
| 12/16 | F3 心动曲线与决策 | 95→70→40 下降 55 分。再等等保留历史，放弃不产生回访 |
| 12/17 | F4 三次回访 | 核对月末到期时间、补评和改评。5→4→2 星显示下降 3 星 |
| 12/18 | F5 冷静期、F6 月报 | 新建议从 48 变为 72 小时，旧心愿不变。用明细核对实付和满意度均值 |
| 12/19 | 五页联调与真机演示 | 从新目录启动，测试空输入、超时、非法输入、重复提交，准备离线录屏 |
| 12/20 | 文档与答辩 | 核对需求、实现和测试记录，校对纸质稿与 PDF，完成查重和试讲 |
| 12/21 | 交付 | 核对公开仓库、源码压缩包、演示版本、开发文档及查重报告，保留提交回执 |

## 各阶段涉及的文件

小程序入口文件位于 `miniprogram/`，页面和工具分别放在 `pages/` 和 `utils/`。后端位于 `backend/`。

| 日期 | 小程序 | 服务端、测试与文档 |
| --- | --- | --- |
| 12/14 | `app.js`、`app.json`、`app.wxss`、`project.config.json`、`sitemap.json`、`assets/`、`data/examples.js`、`home/`、`list/`、`detail/` | `README.md`、`.gitignore`、`docs/requirements.md`、`docs/plan.md`、`docs/devlog.md`、`docs/checks.md`、`tests/navigation.test.js` |
| 12/15 | `config.js`、`api.js`、`drafts.js`、`home/`、`list/`、`detail/`、`profile/` | `requirements.txt`、`main.py`、`db.py`、`models.py`、`schemas.py`、`backend/tests/test_wishes.py`、`docs/api.md` |
| 12/16 | `heart-chart.js`、`format.js`、`detail/`、`home/`、`list/` | `main.py`、`schemas.py`、`backend/tests/test_decisions.py` |
| 12/17 | `review/`、`home/`、`detail/`、`app.json` | `rules.py`、`main.py`、`backend/tests/test_reviews.py`、`docs/api.md` |
| 12/18 | `home/`、`detail/`、`profile/` | `rules.py`、`reports.py`、`backend/tests/test_cooling.py`、`backend/tests/test_reports.py` |
| 12/19 | `offline.js`、`offline-rules.js`、`offline-seed.js`、`api.js` | `seed_demo.py`、`backend/tests/test_demo.py`、`tests/client.test.js`、`tests/flow.test.js`、`tests/offline.test.js`、`start.bat` |
| 12/20～21 | 核对最终版本 | `README.md`、`docs/api.md`、[开发记录](devlog.md)、[测试记录](checks.md)、`docs/defense.md` |
