# 悬疑档案馆

悬疑推理指南，包含七类流派和十七部作品。网站可按关键词、媒介和流派浏览。作品详情提供无剧透介绍、原著与改编关联、读者评分和评论。

## 打开原型

在 Windows 中双击 `打开网站.cmd`。也可在项目目录用 Node.js 22.13 或更新版本运行 `node archive-server.mjs`，再打开 [本机档案馆](http://127.0.0.1:4196/)。直接双击 `index.html` 可以预览页面和开书动画。

首页沿用原来的台灯桌面图。点书后，书先立起，移到中央落稳，再伴随一串轻快的纸页声打开。点击目录链接时，会响起一页纸的声音，链接标题会移到新内页的标题位置。右下角的「合上书」可回到封面。修改 `archive.js` 开头的 `archiveText` 和 `archiveNavigation` 可替换封面标题、台词和入口。网页打开时会尝试自动播放配乐。浏览器如果拦截有声自动播放，点击书封或选择「播放配乐」即可启动。

## 排行榜和读者讨论

个人推荐的初始顺序取自 `catalog.js`，各流派和媒介分别按目录顺序展示前八部作品。大众榜按平均星级排序，均分相同时评分人数多的靠前。同一个浏览器可修改自己的评分。访问同一个服务的读者共用评分和评论，数据保存在 `.archive-data/community.sqlite`。

服务默认只监听本机。发布时可用 `ARCHIVE_HOST` 和 `ARCHIVE_PORT` 配置监听地址和端口，并把 `ARCHIVE_DATA_DIR` 指向可持久保存的目录。

- `catalog.js` 存放流派介绍、作品资料和来源。
- `app.js` 负责页面导航、渲染和作品筛选。
- `styles.css` 负责排版、颜色和手机适配。
- `experience.js` 和 `experience.css` 负责翻页序章和全站音频控制。
- `reading.css` 负责书页内页，`community.js` 和 `archive-server.mjs` 负责排行榜、评分和评论。

### 序章素材

以下影片素材来自先前的翻页版本。

- 《卡里加里博士的小屋》（1920），罗伯特·维内。采用维基共享资源标注为公有领域的素材，截取约 4 秒无声画面。 [来源](https://commons.wikimedia.org/wiki/File:The_Cabinet_of_Dr._Caligari_(1920).webm)
- 《芳托马斯：死人杀人》（1913），路易·菲雅德。采用维基共享资源收录的公有领域原片片段，截取约 4 秒无声画面。 [来源](https://commons.wikimedia.org/wiki/File:Fant%C3%B4mas_-_Le_Mort_qui_tue.gif)
- `assets/prologue-theme.mp3` 是为网站制作的 32 秒原创纯音乐循环。
- `assets/page-turn.wav` 和 `assets/chapter-turn.wav` 是按照参考视频的轻快翻纸节奏制作的多页及单页音效。
- `assets/reading-room-table.webp` 由内置 ImageGen 编辑原图生成。提示词要求仅移除右下方的红书及其影子，保留桌面、信封、台灯、构图和光照，用于书移开时补出桌面。

## 在这个项目里用 Git

双击项目里的 `打开 Git 状态.cmd`，浏览器会显示工作区、暂存区、最近提交以及当前分支。面板每两秒读取一次 Git，发现状态变化就更新流程图，并把最新结果写入项目目录中的 `Git 状态报告.html`。

关闭浏览器后，后台程序仍会生成报告。点面板里的「停止自动更新」可结束它。电脑重启后，双击启动文件即可继续。报告是本地生成文件，由 Git 忽略。

在项目目录打开 PowerShell，先运行 `git status --short --branch`。文件名旁的 `M` 表示文件已修改，`??` 表示 Git 还没跟踪这个文件。

可以在 `catalog.js` 里修改一句推荐语，保存并刷新网页确认后，再执行下列命令。

```powershell
git status --short --branch
git diff -- catalog.js
git add -- catalog.js
git diff --staged
git commit -m "更新一条作品推荐语"
git log --oneline -5
```

`git diff` 查看还未暂存的更改。确认后用 `git add` 把文件放进下次提交，`git diff --staged` 查看这次准备记录的内容。每次提交完成后，`git log` 可以查看记录。只查看状态、差异和历史的命令可以随时运行。

如果提交时 Git 提示需要署名，先设置这个仓库的用户名和邮箱，再重新提交。把示例里的姓名和邮箱换成你希望出现在提交记录中的信息。

```powershell
git config --local user.name "你的名字"
git config --local user.email "你的邮箱"
```

## 封面图

`assets/reading-room.png` 使用内置 ImageGen 生成。生成提示词如下。

> Use case: photorealistic-natural. Editorial cover photograph for a Chinese mystery fiction guide. Landscape 3:2. A dark walnut library table with an old closed oxblood clothbound book, a single unmarked cream envelope and a simple metal desk lamp partially visible, with amber light falling diagonally across the book and envelope. At the back, a shadowy wood-paneled reading room and rain-blurred windows. Photograph from a seated viewpoint, with the book and envelope on the right half and mostly dark shadow on the left. Restrained, tactile film grain, black-brown shadows, deep wine red and soft ochre, art-directed like an independent literary magazine. No people, readable text, symbols, brands, weapons, or watermarks.
