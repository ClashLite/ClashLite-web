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
assets/           应用图标、山湖壁纸、桌面与 Android 演示截图
assets/marks/     演示用的网站图标及其许可证
```

## 下载列表

`js/site.js` 读取 Clash-Lite 最新正式版的发布文件，桌面端预发布版本不会出现在官网上。安装包按文件名 `ClashLite-{版本}-{系统}-{架构}` 匹配 Windows、macOS、Linux 的 x64 与 ARM64 版本，首页和下载页的主按钮下载访客所在平台的安装包。新增系统、架构或格式时，同步修改 `js/site.js` 里的 `platforms` 和 `index.html` 里的下载菜单。

## 页面与文案

各页面的顶栏保持一致，首页页脚另有手册和日志入口。短文案用 `data-en` 属性保存英文；整段文字写成两份，分别带 `data-lang="zh"` 和 `data-lang="en"`，由样式按当前语言显示。语言选择保存在浏览器本地，切换页面后保持不变。

官网默认跟随系统明暗模式，也可以从顶栏选择“初晴”或“星夜”。选择保存在浏览器本地的 `clashlite-theme`。桌面演示的“系统”选项跟随官网主题。开启系统的“减少动态效果”后，壁纸保持静止。

## 更新清单

Clash Lite 检查更新时先读 `update.json`，清单不可用或没有本机安装包时再查 GitHub Releases。应用只接受 Clash-Lite 发布页上的文件，且必须带 SHA-256 和大小。

不要手改这个文件。发版上传后，在 Clash-Lite 仓库里运行：

```sh
python3 scripts/update_manifest.py --tag v0.5.0 --dir artifacts \
  --notes changes.md \
  --merge ../ClashLite-web/update.json --output ../ClashLite-web/update.json
```

预览版标签（如 `v0.6.0-beta.1`）只进入预览通道，并保留当前稳定版。正式版会替换旧条目。清单为空数组 `[]` 时，应用直接使用 GitHub。

## 本地预览

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

然后打开 <http://127.0.0.1:8000/>。下载列表和更新日志需要联网读取 GitHub；GitHub 接口限流时，下载按钮会退回到发布页链接，更新日志改用 `data/notes.json`。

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
