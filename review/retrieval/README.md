# V1.7 本地检索实测

2026-12-15，语料锁定在 [V1.6.0](https://github.com/Hauleon1750/trumpgpt/tree/v1.6.0) 的 82 条引言。[96 道新题](../../tests/presidential-cases.json)在算法调整前随 `8872218` 推送。[原始引擎逐题输出](v16.json)保留漏答。[实测数据](bench.json)含浏览器版本、错误题号和实际返回的 ID。作者看过公开语料和题目，测试集不能代表开放域准确率。

**结论**　V1.7 不携带神经模型。E5 识别改述的能力有价值，但模型与分词器仍然要在终端运行。预先计算全部文档向量，节省的是重算 82 次的时间。仅分发这些向量不能把新问题转换到相同空间。公开静态站无模型下载、模型缓存、远程推理或遥测。

## 一次提问的结果

单轮 84 题包含 56 条有唯一目标的查询（其中 42 条改述），另有 14 条归属、时间或场所错误题和 14 条不相关题。以首条 ID 或正确拒答为准。两个引擎的答案相同。多轮的 12 组另用实际聊天引擎评分，避免让一个单句向量替代上下文。

| 方法 | 有答案命中 / 56 | 改述 / 42 | 反例误引 / 28 | 中文 / 38 | 英语 / 38 | 混合 / 8 | 总正确 / 84 |
|---|---:|---:|---:|---:|---:|---:|---:|
| V1.6 原规则 | 13 | 0 | 0 | 18 | 19 | 4 | 41 |
| BM25 强制首条 | 42 | 28 | 28 | 17 | 17 | 8 | 42 |
| 字符二元组 TF-IDF 强制首条 | 36 | 24 | 28 | 16 | 13 | 7 | 36 |
| E5-small 强制首条 | 49 | 40 | 28 | 21 | 22 | 6 | 49 |
| MiniLM 强制首条 | 45 | 35 | 28 | 18 | 19 | 8 | 45 |
| 原规则 + E5 限定回退 | 36 | 23 | 0 | 28 | 29 | 7 | 64 |
| 原规则 + MiniLM 限定回退 | 16 | 3 | 1 | 21 | 18 | 4 | 43 |
| 原规则 + BM25 或二元组限定回退 | 13 | 0 | 0 | 18 | 19 | 4 | 41 |

- 词法对照使用英文词和汉字二元组的 BM25，或按词内相邻字符计算 TF-IDF 余弦。不丢弃反例。模型与词法对照均用原文、中文、署名和主题构建索引。E5 使用 query/passage 前缀。两个模型都采用均值池化、归一化和 384 维点积。
- 强制首条只用于观察排序。限定回退保留 V1.6 已有回答，未命中时核对首条的角色、年份、现场、来源及文献类型。仅在第一名与第二名相对分差超过开发组所有错误候选的最大分差时才采用。每第三题另行计分。E5 在开发组 42/56，另组 22/28。MiniLM 仍将第 72 题租吸尘器配给了彭斯谈真空的发言。稀疏法有只命中一个无关文献的情况，分差达到 1，安全阈值拒绝了全部新增结果。该阈值是一次保守试验，不构成最佳可达性能的上限。
- 对公开原话，真实署名和不强行回答优先。不得用模型补写原文，不能把相似度检索称为生成式 AI。

## 性能与可用性

Linux 桌面 Chromium 156 和 Playwright WebKit 26.5，375×812，单线程 WASM，回环地址，不模拟公网带宽。用新进程加载，初始耗时不含公共题集读取。未得到 WebGPU adapter，因此无 GPU 加速数据。查询时没有网络依赖。实验页拒绝所有回环地址外的请求。数据都是合成题。

| 引擎 | 方法 | 初始化 ms | 首题 ms | 中位 ms | P95 ms | 进程组 RSS 峰值增量约 MiB |
|---|---|---:|---:|---:|---:|---:|
| Chromium | V1.6 | 75 | 4.14 | 1.06 | 2.36 | 58 |
| Chromium | BM25 | 8.6 | 0.46 | 0.03 | 0.23 | 49 |
| Chromium | 二元组 | 14.7 | 0.42 | 0.07 | 0.29 | 62 |
| Chromium | E5 | 3295 | 495 | 32.8 | 77.6 | 897 |
| Chromium | MiniLM | 3003 | 304 | 28 | 65.5 | 900 |
| WebKit | V1.6 | 36 | 1.8 | 0.80 | 2.07 | 134 |
| WebKit | BM25 | 3 | 0.27 | 0.07 | 0.20 | 79 |
| WebKit | 二元组 | 8 | 0.33 | 0.07 | 0.47 | 79 |
| WebKit | E5 | 4188 | 265 | 32 | 74 | 1132 |
| WebKit | MiniLM | 3195 | 554 | 35 | 80 | 1057 |

每种算法一次冷启动，84 题顺序执行。轻量算法每题 15 次取平均以减少计时器量化误差，模型每题一次。规则初始化含按需加载模块和预热。每 50 ms 采样测试进程子树 RSS，包含共享页重复计数、浏览器代码及本机自动化开销。数字仅作同环境压力对照。桌面 WebKit 成功运行不代表 iPhone 13 mini Safari 有足够内存，也未验证真机发热、系统回收或 Safari 具体版本。

- 基础规则及两个稀疏实验均无需下载权重。词法索引在内存构建，实验逻辑在本地 JS 模块内。原有 JSON 114,336 字节是共同输入。
- 预计算文档用时 E5 8.41 秒，MiniLM 8.30 秒。每份向量 125,952 字节。冷启动需另加载约 118.3 MB 权重、17.1 MB 分词器和 22.5 MB 运行库及配置。含预计算索引共 E5 158,035,225 字节、MiniLM 158,035,417 字节。按本机 HTTP 响应正文统计，未经 gzip，非实际蜂窝下载流量。实验在本地文件齐备后可重现，未给手机安装模型。
- 上游 [multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small) 标注 MIT，需随副本保留版权及许可文本。[paraphrase-multilingual-MiniLM-L12-v2](https://huggingface.co/sentence-transformers/paraphrase-multilingual-MiniLM-L12-v2) 和 [Transformers.js](https://github.com/huggingface/transformers.js) 使用 Apache-2.0，分发须附许可，保留声明、适用 NOTICE 并注明修改。[ONNX Runtime](https://github.com/microsoft/onnxruntime/blob/main/LICENSE) 使用 MIT，另核对第三方通知。两份 Xenova 转换仓库卡片标明基础模型，未单列转换件授权。这里只做本地测试，不将转换件、分词器或运行库再分发。若今后考虑发布，须先核对每一组件的来源、许可及依赖清单。

## 离线重现

测试依赖 Python、Playwright、psutil、Chromium 和 WebKit，无需 API 密钥。所有大文件均由实验者另置于项目外的全新 `LAB` 临时目录。工具不联网下载任何模型。实验服务器只监听回环地址，且只提供测试所需文件。

1. 在临时目录用 `npm pack --ignore-scripts @huggingface/transformers@3.7.6` 并从包中解出 `package/dist`。
2. 从公开仓库 [E5](https://huggingface.co/Xenova/multilingual-e5-small/tree/761b726dd34fb83930e26aab4e9ac3899aa1fa78) 和 [MiniLM](https://huggingface.co/Xenova/paraphrase-multilingual-MiniLM-L12-v2/tree/2c4055b12046f11709e9df2c122e59ffbdc2f900) 下载该修订的 `config.json`、`tokenizer.json`、`tokenizer_config.json` 和 `onnx/model_quantized.onnx` 到 `LAB/models/Xenova/模型名/`，保留子目录。脚本核对两份权重的 SHA-256。只跑词法实验可跳过前两步。
3. 在项目根目录运行下列命令。首次会生成临时向量，切换基准应改用新的实验目录。分支上的 V1.7 规则比较省略 `--baseline`，原始 82 条的顺序由 `original.json` 固定。

```sh
for method in rules sparse grams e5 mini
do
  for engine in chromium webkit
  do
    python3 scripts/bench-browser.py "$engine" "$method" "$LAB" --baseline
  done
done
python3 scripts/compare-retrieval.py "$LAB"
node tests/presidential-score.mjs
node tests/presidential-score.mjs --all
```
