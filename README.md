# 央央大宝歌单

[打开在线歌单](https://vsoultura.github.io/song/) · [直播滚动直达](https://vsoultura.github.io/song/#live)

适合唱见直播、观众选歌和投屏互动的静态歌单，首版收录 120 首古风歌曲。打开 `index.html` 就能预览，没有依赖安装或构建步骤。页面只收录歌名与搜索用的拼音，不含音源、歌词或伴奏。

## 免费部署

使用 GitHub Free 的公开仓库和 GitHub Pages 提供的默认网址，无需购买服务器、数据库或域名。仓库、歌名和网页会公开，请只放适合公开的内容。

1. 在 GitHub 创建空的 **Public** 仓库，例如 `song`。
2. 将项目放到 `main` 分支根目录。使用压缩包时先解压，上传其中的文件和整个 `assets` 目录。打开仓库首页就应看到 `index.html`。
3. 进入 **Settings → Pages → Build and deployment**，将 **Source** 设为 **Deploy from a branch**。选 `main` 和 `/ (root)`，点 **Save**。
4. 等发布任务完成，从 Pages 设置页打开 **Visit site**。项目地址一般为 `https://你的用户名.github.io/song/`。以后把歌单修改提交到该分支即可更新。

[GitHub Pages 官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/what-is-github-pages) · [配置分支发布](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site) · [使用限制](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)

## 直播使用

- 普通网址以水潭开场。点击水滴，水面荡开并显示「欢迎你，央央大宝」，随后进入月夜首页。宽屏左侧留给主播，右侧两列自动滚动。手机使用独立竖版背景。
- [纯净直播页](https://vsoultura.github.io/song/#live) 可直接填入 OBS 浏览器源，推荐 1920 × 1080 或 1080 × 1920。跳过开场，展示全部曲目和右上角返回键。横屏三列，竖屏两列。首页右上角展开图标也可进入。
- 点击画面或按空格暂停和继续。可以用滚轮、拖动或触屏滑动浏览。按 ↑ 或 ↓ 调整滚速，支持 0.5、1 和 2 倍。浏览器支持时按 F 切换全屏。
- 首页按 / 或点击放大镜，输入歌名、拼音、首字母或编号，如 `大鱼`、`dayu`、`dy`、`011`。结果在一屏内时静止显示。搜索也会限定抽取范围。关闭搜索恢复完整歌单。

## 十二花令

鼠标移到右上角「玩法」或触屏轻点展开。按方向键选中，按回车进入，按 Esc 关闭。菜单中央还有使用说明与歌单海报，可以把当前歌单、搜索结果或本轮抽签导出为 PNG。

| 玩法 | 直播用法 |
| --- | --- |
| 随机一曲 | 按 R 直接抽取，空格跳过抽取动画。 |
| 喊停抽歌 | 听观众喊停时按空格定格。 |
| 命运转盘 | 点击转盘或按空格开始。 |
| 九宫翻牌 | 点击卡牌或按 1 至 9 选牌。 |
| 唱法盲盒 | 同时抽取歌曲和演唱挑战。 |
| 弹幕三选一 | 观众在直播间投票，主播手动点选揭晓。 |
| 姻缘歌签 | 用当天日期和昵称在本机计算有缘歌曲。 |
| 飞花令 | 给出一个字，从包含该字的歌曲中抽取。 |
| 江湖接龙 | 歌名首尾同字优先，也支持同音字。 |
| 猜歌名 | 看拼音首字母猜歌，可提示首字。 |
| 心情选曲 | 六组意境，可在 `games.js` 的 `moodSets` 中修改。 |
| 隐藏曲目 | 本轮抽满三首后开启长歌名挑战。 |

前五种玩法共用去重记录，只有揭晓后才记入本轮。抽完当前范围后可重新开一轮。其他玩法单独选题。所有操作在浏览器本机完成，弹幕由主播读取。

## 维护歌单

在 [songs.js](./songs.js) 的两行反引号之间，每行写一首。歌名后可跟用空格分隔的无声调拼音。示例取自现有曲库。

```text
大鱼 da yu
月满西楼 yue man xi lou
吹梦到西洲 chui meng dao xi zhou
```

- 当前格式适用于不含空格的中文歌名。只写歌名也能浏览和按中文搜索。若需全拼、首字母或猜歌名，请补齐拼音。
- 编号按文件顺序生成。追加到末尾可以保留已有编号。同名只保留第一条，抽签记录按歌名匹配。改名后原记录不会自动迁移。
- 原始歌单中《长相思忆》出现两次，合并成一首。连写的“三拜红尘凉吹梦到西洲”暂拆为《三拜红尘凉》和《吹梦到西洲》。其余歌名按原文保留。
- 书法与宋体文件是字体子集，新增字符会使用设备字体。更换站名时可同时更新页面与海报标题。

## 架构

| 文件 | 职责 |
| --- | --- |
| `index.html`、`style.css` | 页面、图标、控件和弹窗 |
| `spring.js`、`scene.js`、`scene.css` | 水滴与波纹、转场、首页、环形菜单和搜索 |
| `songs.js` | 人工维护的歌名和拼音 |
| `catalog.js` | 曲库解析、检索、可选范围、抽样、恢复本机状态 |
| `app.js` | 互动弹窗与本地保存 |
| `live.js`、`live.css`、`lake.js` | 两种滚动视图、无缝循环、湖面光影与手势控制 |
| `stage.js`、`stage.css` | 抽签、转盘、翻牌、动效和音效 |
| `games.js`、`poster.js` | 互动玩法、心情精选和本机海报绘制 |
| `assets/` | 本地插画、标志、字体及字体许可 |
| `.nojekyll` | 让 Pages 直接发布静态文件 |

所有资源使用相对路径。浏览器加载静态文件后就地检索和抽歌，使用 `localStorage` 保存本机的抽取记录、滚速与音效偏好。存储不可用时仍可在当页操作。没有第三方统计、远程字体、外部接口或访问密钥。

## 素材

水潭、月夜行舟和直播用的横竖屏山水均为本项目生成的插画。项目内使用 [Ma Shan Zheng](https://github.com/google/fonts/tree/main/ofl/mashanzheng) 和 [Noto Serif SC](https://github.com/google/fonts/tree/main/ofl/notoserifsc) 字体子集，随附 [Ma Shan Zheng 许可](assets/fonts/mashanzheng-OFL.txt) 和 [Noto Serif SC 许可](assets/fonts/notoserifsc-OFL.txt)。分发时保留许可文件。
