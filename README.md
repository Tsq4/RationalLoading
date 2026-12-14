# RationalLoading · 理智加载中

记录想买一件商品时的理由和心动值，过几天再看自己还想不想买。

## 第一天 · 三页导航

用微信开发者工具导入 [miniprogram](miniprogram) 目录。项目使用占位 AppID，三条[示例心愿](miniprogram/data/examples.js)均为静态数据，无需启动后端。

1. 在首页点「查看心动清单」。
2. 选「复古球鞋」，详情页显示预估价 529 元、心动值 95 分和心动理由。
3. 点「返回心动清单」，再选拍立得相机或折叠露营椅，核对详情是否随商品切换。

在项目根目录运行 `node --test tests/navigation.test.js`，可检查页面注册、商品跳转和无效编号处理。

## 项目资料

[需求与规则](docs/requirements.md) · [开发计划](docs/plan.md) · [开发与 AI 协作记录](docs/devlog.md) · [测试记录](docs/checks.md)
