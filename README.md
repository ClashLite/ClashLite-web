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
data/community.json   公开项目条目和贡献者快照
scripts/          本地预览、公共服务检测与离线测试
assets/           应用图标、山湖壁纸、桌面与 Android 演示截图
assets/marks/     演示用的网站图标及其许可证
```

## 下载列表

`js/site.js` 读取 Clash-Lite 最新正式版的发布文件。首页和下载页的主按钮只提供桌面正式版，CPUI 体验包从实验中心单独获取。安装包按文件名 `ClashLite-{版本}-{系统}-{架构}` 匹配 Windows、macOS、Linux 的 x64 与 ARM64 版本。新增系统、架构或格式时，同步修改 `js/site.js` 里的 `platforms` 和 `index.html` 里的下载菜单。

## 页面与文案

各页面的顶栏保持一致，首页页脚另有手册和日志入口。短文案用 `data-en` 属性保存英文；整段文字写成两份，分别带 `data-lang="zh"` 和 `data-lang="en"`，由样式按当前语言显示。语言选择保存在浏览器本地，切换页面后保持不变。

官网默认跟随系统明暗模式，也可以从顶栏选择“初晴”或“星夜”。选择保存在浏览器本地的 `clashlite-theme`。桌面演示的“系统”选项跟随官网主题。开启系统的“减少动态效果”后，壁纸保持静止。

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

预览版标签（如 `v0.6.0-beta.1`）只进入预览通道，并保留当前稳定版。正式版会替换旧条目。清单为空数组 `[]` 时，应用直接使用 GitHub。

## 资源

顶栏「资源」提供品牌素材下载和 [Liquid Glass Compose](https://github.com/ershisiqiaomingyue/liquid-glass-compose) 的 GitHub 入口。该组件库用于 Android 和桌面端，官网仅链接到项目仓库。

品牌图标、角色和山湖原图保存在 `assets/brand/`，晴空蓝矢量图沿用 `assets/icon.svg`。整包下载在浏览器中按需生成 ZIP，包含原始素材、项目 LICENSE 和 NOTICE。品牌说明不改变各素材原有许可。

初晴、星夜和暮色壁纸原图均为 1983 × 793。浏览器按所选尺寸预览并导出 PNG，桌面和宽屏按比例放大裁切，手机在上方补足天空。2K 和 4K 是导出尺寸。暮色只在素材中提供。发布海报保留原有的 v0.6.3 标注。

## 性能实验室、规则中心和实验中心

从「探索」打开三个页面。所有采样、规则、体积和体验包信息都从站内 JSON 加载。浏览页面无需运行生成脚本。

- 性能实验室按每次采样的进程合计计算中位数。Windows 专用工作集、macOS 物理内存和 Android PSS 的口径不同。Android 记录来自 Dev 实测。切换平台和测试场景后可复制当前地址分享。
- 规则中心只在浏览器中查询和比较规则。默认导出补充片段，省略 `MATCH`。选择完整预设会带上兜底规则。片段不含节点，需合入自己的配置。已有规则检查仅解析常见的逐行规则，无法推断动态规则集、网段覆盖和实际连接结果。
- 实验中心按项目提供独立链接。CPUI 预览只列出发布记录中有大小和 SHA-256 的官方附件。页面上的版本与包体积均为生成时的快照。

需要刷新快照时，使用 Python 3.10 或更新版本。脚本读取同级目录 `ClashLite` 和 `ClashLite-Rules` 中指定的 Git 提交，版本固定在 `scripts/explore.py`。重建性能数据需要含 Android 报告的 Dev 提交。升级规则版本时检查对应分类和样例，更新测试记录时同步核对页面的设备、采样方法与实验结论。

```sh
python3 -B scripts/explore.py benchmarks
python3 -B scripts/explore.py rules
python3 -B scripts/explore.py experiments
```

可用 `all` 一次生成三份数据。生成实验数据默认读取 GitHub Releases，也可用 `--releases 文件名` 读取已保存的 API 返回列表。

快照检查随 Python 离线测试运行。使用 Node.js 18 或更新版本可单独运行 `node --test scripts/test_routing.js`，验证规则顺序、组名、查询与冲突提示。

## 服务与发布检查

两个页面共用一份报告。使用 Python 3.10 或更新版本，无需安装依赖。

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

首页使用客户端的 [Lucide 图标](assets/LICENSE-lucide.txt) 与 [Twemoji 字体子集](assets/emoji/README.md)。更换明暗对照图时同步复制客户端仓库的 `docs/preview/home-*.webp`，保持每种语言的两张图尺寸一致。

## Android 下载

首页、快捷菜单和下载页从 `update.json` 和[主仓库最近 30 个发布](https://github.com/ClashLite/Clash-Lite/releases)中选择最新的 ARM64 安装包。仅桌面端发布不影响 Android 可用版本。优先稳定版，只有预览版时标明预览。没有通过校验的 APK 时隐藏下载选项。Android 需要 9.0 及以上。

过渡版 `v0.6.2` 在[旧仓库](https://github.com/ClashLite/ClashLite-Android/releases/tag/v0.6.2)和主仓库提供同一份安装包，官网只展示主仓库的 APK 地址。0.1.x 仅能从旧地址升级，今后同步清单时保留这条记录。之后的新版本只从主仓库获取。旧版 Android 8 可能收到升级提示，无法安装，请保留旧版。

正式版附件名形如 ClashLite-0.6.2-android-arm64-v8a.apk，大小上限 128 MiB，须上传完成并具备 GitHub 返回的 SHA-256。预发布标签和文件名须使用相同后缀，并在 GitHub 标为预发布。签名和升级检查见[主仓库 Android 手册](https://github.com/ClashLite/Clash-Lite/blob/main/docs/ANDROID.md)。

首页的 Android 截图来自主仓库 docs/preview，对应 assets/android-{zh,en}-{light,dark}.webp。语言与主题跟随桌面演示，截图不含状态栏、节点名或 IP。
