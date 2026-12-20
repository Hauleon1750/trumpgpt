# TrumpGPT — An Unofficial AI Satire

手机优先的中英双语政治喜剧 PWA。喜剧角色与回答均属虚构。总统言论档案馆单独呈现短引文、译文、发言人或发布机构、日期、文献类型、语境和原始文献。

## V1.7.0 · Presidential Edition

2026-12-20 · [开始聊天](https://hauleon1750.github.io/trumpgpt/) · [总统名场面](https://hauleon1750.github.io/trumpgpt/archives.html#highlights) · [档案馆](https://hauleon1750.github.io/trumpgpt/archives.html) · [管理中心](https://hauleon1750.github.io/trumpgpt/manager.html) · [收集](https://hauleon1750.github.io/trumpgpt/manager.html#collect) · [关于](https://hauleon1750.github.io/trumpgpt/about.html)

从 V1.6.0 升级时，用原来的浏览器或主屏幕入口联网打开，等更新完成后关闭旧页面再重开。在「关于」确认 V1.7.0。**请勿清除网站数据。** 聊天和收藏独立于候选备份。

[交付清单与测试成绩](review/V1.7-handoff.md) · [iPhone 真机验收](review/V1.7-handoff.md#iphone-13-mini-真机验收) · [使用手册和手机预览](review/presidential-edition.md) · [元旦揭幕文案草案](review/presidential-edition.md#2027-年元旦揭幕文案) · [版本记录](CHANGELOG.md) · [工程记录](review/V1.7-progress.md)

- 三个场景共 234 条双语喜剧素材，含 198 条常规回答、36 条接话。保留 V1.6 全部 216 条及其原编号。聊天使用本地规则，明确追问出处时优先查证。
- 「档案馆 → 精选」提供 20 条总统名场面，可切换到全部 124 条引言、52 份政府原件。支持按主题和年份查找、延伸阅读、收藏和复制。详见[来源与核验记录](review/edition-sources.md)。
- 真实引言与虚构笑话分别生成本地 PNG。页面支持三种语言显示方式和系统深色模式。聊天保存默认关闭。无账号、付费模型或远程生成式 AI。
- 本地运行后可打开[聊天页](http://localhost:8000/)、[总统名场面](http://localhost:8000/archives.html#highlights)和[关于及安装说明](http://localhost:8000/about.html#install)。

## V1.6.0 · 总统对话与讽刺喜剧互动

2026-12-14 发布。[开始聊天](https://hauleon1750.github.io/trumpgpt/) · [档案馆](https://hauleon1750.github.io/trumpgpt/archives.html) · [管理中心](https://hauleon1750.github.io/trumpgpt/manager.html) · [来源收集](https://hauleon1750.github.io/trumpgpt/manager.html#collect)

聊天使用本地规则和双语素材，无需账号、模型、密钥或付费服务。首次联网完成缓存后可离线使用。

1. 选择总统问答、记者会或白宫危机，再选「纯喜剧」「真实引言」或「混合互动」。三个场景各有独立对话。共 216 组双语喜剧素材，含 18 组专用接话。
2. 试试「特朗普谈火星 → 你确定吗？→ 他真的说过吗？」。第三轮会查证原话。红色虚构回答和绿色署名引言分开显示。只检索 V1.5 已审核的 82 条，引言卡给出原始文献。
3. 点右上角时钟查看记录，加号新建对话。默认仅在当前页面保留。主动开启「本机保存」才会把已发送的聊天存入本浏览器。记录未加密，关闭保存会请求确认并删除本机聊天副本。档案候选和收藏单独保存。

[手机操作、预览及验收结果](review/conversation.md) · [开发检查点](review/V1.6-progress.md) · [版本记录](CHANGELOG.md)

## v1.5.0 · 官方言论收集与核验中心

2026-12-14 · [打开收集中心](https://hauleon1750.github.io/trumpgpt/manager.html#collect) · [管理本机候选](https://hauleon1750.github.io/trumpgpt/manager.html) · [浏览档案馆](https://hauleon1750.github.io/trumpgpt/archives.html) · [喜剧问答](https://hauleon1750.github.io/trumpgpt/)

正式馆藏包含 **82 条节选、38 份政府原件**。新增 22 条来自 GovInfo 上的 11 份总统讲话及答记者问实录。原有 60 条、27 份来源记录和 36 条喜剧回复保留。

1. 点「真实言论 → 管理 → 收集」。主动刷新美国《联邦公报》的总统文件目录，或从电脑按需准备 GovInfo、白宫和国家档案馆的目录文件。已有目录条目可以点一次存入本机待核实队列。
2. 从 X 和 Truth Social 手动粘贴公开链接、原文或本机截图。可批量预览、查重和勾选。链接中的账号只作线索，程序不会抓取原帖或推断发言人。
3. 勾选候选，点「导出与审核」。仅有链接即可选择查证任务。复制任务不会发送给任何服务。审核包与私有备份分开，导入的资料无法自行获得核准状态。正式引文必须经独立复核、逐项批准和发布审阅。

**升级前请导出私有备份并妥善保管。** 备份未加密，含截图及核验备注。目录和查看标记与候选分开保存在本机，不随候选备份导出。避免清除网站数据。

[手机操作与七张预览](review/collection.md) · [来源条件与选材记录](review/official-sources.md) · [人工审核与定位](review/README.md#本地候选审核) · [工程检查点和验收](review/V1.5-progress.md) · [版本记录](CHANGELOG.md)

## v1.4.0 · 档案管理中心

2026-12-13 发布。[打开管理中心](https://hauleon1750.github.io/trumpgpt/manager.html) · [浏览正式档案馆](https://hauleon1750.github.io/trumpgpt/archives.html) · [返回喜剧问答](https://hauleon1750.github.io/trumpgpt/)

在「真实言论」页点「管理」，可以先存链接或截图，随后补齐原文、中文译文和出处。按进度、栏目、类型或平台整理候选。勾选后可导出审核包或复制 Codex 核实任务，网站不会自动发送。V1.4 的公开问答只检索当时已审核的 60 条引言。

**请定期导出私有备份。** 候选保存在当前浏览器的 IndexedDB 中，没有账号保护或云端同步。截图和核验备注只随明确确认的私有备份导出，该文件未加密。清除网站数据、卸载应用或系统回收空间可能导致资料丢失。初次联网完成缓存后可离线使用。

[手机操作与八张预览](review/manager.md) · [版本更新记录](CHANGELOG.md) · [三轮验收记录](review/V1.4-progress.md) · [人工审核流程](review/README.md#本地候选审核)

## v1.3.0 · Presidential Archives Expansion

2026-12-12 发布。本次从 12 条扩充到 60 条，加入中英检索、同主题追问、本地收藏及候选审核工具。喜剧与档案引文独立署名。保留 V1.2 的 36 条喜剧答复和语言偏好。

检索时区分讲话地点、发布平台与机构署名。例如，「在白宫」只匹配已经核对现场的讲话，「白宫官网」限定 WhiteHouse.gov，「白宫文件」限定机构文件。火星演说的实录在白宫官网，但讲话地点为美国国会大厦。

[手机馆藏](review/previews/mobile.png) · [中文问答](review/previews/ask.png) · [桌面馆藏](review/previews/desktop.png) · [资料来源与审核工具](review/README.md)

V1.3 与 V1.4 的馆藏有 60 条经核对的节选，来自 27 份文献。浏览页按核验日期倒序展示，同日按编辑顺序排列。每次展示六条，支持按年份、主题、发言人或机构、平台和文献类型筛选。随机浏览限于当前结果。收藏只保存本机的记录 ID。清除网站数据会一并清除收藏。

- 「引言问答」检索本地档案，每次返回一条完整节选。可输入「彭斯谈太空」「2019 日本 玉米」或 “Trump 2020 canvas”。同主题追问可用「还有其他类似的话吗？」或 “Any more?”。无匹配、没有更多引文时会分别提示。切换语言保留当前引文。
- 检索使用手工维护的中英词表与倒排索引。先限定署名和年份，再匹配原文、译文和主题，按字面匹配及关键词相关性排序。多个已知主题必须同时匹配。不能可靠识别的词可能导致漏检，尝试缩短提问或使用主题索引。检索无法判断一段话是否在全网存在，也不进行生成式推理。
- 三个喜剧模式各有 12 条本地答复，独立维护问答和草稿。Enter 发送，Shift+Enter 换行。可在回答下方点「查相关真实引言」。复制当前对话时，展开的引文单列署名、上下文与链接，虚构声明保留在开头。按显示语言复制，手输问题保留原文。
- 原文网站和自愿加载的白宫 X 动态需要联网。应用不含付费 API、账号、密钥或后端服务。

## 本地运行与检查

静态目录为 `docs/`，无构建步骤。使用 Python 3 启动本地静态服务器，在电脑打开 http://localhost:8000/ 。

```sh
python3 -m http.server 8000 --bind 127.0.0.1 --directory docs
```

打开[本地聊天页](http://localhost:8000/)或[收集页](http://localhost:8000/manager.html#collect)。自动化检查使用 Node.js 22.8+、Python 3.10+、Python Playwright 和系统 Chromium。升级和演练从 Git 临时提取历史静态文件，需要有 `896d7e6`、`c050449`、`c2409f9`、`65cbe5f`、`9b0b1b2`、`7df238c` 的本地历史和 `v1.4.0` 标签。浏览器测试默认使用 Chromium，安装 Playwright WebKit 后可为浏览器测试命令加上 `ARCHIVE_BROWSER=webkit`。两个引擎均断开本地服务器验证离线使用。X 组件仅在 Chromium 中模拟。

```sh
node --test --test-isolation=none tests/*.test.mjs
python3 -m unittest discover -s tests -p '*_test.py'
python3 tests/archive_browser.py
python3 tests/manager_browser.py
python3 tests/manager_journey.py
python3 tests/collection_browser.py
python3 tests/collection_journey.py
node tests/chat-score.mjs
python3 tests/chat_storage.py
python3 tests/chat_safety.py
python3 tests/conversation_browser.py
python3 tests/chat_upgrade.py
python3 tests/chat_journey.py
node tests/presidential-score.mjs --all
node tests/presidential-score.mjs --acceptance
python3 tests/highlights_browser.py
python3 tests/share_browser.py
python3 tests/edition_browser.py
python3 tests/edition_journey.py
```

管理和收集测试自带独立的本机服务器和全新浏览器环境。分别通过 `MANAGER_PREVIEWS` 和 `COLLECTION_PREVIEWS` 为对应的旅程脚本指定预览目录。收集旅程在临时副本中模拟录入与独立审核，不修改仓库资料。若日后编辑馆藏，按[核验步骤](review/README.md#govinfo-实录逐条定位)先检查原件。`python3 scripts/verify-sources.py` 不加 `--anchor` 时会联网核对登记的政府文献。该命令不连接社交平台。

[档案检索回归](tests/queries.json)含 78 例，按原始顺序和最新收录顺序分别检查首条 ID 或空结果。另有原文与译文查询、追问、审核和导出测试。

`--all` 用完整馆藏复测[开发前冻结的 96 题](tests/presidential-cases.json)，`--acceptance` 单独运行[开发后编写的 32 题](tests/edition-acceptance.json)。两者都只运行本地规则。给 `edition_journey.py` 设置 `EDITION_PREVIEWS` 目录可保存模拟手机截图和卡片。

## 发布与手机验收

[正式网站](https://hauleon1750.github.io/trumpgpt/) 由现有 GitHub Pages 从 `main/docs` 发布。推送开发分支不会更新正式站。每次更新应用或馆藏要递增 `docs/sw.js` 缓存版本，并把新增离线资源加入清单。旧页面不会被强制刷新，完成更新后重新打开页面加载新版。

安装和离线功能需要 HTTPS 或本机 localhost。升级时，请先导出并核对私有备份，联网打开原地址，等更新后关闭再重开。升级至 V1.7 时核对 124 条馆藏、历史引言编号、收藏、语言偏好、候选、截图和「收集」状态。不要清除网站数据。用 Safari 分享菜单添加到主屏幕，按[总统特别版真机清单](review/V1.7-handoff.md#iphone-13-mini-真机验收)及[收集页清单](review/collection.md#预览与验收范围)检查。Safari 和主屏幕 PWA 可能使用不同存储空间。Android Chrome 可从浏览器菜单安装或点页面的安装按钮。

### 从 V1.7 回退到 V1.6.0

出现重大故障时，保留现场记录并按以下步骤回退。

1. 保留 [v1.6.0 标签](https://github.com/Hauleon1750/trumpgpt/tree/v1.6.0)和提交 `7df238c814b76ed8023086a05d6fe4f82f3dba5a`。先复制重要对话、记录收藏链接和来源进度，再从「管理 → 文件」导出候选私有备份。该文件未加密，可含截图与备注，不包含聊天、收藏、语言和收集状态。
2. 维护者在干净的回退分支上只还原该版本的 `docs/`，给 `docs/sw.js` 分配未用过的缓存号，并在同一子路径验证后再提交发布审批。保留原版本历史和用户存储。**不要删除 IndexedDB、清空站点数据、卸载应用或关闭本机保存。**
3. V1.6 无法识别新增引言或接话时，可能隐藏部分记录或暂停保存。请勿按提示清除历史。回退期间先复制临时对话。恢复 V1.7 时再用新缓存号，在同一浏览器或主屏幕安装中联网重开，复查原编号、收藏、候选、截图、备注和来源检查状态。

### 回退到 V1.5.0

保留 [v1.5.0](https://github.com/Hauleon1750/trumpgpt/tree/v1.5.0) 对应的 `65cbe5f9ce1b13ce94761aba22a4088f9053d8c1`。**请勿清除站点数据、删除 IndexedDB 或卸载应用。** V1.5 不显示 V1.6 的本机聊天，数据保留在原有浏览器中。临时对话和未发送的内容不会跨刷新保留。

1. 提醒用户保存临时内容并导出候选私有备份。确认版本标签，在从 V1.6.0 建立的干净修复分支上执行 `git restore --source=v1.5.0 --staged --worktree -- docs/`。
2. 给 `docs/sw.js` 另设未用过的静态缓存号，例如 `v1.5.0-rollback-1`，将该文件加入同一提交。检查差异，在相同路径演练离线启动、三场景、候选和收藏，经审核发布回退提交。保留原标签和分支历史。
3. 恢复时还原该回退提交，另用新缓存号。在原网址、同一浏览器或同一主屏幕安装中核对已保存的聊天、原始引言编号、候选截图、备注、收藏、偏好与收集状态。

### 回退到 V1.4.0

[原始标签 v1.4.0](https://github.com/Hauleon1750/trumpgpt/tree/v1.4.0) 对应 `c2409f98c00d6e19972c18c42c8bda3adfe333ea`。旧编辑器无法完整保留新版的文献类型、作者、转发者等字段。线上回退时，恢复 V1.4 的公开页面、检索与 60 条馆藏，保留兼容新旧候选的 V1.5 管理组件和数据库。若故障在管理组件，先暂停编辑和导入，保留本机资料，勿用旧编辑器覆盖。

先提示使用者导出私有备份。在工作区干净、基线为 `v1.5.0` 的临时修复分支执行以下操作。只修改发布目录，不用旧脚本重建馆藏。

```sh
git restore --source=v1.4.0 --staged --worktree -- docs/archive-data.mjs docs/archives.html docs/archives.mjs docs/citation.mjs docs/data/quotes.json docs/search.mjs
```

在 `docs/sw.js` 将缓存版本改成未用过的值，例如 `v1.4.0-compat-1`，并将此文件加入同一提交。检查差异，在同一测试地址演练更新、管理中心导出、截图、备注、收藏和离线启动后再走发布流程。恢复新版时还原该回退提交，另用新缓存版本，例如 `v1.5.0-restore-1`，再核对 82 条和备份一致性。每次只清理本项目旧静态缓存，**不要删除 IndexedDB、清除站点数据、卸载 PWA 或改写历史**。下节仅用于历史版本 V1.4 回退 V1.3。

### 回退到 V1.3.0

回退基线为标签 `v1.3.0`，提交 `c0504490435fafa663a29d0344c01a330189d65f`。先提醒使用者从「文件」导出完整备份并核对文件。回退后管理入口暂时消失。**不要删除 IndexedDB、清除站点数据或要求用户卸载应用。** 同一设备、同一浏览器存储与同一安装路径恢复兼容版本后可以继续读取保留的候选，仍须防范系统回收和用户清理。

仅当干净工作区的 `main` 指向 `v1.4.0` 合并提交时，下列步骤才直接适用。若已有后续提交，先逐项审阅差异。使用还原提交，保留 V1.4 对私有导出文件的忽略规则及 X 组件的隔离检查。旧版组件页在单独访问时可能以站点自身权限加载第三方脚本。

```sh
git revert --no-commit -m 1 v1.4.0
git restore --source=v1.4.0 --staged --worktree -- .gitignore docs/x-feed.html
git diff --cached --name-only v1.3.0
git diff --cached --check
```

相对 `v1.3.0` 应只有 `.gitignore` 和 `docs/x-feed.html` 两处差异。核对 V1.3 的聊天、检索、旧版缓存与数据保留后，提交还原并按既有流程推送 `main`，无需改写分支历史或标签。恢复 V1.4 时还原该回退提交并重新验证。切换版本只更新当前应用的静态缓存。
