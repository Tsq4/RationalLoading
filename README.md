# RationalLoading · 理智加载中

记录想买的商品、价格和心动理由。当前版本提供首页、心动清单、心愿详情和我的四页，支持新建、查看、按状态筛选（全部、冷静中、待决定、已购买、已放弃）、编辑心愿，管理本地草稿。详情页支持心动曲线、等待进度、再等等、购买和放弃。

## 在微信开发者工具运行

导入 `miniprogram/`。分发包的 `project.config.json` 使用占位值 `touristappid`。真机预览时在本地副本配置自己的 AppID。首次启动为本机模式，清单初始为空。代码加载后可断网读写本机数据。

1. 在首页输入耳机，点“存草稿”。再保存一条书包草稿。
2. 在“我的”打开耳机，填写价格 299 元，心动值调到 95，加入清单。
3. 在清单筛选“冷静中”，打开耳机，编辑为 288 元，返回核对价格。回到“我的”确认只剩书包。
4. 在详情把心动值依次记为 70、40，查看曲线与下降 55 分的提示。选择“再等等”，确认分数保留。再用两件心愿分别试购买和放弃。
5. 退出后重新打开，检查心愿和草稿。删除草稿需要确认。

“我的”可以切换本机与接口模式。两份心愿互不同步，草稿共用当前设备的本地存储。新增成功或切换模式后，清单显示“全部”。从详情页返回会保留筛选。清除小程序缓存可能丢失本机数据。

## 电脑接口联调

在项目根目录、已激活的 Python 3.13 虚拟环境中运行以下命令。前端测试使用 Node.js 24。

```sh
python -m pip install -r backend/requirements-dev.txt
python -m pytest -q backend/tests
node --test tests/client.test.js tests/navigation.test.js
python -m uvicorn main:app --app-dir backend --port 8000
```

打开 [FastAPI 调试页](http://127.0.0.1:8000/docs)。在开发者工具切到接口模式，新增心愿后用 GET /wishes 核对。后端默认写入 backend/rational.db。真机无网时使用本机模式。

[需求与规则](docs/requirements.md) · [开发计划](docs/plan.md) · [接口说明](docs/api.md) · [开发记录](docs/devlog.md) · [测试记录](docs/checks.md)
