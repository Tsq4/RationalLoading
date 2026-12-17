# RationalLoading · 理智加载中

在购物前记录想买的理由和心动值，过一段时间再做决定。买后在第 3 天、第 7 天和满 1 个自然月回看满意度。本版实现 F1～F4，累计统计排在下一阶段。

## 微信开发者工具与本机演示

导入 `miniprogram/`。原生微信小程序使用 JavaScript、WXML、WXSS 和 Canvas 2D。配置文件的 AppID 为 `touristappid`。真机预览请在本地试跑副本填写自己的 AppID。首次打开默认本机模式，个人清单为空。

1. **首页**存两份草稿。从**我的**继续填写其中一份，填入耳机、299 元、95 分，加入**心动清单**。提交成功只移除这一份草稿。
2. 筛选“冷静中”，进**心愿详情**编辑理由，再依次记下 70、40 分。看曲线，选择“再等等”并输入 2 小时。原来的三个分数应保留。
3. 选择“已购买”，核对实付金额和北京时间，确认后进**购后复盘**。已到期的阶段点选星级，再点确认。评价提交后只读。另用一件心愿试“不买了”，确认没有复盘入口。
4. 先联网完成预览、打开小程序并确认处于本机模式，随后断网操作。退出重开核对草稿和评价。提前在答辩手机上实测，保留离线录屏。微信首次扫码、下载或预览失效后的重新加载可能需要网络，请勿清除缓存。

### 准备一条练习记录

用独立的测试环境，录入名为“演示耳机”的虚构心愿，确认购买时把购买日期选在 40 天前。无需更改手机时钟。还可以用当天购买的另一件商品核对未到期状态。

## 电脑启动后端

在项目根目录运行。示例使用 Windows PowerShell，Python 3.13 和 Node.js 24。后端使用 FastAPI、Pydantic、SQLAlchemy、SQLite 和 Uvicorn。

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r backend/requirements-dev.txt
.\.venv\Scripts\python.exe -m uvicorn main:app --app-dir backend --host 127.0.0.1 --port 8000
```

启动时自动建表，默认数据库为 `backend/rational.db`。可在启动前将环境变量 `RL_DB_PATH` 指向独立测试库。打开 [健康检查](http://127.0.0.1:8000/health) 和 [接口文档](http://127.0.0.1:8000/docs)。

1. 在电脑上的微信开发者工具查看 `miniprogram/config.js`，应为 `http://127.0.0.1:8000`。本地模拟器调试若被域名校验拦截，检查项目本地设置中的合法域名校验选项。手机的 127.0.0.1 指向手机本身。
2. “我的”切到接口模式，打开调试器 Network。在首页新增一件带独特名称的心愿，核对 `POST /wishes` 和 `GET /wishes` 返回 200，编号和价格与页面一致。
3. 用 40 天前的购买时间提交购买，再评一次星。核对 `POST /wishes/{id}/reviews` 的阶段和星级。退出详情重开，核对返回值。保留请求与页面截图。
4. 停止服务，重新进入清单应提示连接失败。恢复后点“重新加载”。两种模式的个人心愿独立，不自动同步，个人草稿共用本机存储。

## 自动化测试

在项目根目录另开终端。pytest 使用临时数据库，Node.js 模拟微信 API。

```powershell
.\.venv\Scripts\python.exe -m pytest -q backend/tests
node --test tests/client.test.js tests/navigation.test.js
```

[需求与设计](docs/requirements.md) · [计划](docs/plan.md) · [接口](docs/api.md) · [测试](docs/checks.md) · [开发记录](docs/devlog.md)
