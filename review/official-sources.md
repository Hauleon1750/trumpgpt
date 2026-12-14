# V1.5 来源接入与核验边界

2026-12-13 按公开文档和 HTTPS 响应检查。只访问列出的文档、目录及人工选定的政府原件。不登录，不调用需要购买额度的接口，不收集社交时间线。可查看、可跨域读取和可转载是三件独立的事。

## 发现渠道

| 优先级及来源 | 已核对的接入条件 | V1.5 的处理 |
| --- | --- | --- |
| 1 · [白宫 X](https://x.com/WhiteHouse) | [白宫官网](https://www.whitehouse.gov/)链接该机构账号。账号可能转发、引述他人或发布无署名文字。 | 直达及手动粘贴。保留原有自愿加载的隔离时间线，不能从组件读取帖子。 |
| 2 · [特朗普个人 X](https://x.com/realDonaldTrump) | 个人账号不能证明每条内容都是本人逐字表述。公开内容是否可嵌入由平台决定。 | 直达、原帖链接和手工摘录。按帖子 ID 提醒重复，账号路径只作线索。 |
| 3 · [职务 X](https://x.com/POTUS) | [总统图书馆的交接说明](https://www.trumplibrary.gov/research/archived-social-media)指出机构与职务账号会移交。 | 直达、手动导入。核对任期、发帖日期、原始发言者和转发层级。 |
| 4 · [Truth Social](https://truthsocial.com/@realDonaldTrump) | [条款](https://help.truthsocial.com/legal/terms-of-service/)对自动系统、脚本访问、数据抽取有限制。未取得适用于本项目的公开读取许可。 | 仅打开用户选择的网页、粘贴链接与文字或选择本机图片。没有测试非公开接口。 |
| 5 · [白宫](https://www.whitehouse.gov/) | [官方 robots](https://www.whitehouse.gov/robots.txt)列出[站点地图](https://www.whitehouse.gov/sitemap_index.xml)，禁止通过站内搜索参数抓取。实测文章、视频地图 HTTP 200，无允许本项目的 CORS 响应头，根目录 `/feed/` 为 404。 | 按需读取公开的 `post` 或 `past_event` 子地图，仅取目录位置与修改时间。从 URL 得出的标签不是官方标题。视频页面不等于实录。 |
| 6 · [首届白宫存档](https://trumpwhitehouse.archives.gov/sitemap/sitemap.xml) | [访问说明](https://trumpwhitehouse.archives.gov/robots.txt)要求间隔 10 秒。月度目录有历史文献链接，响应的跨域值为字面量 `origin`，不匹配本站。 | 只读指定月份的单份公开地图，间隔限制同样适用。存档机构不等于原发布者。 |
| 6 · [GovInfo 总统文献 RSS](https://www.govinfo.gov/rss/dcpd.xml) | [GPO 官方目录](https://www.govinfo.gov/feeds)提供无需密钥的 RSS。检查时 HTTP 200、TTL 15 分钟、无允许跨域的响应头。另有[地图](https://www.govinfo.gov/sitemap/DCPD_sitemap_index.xml)。[开发者文档](https://www.govinfo.gov/developers)另列需要密钥的 API，本项目不用。 | 按需生成元数据候选，使用发布者在 RSS 指明的文献编号和 GovInfo 原件。RSS 的上架时间与原件标题下的讲话日期可能相差数周。 |
| 补充 · [Federal Register](https://www.federalregister.gov/developers/documentation/api/v1) | 官方文档明确无需 API key。总统文件分类请求 HTTP 200，JSON，`Access-Control-Allow-Origin: *`。页面说明网页版供查阅，正式法律版本须查 GPO 的 PDF。 | 手机主动刷新总统文件索引。只取标题、文号、刊登日和合规链接。排除未来刊登项，不能把机构文件或签署日期当作口头发言。 |

[X 计价说明](https://docs.x.com/x-api/getting-started/pricing)列明按用量收费。未确认面向这三个第三方账号的持续免费程序化读取额度或官方免费 RSS。[时间线](https://help.x.com/en/using-x/embed-x-feed)和[单帖嵌入](https://help.x.com/en/using-x/how-to-embed-a-post)仅用于符合条件的公开内容。保护、删除、登录、限流和浏览器策略都可能导致展示失败。此次没有向 X 时间线、帖子或 Truth Social 个人页面发出自动请求。遇到访问拒绝、429 或登录要求应停止，保留人工原始链接，不能改走代理或隐藏接口。

## 证据与使用权

- [现行白宫版权说明](https://www.whitehouse.gov/copyright/)和[首届白宫版权说明](https://trumpwhitehouse.archives.gov/copyright/)须逐项对照，尤其是第三方图片、音视频、稿件及转述。社交账号的公开可见性不授予再发布权。
- [OFR 的文献说明](https://www.govinfo.gov/help/cpd)将总统文献汇编列为白宫新闻秘书发布材料的官方出版物。发言通常对照录音或录像，缺失时会加注。以文首日期为准，核对正文换人、记者问题及末尾注记。[GPO 版权规则](https://www.govinfo.gov/about/policies#copyright)区分履行公务的政府作品及转载的第三方内容。只摘取可独立查证的短句，不复制原件、照片或整份社交内容。
- 任何目录条目、账号路径、自动识别、截图或外来 JSON 均不能证明真实性。保留原始链接、手动核实发布者、发言人、署名作者与转发者。缺任一必要证据或使用权时留在候选区。

## 两条特定线索

- **爱国者与共产主义者。** 检查了[2025](https://www.whitehouse.gov/presidential-actions/2025/11/anti-communism-week-2025/)和[2026](https://www.whitehouse.gov/presidential-actions/2026/11/anti-communism-week-2026/)反共产主义周文件，以及 [9 月 11 日](https://www.whitehouse.gov/videos/america-will-never-be-a-socialist-communist-country/)和 [9 月 13 日](https://www.whitehouse.gov/videos/america-will-never-be-a-communist-country/)的两个相关白宫视频页面。标题与这条线索不同。所检查的页面未提供能确认此句的逐字稿。[10 月 9 日的总统讲话](https://www.govinfo.gov/content/pkg/DCPD-202600690/html/DCPD-202600690.htm)提及爱国者及共产主义者，分处不同句段，不能拼成候选表述。
- **引进第三世界与成为第三世界。** 查阅了白宫[一月](https://www.whitehouse.gov/releases/2026/01/walz-is-wrong-president-trumps-immigration-policies-are-saving-lives/)、[三月](https://www.whitehouse.gov/releases/2026/03/america-first-in-action-u-s-records-net-negative-migration-across-every-metro-area/)、[十一月](https://www.whitehouse.gov/releases/2026/11/president-trumps-immigration-policies-are-saving-american-lives/)相关文件、[2025 年 6 月 11 日视频页](https://www.whitehouse.gov/videos/third-world-insurrection-riots-on-american-soil/)和[同名页面](https://www.whitehouse.gov/videos/third-world-insurrection-riots-on-american-soil-2/)。[10 月 7 日](https://www.govinfo.gov/content/pkg/DCPD-202600683/html/DCPD-202600683.htm)和[10 月 20 日](https://www.govinfo.gov/content/pkg/DCPD-202600730/html/DCPD-202600730.htm)实录中有相关英文词组，未出现与两段因果表述相符的连续原文。
- 两条均维持未核实。仍需可访问的首发帖、完整署名实录或有时间码的原始音视频，核对说话者、日期和上下文。未收录，未推断发言人。查证范围限于可合规读取的资料，不能据此认定这些话从未出现。

## V1.5 人工选材记录

本次查证限于原话身份、日期、英文措辞、语境和中文译文。引文里的自述、夸张、预测及评价不代表本站认定事实。根据 OFR 的出版说明和 GPO 的政府作品使用提示，仅摘录履行公务期间的讲话，保留原始标点和逐字用语。没有使用第三方照片、来稿、竞选宣传或未经授权的社交帖子。两处直接引语属于发言人自己演示的说法，语境中注明。每段 7–31 个英文词。

下表列出 2026 年的活动日和 GovInfo 上架日。2026-12-14 复核时，11 份原件的文首日期均与官方 MODS 元数据的 `dateIssued` 和台账活动日一致。`dateIngested` 与 RSS 的 `pubDate`（UTC）一致，表示 GovInfo 收录时间，不用于标注发言日，也不推断首次公开时间。点击上架日查看元数据。编号可直达 GPO 原件。段号从日期下第一段开始，含记者问句、小标题和其他人的发言。原文内嵌的换行不另计，使用政府 HTML 文本版的非空段落。未收录的 [DCPD-202600663](https://www.govinfo.gov/content/pkg/DCPD-202600663/html/DCPD-202600663.htm) 注明核验音频不可用。

| 活动日 / 文献日期 | GovInfo 上架日 | DCPD 编号 | 段号 | 选材与核对 |
| --- | --- | --- | --- | --- |
| 09-27 | [10-28](https://www.govinfo.gov/metadata/pkg/DCPD-202600646/mods.xml) | [646](https://www.govinfo.gov/content/pkg/DCPD-202600646/html/DCPD-202600646.htm) | 3 | 芝加哥机场谈总统杯，记者打招呼后的总统发言 |
| 09-29 | [10-29](https://www.govinfo.gov/metadata/pkg/DCPD-202600651/mods.xml) | [651](https://www.govinfo.gov/content/pkg/DCPD-202600651/html/DCPD-202600651.htm) | 1、9、47、49 | 梅隆礼堂介绍 America.gov，包括产品、设计团队、人工智能双关及现场媒体 |
| 09-29 | [10-29](https://www.govinfo.gov/metadata/pkg/DCPD-202600654/mods.xml) | [654](https://www.govinfo.gov/content/pkg/DCPD-202600654/html/DCPD-202600654.htm) | 230、253 | 白宫西翼问答，分别为阿莫代伊发言前和扎克伯格发言后的总统回应 |
| 10-07 | [11-09](https://www.govinfo.gov/metadata/pkg/DCPD-202600683/mods.xml) | [683](https://www.govinfo.gov/content/pkg/DCPD-202600683/html/DCPD-202600683.htm) | 60、107 | 椭圆形办公室谈薪水与送纪念币，舍去克鲁兹谈汉堡的原话 |
| 10-08 | [11-10](https://www.govinfo.gov/metadata/pkg/DCPD-202600689/mods.xml) | [689](https://www.govinfo.gov/content/pkg/DCPD-202600689/html/DCPD-202600689.htm) | 13、20 | 美国和平研究所颁奖，对听众和获奖者开玩笑，不推测未听清的回答 |
| 10-09 | [11-13](https://www.govinfo.gov/metadata/pkg/DCPD-202600690/mods.xml) | [690](https://www.govinfo.gov/content/pkg/DCPD-202600690/html/DCPD-202600690.htm) | 184 | 白宫东厅比较规划中的拱门和凯旋门，排除活动末尾他人模仿总统的段落 |
| 10-15 | [11-25](https://www.govinfo.gov/metadata/pkg/DCPD-202600711/mods.xml) | [711](https://www.govinfo.gov/content/pkg/DCPD-202600711/html/DCPD-202600711.htm) | 1、30、159 | 玫瑰园午餐会的入场音乐、自我评价和虚拟的纪念币二选一 |
| 10-19 | [12-03](https://www.govinfo.gov/metadata/pkg/DCPD-202600725/mods.xml) | [725](https://www.govinfo.gov/content/pkg/DCPD-202600725/html/DCPD-202600725.htm) | 18、19、71 | 玫瑰园活动的草地、坐垫和婴儿，逐段区分第一夫人与总统 |
| 10-19 | [12-04](https://www.govinfo.gov/metadata/pkg/DCPD-202600727/mods.xml) | [727](https://www.govinfo.gov/content/pkg/DCPD-202600727/html/DCPD-202600727.htm) | 220 | 白宫南草坪记者询问球费，回答先评价了球场 |
| 10-20 | [12-09](https://www.govinfo.gov/metadata/pkg/DCPD-202600730/mods.xml) | [730](https://www.govinfo.gov/content/pkg/DCPD-202600730/html/DCPD-202600730.htm) | 297、387 | 椭圆形办公室问答，区分同席人士的反应、记者的比喻和总统的回应 |
| 10-21 | [12-10](https://www.govinfo.gov/metadata/pkg/DCPD-202600733/mods.xml) | [733](https://www.govinfo.gov/content/pkg/DCPD-202600733/html/DCPD-202600733.htm) | 13 | 白宫东厅圆桌会议开场，介绍肖恩·凯恩克罗斯时的姓氏读音 |

[来源台账](sources.json)单列发言人、汇编出版机构、发布平台、活动日期、归属依据、权利说明、原件文本摘要，以及各 ID 对应的发言轮次起始段、节选段和中英内容摘要。只有上述逐条审阅的 ID 使用独立的 `approve` 步骤加入 V1.5 馆藏。任何目录项都不能自行写入台账。
