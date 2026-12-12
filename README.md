# TrumpGPT — An Unofficial AI Satire

手机优先的中英双语政治喜剧 PWA。喜剧角色与回答均属虚构。总统言论档案馆单独呈现短引文、译文、发言人或发布机构、日期、文献类型、语境和原始文献。

## v1.3.0 · Presidential Archives Expansion

2026-12-12 发布。本次从 12 条扩充到 60 条，加入中英检索、同主题追问、本地收藏及候选审核工具。喜剧与档案引文独立署名。保留 V1.2 的 36 条喜剧答复和语言偏好。

检索时区分讲话地点、发布平台与机构署名。例如，「在白宫」只匹配已经核对现场的讲话，「白宫官网」限定 WhiteHouse.gov，「白宫文件」限定机构文件。火星演说的实录在白宫官网，但讲话地点为美国国会大厦。

[手机馆藏](review/previews/mobile.png) · [中文问答](review/previews/ask.png) · [桌面馆藏](review/previews/desktop.png) · [资料来源与审核工具](review/README.md)

当前馆藏有 60 条经核对的节选，来自 27 份文献。浏览页按核验日期倒序展示，同日按编辑顺序排列。每次展示六条，支持按年份、主题、发言人或机构、平台和文献类型筛选。随机浏览限于当前结果。收藏只保存本机的记录 ID。清除网站数据会一并清除收藏。

- 「引言问答」检索本地档案，每次返回一条完整节选。可输入「彭斯谈太空」「2019 日本 玉米」或 “Trump 2020 canvas”。同主题追问可用「还有其他类似的话吗？」或 “Any more?”。无匹配、没有更多引文时会分别提示。切换语言保留当前引文。
- 检索使用手工维护的中英词表与倒排索引。先限定署名和年份，再匹配原文、译文和主题，按字面匹配及关键词相关性排序。多个已知主题必须同时匹配。不能可靠识别的词可能导致漏检，尝试缩短提问或使用主题索引。检索无法判断一段话是否在全网存在，也不进行生成式推理。
- 三个喜剧模式各有 12 条本地答复，独立维护问答和草稿。Enter 发送，Shift+Enter 换行。可在回答下方点「查相关真实引言」。复制当前对话时，展开的引文单列署名、上下文与链接，虚构声明保留在开头。按显示语言复制，手输问题保留原文。
- 原文网站和自愿加载的白宫 X 动态需要联网。应用不含付费 API、账号、密钥或后端服务。

## 本地运行与检查

静态目录为 `docs/`，无构建步骤。使用 Python 3 启动本地静态服务器，在电脑打开 http://localhost:8000/ 。

```sh
python3 -m http.server 8000 --directory docs
```

下面的检查依次使用 Node.js 22.8+、Python Playwright 与 Chromium、Python 标准库。浏览器回归在本机的临时目录中用 Git 提取 V1.2 的 `docs` 以检查升级，因此要有基准提交 `896d7e6`。若已安装 Playwright WebKit，也可运行 `ARCHIVE_BROWSER=webkit python3 tests/archive_browser.py`。两种引擎都会在断开本地服务器后检查离线使用。X 模拟只在 Chromium 执行。最后一个命令联网核对已登记政府文献，不连接社交平台。

```sh
node --test --test-isolation=none tests/*.test.mjs
python3 tests/archive_browser.py
python3 scripts/verify-sources.py
```

[检索测试集](tests/queries.json)含 64 例。测试按原始顺序和最新收录顺序分别断言首条 ID 或空结果，并另行测试全部 60 对原文与译文、追问、审核和导出。

## 发布与手机验收

[正式网站](https://hauleon1750.github.io/trumpgpt/) 由现有 GitHub Pages 从 `main/docs` 发布。推送开发分支不会更新正式站。每次更新应用或馆藏要递增 `docs/sw.js` 缓存版本，并把新增离线资源加入清单。旧页面不会被强制刷新，完成更新后重新打开页面加载新版。

安装和离线功能需要 HTTPS 或本机 localhost。在已安装 V1.2 的 iPhone 联网打开一次，等更新后关闭再重开，核对 60 条及语言偏好。再用 Safari 分享菜单添加到主屏幕，检查中文选词、软键盘遮挡、滚动、剪贴板、收藏、断网启动与外链返回。Android Chrome 可从浏览器菜单安装或点页面的安装按钮。

### V1.2 回退路径

V1.2 基线为 `896d7e6060b528a3b736d3381decec96301f4efb`。在 `main` 仍为该发布合并提交时，如需回退，可使用 `git revert -m 1 v1.3.0` 新增一个还原提交。核对 `git diff --exit-code 896d7e6 HEAD -- docs` 及回归结果，再按原流程推送。无需强制推送或改写标签。回退后联网重开，检查缓存返回 V1.2。
