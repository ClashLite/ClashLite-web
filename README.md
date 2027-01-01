# Clash Lite 官网

[Clash Lite](https://github.com/ClashLite/Clash-Lite) 的官网，由 GitHub Pages 发布：<https://clashlite.github.io/ClashLite-web/>

纯静态页面，没有构建步骤。浏览器直接加载仓库里的文件，`main` 分支推送后几分钟内生效。

## 目录

```
index.html        首页：首屏、交互演示、功能介绍和各页面入口
download.html     下载页：全部安装包、版本通道和安装说明
changelog.html    更新日志：全部正式版的更新内容
guide.html        使用手册（摘要，完整版链接到 Clash-Lite 仓库的 docs/GUIDE.md）
faq.html          常见问题
brand.html        品牌资源、图标、壁纸与分享图
status.html       服务可用性与最近事件
release.html      稳定版和预览版发布检查
benchmark.html    性能实验室，展示各平台采样、启动耗时和包体积
rules.html        规则中心，查询分流规则并导出 YAML 片段
labs.html         实验中心，提供体验包、反馈入口和实测记录
roadmap.html      开发路线图，按阶段、模块和已标注的平台筛选
contributors.html 按仓库查看公开贡献者
404.html          支持根路径和 /ClashLite-web/ 子路径的错误页
update.json       应用内更新清单，由发版脚本生成
css/style.css     共用样式和主题颜色
css/sky.css       初晴和星夜的固定壁纸及动效
css/lake.css      首页布局
css/orbit.css     分流、主题对照、上手与社区
css/mac.css       macOS 交互演示
css/panels.css    演示内的订阅、连接、规则、日志、测试与设置
js/site.js        各页面共用：顶栏、语言切换、平台识别、读取 GitHub Releases
js/home.js        首页的下载按钮、版本卡片和演示状态
js/demo.js        本地模拟交互，不访问系统代理或真实订阅
js/geo.js         客户端侧栏图标和点阵地图数据
js/orbit.js       分流图、明暗对照、实测详情、Shields.io 社区统计
js/download.js    下载页的安装包列表
js/changelog.js   更新日志页的版本列表
js/sky.js         首屏主题选择和系统明暗切换
data/notes.json   GitHub 不可用时显示的历史更新日志
data/health.json  静态检测报告，可离线回退
data/benchmarks.json  桌面和 Android 内存样本、Windows 启动记录
data/rules.json       两个经过校验的规则版本
data/experiments.json 正式版附件体积和 CPUI 体验包信息
data/previews.json    八张公开截图的内容摘要与缓存版本
data/community.json   公开项目条目和贡献者快照
scripts/          本地预览、公共服务检测与离线测试
assets/           应用图标、山湖壁纸、桌面与 Android 演示截图
assets/marks/     演示用的网站图标及其许可证
```

## 下载列表

`js/site.js` 读取 Clash-Lite 最新正式版的发布文件。桌面下载默认选择正式版，Android 按可用的正式 APK 独立判断。正式发布面向 Android 9 及以上的 ARM64 设备。发布检查只要求 ARM64，历史版本如有其他 ABI 则逐个复核。CPUI 体验包从实验中心单独获取。安装包按文件名 `ClashLite-{版本}-{系统}-{架构}` 匹配 Windows、macOS、Linux 的 x64 与 ARM64 版本。新增系统、架构或格式时，同步修改 `js/site.js` 里的 `platforms` 和 `index.html` 里的下载菜单。

## 页面与文案

各页面的顶栏保持一致，首页页脚另有手册和日志入口。短文案用 `data-en` 属性保存英文；整段文字写成两份，分别带 `data-lang="zh"` 和 `data-lang="en"`，由样式按当前语言显示。语言选择保存在浏览器本地，切换页面后保持不变。

官网默认跟随系统明暗模式，也可以从顶栏选择“初晴”或“星夜”。选择保存在浏览器本地的 `clashlite-theme`。桌面演示的“系统”选项跟随官网主题。开启系统的“减少动态效果”后，壁纸保持静止。

## 官网维护

先读 [AGENTS.md](AGENTS.md) 和主仓库的[官网与生态同步规范](https://github.com/ClashLite/Clash-Lite/blob/Dev/docs/WEBSITE_SYNC.md)。网站展示已发布的功能。未发布的内容可以进入公开路线图或实验中心，不能直接改写正式版介绍。

| 内容 | 数据源与负责流程 | 检查时机 |
|---|---|---|
| 公开贡献者 | 组织项目与公开贡献列表，按账号 ID 去重 | 每天 00:17 UTC |
| 开发路线图 | GitHub Projects 公开看板，保留页面手动刷新与筛选 | 每 6 小时 |
| 规则中心 | 规则仓库 main 的提交历史，保留最近两个有效版本 | 每 6 小时 |
| 实验包与包体积 | 主仓库 Releases，CPUI 桌面实验与正式附件分开统计 | 每 6 小时及清单变动后 |
| 性能实验室 | 主仓库 main 审核通过的报告、采样文件和固定来源 | 每天 00:17 UTC |
| 产品截图 | 更新清单与 Releases 都确认的正式标签，限首页 8 张 WebP | 每天 00:17 UTC 及清单变动后 |
| 正式日志、更新通道 | 客户端原有发布流程维护 `data/notes.json`、`update.json` | 发布时 |
| 服务健康、Scoop 和 Homebrew | 独立的 [Website health](.github/workflows/health.yml) 和 `health-data` 分支 | 每 6 小时、清单变动及手动运行 |

每 6 小时的内容任务在 UTC 00:17、06:17、12:17、18:17 触发。GitHub 可能排队。`update.json` 触发指官网 main 收到该文件的推送。内容任务不写更新清单或历史日志。新发布说明沿用主仓库的 `[Android]:`、`[macOS]:`、`[Linux]:`、`[Windows]:`、`[桌面端]:` 和 `[全平台]:` 分组。官网按原分组展示，旧日志不回填。

**仍需人工维护**　首页与演示交互、手册、FAQ、下载矩阵、系统要求、资源菜单与品牌素材、中英文翻译、实验项目介绍和结论都要结合变化审核。先在客户端审查截图的内容和隐私，再随正式版发布。新增关联仓库先审查来源，再同步贡献者和资源列表。开发者在交付说明中列出影响、验证范围及未完成项。

### 更新流程

手动运行 [Sync website content](.github/workflows/sync-content.yml) 时可选全部或单个来源。`release` 同时核对实验数据、包体积及正式标签截图。默认只检查，取消 `dry_run` 才允许发布。工作流只读取公开接口与裸 Git 数据。CI 全程不执行上游项目脚本，下载的安装包也不会在 CI 中启动。

采集任务只读。单项异常保留原快照，其他有效数据可以继续发布。生成文件通过检查后再交给发布任务，白名单只有 `data/{community,benchmarks,rules,experiments,previews}.json` 和 `assets/{home,android}-{zh,en}-{light,dark}.webp`。检查源提交、重新拉取、逐项验证、运行回归测试，再进行普通快进推送。上游有新提交就停止并重新运行，不覆盖他人的修改。重复运行不会因为时间戳或工作流状态变化而新增提交。

发布任务只在官网 main 使用内置 `GITHUB_TOKEN` 的 `contents: write` 和 `pages: write` 权限，无需另设 PAT。沿用 main 根目录分支部署。自动提交后先复用同一提交的 Pages 构建。等待 12 秒仍未发现构建时，通过 [Pages 构建接口](https://docs.github.com/en/rest/pages/pages#request-a-github-pages-build) 补发一次部署请求。确认构建成功、提交号一致，并逐字节核对线上改动文件。若部署后检查失败，可在当前 main 重跑，内容未变化时会复核上次自动提交，无需制造空提交。部分来源不可用时查看末尾报告，修复来源后单独重试。任务不会修改客户端版本、仓库设置或发起客户端发布。

### 本地试运行与验证

使用 Python 3.12、Git 和 Node.js 22。依赖只用于验证图片与 DNS 数据。客户端和规则仓库可用 `--client`、`--rules` 传入任意本地 Git 目录。默认取同级目录的 `origin/main`，裸仓库取 `main`。先更新本地远程引用并确保正式标签可读。命令本身不会拉取或切换本地开发分支。

```sh
python -m pip install --only-binary=:all: -r scripts/requirements-sync.txt
python -B scripts/sync_content.py --scope all --dry-run
python -B scripts/sync_content.py --scope rules --rules ../ClashLite-Rules --dry-run
python -B -m unittest discover -s scripts -p 'test_*.py'
node --test scripts/test_*.js
for file in js/*.js scripts/*.js; do node --check "$file"; done
actionlint .github/workflows/*.yml
```

`--releases` 可指定公开发布列表的 JSON 文件。`--output` 只写入指定的站外新目录，`--write` 在本地更新已验证的快照。默认不写入。`--scope` 可选 `all`、`roadmap`、`contributors`、`rules`、`experiments`、`benchmarks`、`previews`、`release` 或 `frequent`。如需离线单项检查，先准备好本地 Git 对象与下载列表。保留了 `scripts/explore.py` 原有的本地写入入口。

浏览器验收覆盖初晴、星夜、跟随系统、中英文、桌面、平板和手机。检查键盘焦点、减少动画、筛选、弹窗、页面资源和网络失败回退。公共 JS 或 CSS 有改动时同步更新所有引用它的页面缓存版本。

## 社区数据

在网站根目录运行 `python -B scripts/community.py` 可重新生成社区快照。脚本只请求 GitHub 公开接口，数据完整取回后才替换本地文件。无需登录或提供令牌。

路线图先显示快照，点击「刷新」后再读取[公开开发看板](https://github.com/orgs/ClashLite/projects/1)。同步失败时保留上次可用的数据。网页只展示组织下可公开访问的 Issue 和 PR，不展示草稿和归档项。未填写平台的条目保留在全部事项中。项目反馈标题沿用提交者的原文。

贡献者来自客户端、官网、规则、Scoop、Homebrew 和组织社区仓库的 GitHub 公开贡献者列表。按账号 ID 去重，排除机器人、旧 Android 迁移仓库和上游分叉仓库。提交次数反映 GitHub 返回的公开统计，不涵盖所有测试、建议和答疑。

## 更新清单

Clash Lite 检查更新时先读 `update.json`，清单不可用或没有本机安装包时再查 GitHub Releases。应用只接受 Clash-Lite 发布页上的文件，且必须带 SHA-256 和大小。

不要手改这个文件。发版上传后，在 Clash-Lite 仓库里运行：

```sh
python3 scripts/update_manifest.py --tag v0.5.0 --dir artifacts \
  --notes changes.md \
  --merge ../ClashLite-web/update.json --output ../ClashLite-web/update.json
```

预览版标签（如 `v0.6.0-beta.1`）只进入预览通道，并保留当前稳定版。正式修复版（如 `v0.6.3-fix`）与普通正式版都进入稳定通道，替换旧稳定版并保留更高版本的预览包。清单为空数组 `[]` 时，应用直接使用 GitHub。

## 资源

顶栏「资源」提供品牌素材下载和 [Liquid Glass Compose](https://github.com/ershisiqiaomingyue/liquid-glass-compose) 的 GitHub 入口。该组件库用于 Android 和桌面端，官网仅链接到项目仓库。

品牌图标、角色和山湖原图保存在 `assets/brand/`，晴空蓝矢量图沿用 `assets/icon.svg`。整包下载在浏览器中按需生成 ZIP，包含原始素材、项目 LICENSE 和 NOTICE。品牌说明不改变各素材原有许可。

初晴、星夜和暮色壁纸原图均为 1983 × 793。浏览器按所选尺寸预览并导出 PNG，桌面和宽屏按比例放大裁切，手机在上方补足天空。2K 和 4K 是导出尺寸。暮色只在素材中提供。发布海报保留原有的 v0.6.3 标注。

## 性能实验室、规则中心和实验中心

从「探索」打开三个页面。所有采样、规则、体积和体验包信息都从站内 JSON 加载。浏览页面无需运行生成脚本。

- 性能实验室按每次采样的进程合计计算中位数。Windows 专用工作集、macOS 物理内存和 Android PSS 的口径不同。Android 记录来自 Dev 实测。切换平台和测试场景后可复制当前地址分享。
- 规则中心只在浏览器中查询和比较规则。默认导出补充片段，省略 `MATCH`。选择完整预设会带上兜底规则。片段不含节点，需合入自己的配置。已有规则检查仅解析常见的逐行规则，无法推断动态规则集、网段覆盖和实际连接结果。
- 实验中心按项目提供独立链接。CPUI 预览只列出发布记录中有大小和 SHA-256 的官方附件。页面上的版本与包体积均为生成时的快照。

### 经过审核的实测报告

在主仓库 `docs/benchmarks/YYYY-MM-DD[-短标识]/` 提交 `report.json` 和 `samples.csv`。目录标识使用小写英文、数字或短横线。只从 main 收录 `approved` 为布尔值 `true` 的完整报告。先由维护者核对设备、数据脱敏、测量命令、内核、版本和条件。修订时用新目录保留历史来源。旧四组记录继续使用各自的原始数据和测试说明。

下面只是格式示例，待审核且无真实测量值。字段应全部换成当次实测信息。`sha256` 取 Git 中 CSV 原始字节的 64 位小写十六进制摘要，可用 `git show HEAD:docs/benchmarks/目录/samples.csv | sha256sum` 在 Bash 中核对。

```json
{
  "schema": 1,
  "approved": false,
  "platform": "android",
  "date": "YYYY-MM-DD",
  "os": "Android 系统版本",
  "device": "设备型号和架构",
  "version": "主版本.次版本.补丁版本",
  "build": "构建类型与提交",
  "core": "内核版本",
  "metric": "pss_kib",
  "interval_s": 5,
  "method": {"zh":"测量工具、等待条件与进程范围", "en":"Tool, warm-up and included processes"},
  "network": {"zh":"本次网络条件", "en":"Network conditions"},
  "profile": {"zh":"合成配置及节点数", "en":"Synthetic profile and node count"},
  "groups": [
    {"phase":"open", "label":{"zh":"界面打开", "en":"Open"}, "count":5},
    {"phase":"closed", "label":{"zh":"关闭界面", "en":"Closed"}, "count":5}
  ],
  "sha256": "待填实际摘要"
}
```

| 系统 | `metric` | UTF-8 CSV 首行 |
|---|---|---|
| Windows | `private_commit_mib` | `phase,sample,app_private_mib,concord_private_mib,total_private_mib,app_commit_mib,concord_commit_mib,total_commit_mib` |
| macOS | `footprint_bytes` | `phase,sample,window_bytes,tray_bytes,concord_bytes,total_bytes` |
| Android | `pss_kib` | `phase,sample,ui_pss_kib,vpn_pss_kib,total_pss_kib` |

每份报告比较同一设备上两组等长样本，每组 2 至 2,000 条。`phase` 取组名，`sample` 从 1 连续递增。内存数值非负，合计须与进程分项相符。Windows 以 MiB 记录，允许合计有 0.1 MiB 的舍入差。macOS 和 Android 分别用字节和 KiB 整数。网站按采样顺序绘图、展示组内中位数和原始 CSV，不把不同系统的口径放在一起排名。新报告未通过校验时继续展示最近的有效记录。

规则中心仅接收能重建两套预设且文件路径、校验和、数量、DNS 和应用规则一致的提交。截图限正式版、同语言亮暗成对，校验尺寸、内容、元数据和格式。缓存索引按图像字节生成。正式包体积按版本、平台、架构和格式保留历史。CPUI 只收录明确标识该实验的 alpha 桌面包，忽略草稿、未完成上传、文件名或校验信息不匹配的附件。

## 服务与发布检查

两个页面共用一份报告。健康检查脚本只使用 Python 标准库，全部数据同步测试还需要上文列出的图片和 DNS 解析器。

```sh
python3 -B -m unittest discover -s scripts -p 'test_*.py'
python3 -B scripts/health.py --strict
```

- `scripts/health.py` 只读访问公开端点。默认将最新报告和最近 90 天的每日统计写到 `data/health.json`。可用 `--output` 指向其他文件。加 `--strict` 后，异常和需复核项都会在写完报告后返回非零退出码。
- 常规检测对照 GitHub 发布摘要、SHA256SUMS、线上更新清单和两种包管理器配置。对各包发起首字节请求，检查响应及文件大小。可选 `--verify-files` 会完整下载并逐个计算 SHA-256，单次流量可能超过 1 GB。两种方式都不会安装或执行下载的程序。
- 桌面与 Android 分开选取版本，旧版 Android 迁移包单独验证。Scoop 和 Homebrew 只跟随稳定版。与同通道上一版相比，文件增长超过 25% 且增加超过 1 MiB 时提示复核。
- 通过率按成功采样次数除以有效采样次数计算。未采样和无法判断的日期不计入。每日数据按 UTC 归档，事件起止时间是首次检测到异常和恢复的时间。超过 12 小时的报告会标为过期。
- `.github/workflows/health.yml` 在官网仓库的 `main` 分支启用后每 6 小时执行一次，也会在 `update.json` 更新时或手动触发时运行。工作流只向独立的 `health-data` 分支写入 `health.json`，需允许 GitHub Actions 写入此分支。网站优先采用较新的报告，访问不到数据分支时显示随站报告。本机和 Actions 的历史分开统计。

## 本地预览

```sh
python3 -B scripts/preview.py --port 4174
```

打开 <http://127.0.0.1:4174/> 或 <http://127.0.0.1:4174/ClashLite-web/>。无效路径会返回自定义 404。预览时点击服务状态页的「刷新」会在本机重新检测，同一分钟内重复请求复用结果。刷新只更新内存，不修改文件。静态官网上的「刷新」只重新读取最新报告。

下载列表和更新日志需要联网读取 GitHub。GitHub 接口限流时，下载按钮会退回到发布页链接，更新日志改用 `data/notes.json`。

## 部署

在仓库 Settings → Pages 中选择 Deploy from a branch，分支 `main`，目录 `/ (root)`。`.nojekyll` 让 GitHub Pages 原样发布全部文件。旧地址 <https://clashlite.github.io/Clash-Lite/> 会跳转到这里。

## 许可

页面代码沿用 Clash Lite 的 [PolyForm Noncommercial 1.0.0](LICENSE) 许可，另见 [NOTICE](NOTICE)。`assets/marks/` 中的第三方图标来自 Devicon，许可见 [LICENSE-devicon.txt](assets/marks/LICENSE-devicon.txt)，商标归各自所有者。

首页使用客户端的 [Lucide 图标](assets/LICENSE-lucide.txt) 与 [Twemoji 字体子集](assets/emoji/README.md)。明暗对照图由同步任务从正式标签的 `docs/preview/` 读取，保持同一语言的亮暗图片尺寸一致。

## Android 下载

首页、快捷菜单和下载页从 `update.json` 和[主仓库最近 30 个发布](https://github.com/ClashLite/Clash-Lite/releases)中选择最新的 ARM64 安装包。仅桌面端发布不影响 Android 可用版本。优先稳定版，只有预览版时标明预览。没有通过校验的 APK 时隐藏下载选项。Android 需要 9.0 及以上。

过渡版 `v0.6.2` 在[旧仓库](https://github.com/ClashLite/ClashLite-Android/releases/tag/v0.6.2)和主仓库提供同一份安装包，官网只展示主仓库的 APK 地址。0.1.x 仅能从旧地址升级，今后同步清单时保留这条记录。之后的新版本只从主仓库获取。旧版 Android 8 可能收到升级提示，无法安装，请保留旧版。

正式版附件名形如 ClashLite-0.6.2-android-arm64-v8a.apk，大小上限 128 MiB，须上传完成并具备 GitHub 返回的 SHA-256。预发布标签和文件名须使用相同后缀，并在 GitHub 标为预发布。签名和升级检查见[主仓库 Android 手册](https://github.com/ClashLite/Clash-Lite/blob/main/docs/ANDROID.md)。

首页的 Android 截图来自主仓库 docs/preview，对应 assets/android-{zh,en}-{light,dark}.webp。语言与主题跟随桌面演示，截图不含状态栏、节点名或 IP。
