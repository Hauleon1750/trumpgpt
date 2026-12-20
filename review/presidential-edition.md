# TrumpGPT V1.7 总统特别版使用手册

[打开 V1.7.0](https://hauleon1750.github.io/trumpgpt/) · [查看精选](https://hauleon1750.github.io/trumpgpt/archives.html#highlights) · [安装说明](https://hauleon1750.github.io/trumpgpt/about.html#install)

可按[本地运行说明](../README.md#本地运行与检查)在电脑试用。手机预览来自 Playwright WebKit，视口为 375 × 812 CSS 像素，像素比为 3。[真机验收清单](V1.7-handoff.md#iphone-13-mini-真机验收)单独记录。

TrumpGPT 是独立的双语政治讽刺与公开言论档案工具。美国政府和特朗普本人均未运营或背书。虚构总统使用原创台词，档案馆提供有出处的原文。两者均可在本机使用，无需账号、生成式模型或付费 API。

## 先问一句，再查原话

| [首页](previews/edition/edition-home.png) | [深色混合对话](previews/edition/edition-chat.png) |
| --- | --- |
| <img src="previews/edition/edition-home.png" width="280" alt="双语首页的场景、回答方式和名场面入口"> | <img src="previews/edition/edition-chat.png" width="280" alt="火星问题下分开显示的红色虚构回答和绿色署名引言"> |

1. 选「总统问答 → 混合互动」，输入 **特朗普谈火星**。红色「虚构喜剧」是作者写的笑话。向上滑动，绿色「真实引言」会显示独立的原文、译文、日期、署名、语境和原件入口。相关引言不能证明笑话出自真人。
2. 追问「你确定吗？」听接话，再问「他真的说过吗？」查出处。换话题时请明确写出新主题和发言人。本地规则只能处理有限追问，检索不到时会提示未收录。可把长句改成「彭斯 商业火箭」这样的短语再试。
3. 「纯喜剧」默认只显示虚构回答，可点「查相关引言」。循环箭头只换笑话。「真实引言」只查馆藏。总统问答、记者会和白宫危机各自保留对话。
4. 点顶部 English、中英对照或中文，已有回答和出处保持不变。手输问题保留原文。可复制单条内容，或点「复制对话」复制当前可见记录。收起的引言不会随笑话复制。

## 找到原件并分享

| [总统名场面](previews/edition/edition-highlights.png) | [本机图片预览](previews/edition/edition-share.png) |
| --- | --- |
| <img src="previews/edition/edition-highlights.png" width="280" alt="20 条精选的年份、主题和随机浏览控件"> | <img src="previews/edition/edition-share.png" width="280" alt="带文献链接和中文译文标识的分享弹窗"> |

- 在首页打开「总统名场面」，或点「档案馆 → 精选」。浏览范围可从 20 条精选切到全部 124 条。选择年份和主题，左右翻页或点「随机一条」。若交集为空，可清除筛选。
- 点书签收藏，在「收藏」页查看。点开「延伸阅读」会看到各自独立的节选。查证时请打开原件，核对是谁在何时说话或发文。预备讲稿不能当作现场实录，机构文件的署名属于机构。发言人的判断和主张仍需另行查证。
- 名场面可分别复制英文、中文译文或中英对照，均带出处。要发图片，先切换语言，再点「图片」或聊天回复旁的图片图标。图片在设备上生成。点「保存图片」或长按预览图，随后由你选择分享目的地。生成失败时可复制文字。
- **两类图片分开保存。** [真实引言样张](previews/edition/trumpgpt-2018-carrots-recount-both.png)保留署名、日期、出处、上下文和译文标识。[虚构喜剧样张](previews/edition/trumpgpt-satire-both.png)明确标出虚构身份，不带个人提问或真人署名。分享时请保留完整标识。图片中的网址是文字，需要可点链接时请一并复制出处。

## 安装和离线

[关于页面预览](previews/edition/edition-about.png)说明项目身份、资料核验、隐私和安装。入口在首页「总统特别版」、安装说明及档案馆页脚。

- iPhone 请用 Safari 打开聊天首页，点「分享 → 添加到主屏幕」。若显示「作为网页 App 打开」，请开启。Android 请在 Chrome 菜单选「安装应用」或「添加到主屏幕」。
- 首次从实际使用的入口联网打开，等待缓存完成，再开飞行模式并重新打开。聊天、名场面、馆藏检索、图片生成和本机候选管理可离线使用。阅读外部原件、主动加载 X 或手动刷新联邦公报仍需联网，相关网站会收到连接请求。
- 页面跟随系统深浅色。导出的卡片保留纸色背景。若看到旧版，联网关闭旧页面再重新打开。请勿用清除网站数据的方式强制更新。

## 什么会保存

| 内容 | 本机保存方式 | 换设备或升级前 |
| --- | --- | --- |
| 聊天 | 默认关闭。点时钟 →「本机保存」并确认后，三个场景已有和后续已发送的对话存入本机。开启前离开页面可能丢失对话。 | 单独复制重要内容。关闭保存并确认会删除本机聊天副本。未发送草稿不会跨重启恢复。 |
| 候选、截图和核验备注 | 存在管理中心的独立数据库。只有本机整理进度，无法自行发布。 | 点「管理 → 文件 → 导出完整备份」，确认并在文件应用检查 JSON。恢复时先预览数量及冲突，再决定写入。 |
| 收藏、语言偏好、收集目录与检查状态 | 保存在当前浏览器或安装环境。 | 单独保留重要链接及进度。这些内容和聊天均不在候选备份里。 |

**网站本机存储和完整备份均未经应用加密。** 私有备份可能包含截图和备注，请勿提交到公开仓库或当作普通审核包发送。Safari 和主屏幕应用可能使用不同的存储空间。清除数据、卸载或系统回收都可能导致资料丢失。使用原设备、同一入口和原网址复查。出现保存暂停或容量不足时，先复制未保存的内容并备份候选。

每个场景最多 8 段聊天，每段最多 60 轮，三场景合计最多 240 轮。达到限制时先保留重要内容，再按需整理记录。更多步骤见[候选管理](manager.md)和[来源收集](collection.md)。

## 2027 年元旦揭幕文案

**以下是待批准的中英文文稿。** 只保存在仓库文档中，没有定时操作、倒计时或提前发布。

### 中文稿

**一只火鸡，为什么要求重新计票？**

2018 年的白宫感恩节火鸡赦免仪式上，特朗普拿两只火鸡之间的一场投票开了个玩笑。打开 TrumpGPT 总统特别版的「总统名场面」，读一读「胡萝卜」的故事，再回到[当年的讲话实录](https://trumpwhitehouse.archives.gov/briefings-statements/remarks-president-trump-national-thanksgiving-turkey-pardoning-ceremony-2/)看前后文。

新年第一问也可以交给虚构总统。红色看笑话，绿色查原话。中英文随时切换，喜欢的片段可以存成卡片。

TrumpGPT 是非官方政治讽刺项目，与美国政府及特朗普本人无隶属关系。原创喜剧均属虚构。

### English copy

**Why did a turkey demand a recount?**

At the 2018 White House turkey pardon, Donald Trump joked about a vote between two birds. Meet Carrots in Presidential Highlights, then read the [original transcript](https://trumpwhitehouse.archives.gov/briefings-statements/remarks-president-trump-national-thanksgiving-turkey-pardoning-ceremony-2/) for the full story.

Start the new year with a question for our fictional president. Read the comedy in red, check the record in green, and save a card in English, Chinese, or both.

TrumpGPT — Unofficial AI Satire. The comedy is fictional. This independent project is unaffiliated with the US government and Donald Trump.
