# 悬疑档案馆

悬疑推理指南的本地原型，包含七类流派指南和七部样例作品。网站可按关键词、媒介和流派浏览，作品详情提供无剧透介绍与原著、改编关联。

## 打开原型

在文件资源管理器中双击 `index.html`，即可在浏览器里打开。修改文件并保存后，刷新页面查看。

首页沿用原来的台灯桌面图。开场约 8 秒，书本立起后翻过十张动态影片页，然后落在桌面上，显出首页文字和导航。点击任意位置即可跳过。修改 `archive.js` 开头的 `archiveText` 和 `archiveNavigation` 可替换封面标题、台词和入口。背景音乐默认开启，浏览器如果限制有声自动播放，会在访客第一次点击页面后播放。点击「音乐开」可关闭配乐，选择会保存在当前浏览器中。

- `catalog.js` 存放流派介绍、作品资料和来源。
- `app.js` 负责页面导航、渲染和作品筛选。
- `styles.css` 负责排版、颜色和手机适配。
- `experience.js` 和 `experience.css` 负责翻页序章和全站音频控制。

### 序章素材

十张书页轮流播放以下两部影片的短画面，每部各取五段。

- 《卡里加里博士的小屋》（1920），罗伯特·维内。采用维基共享资源标注为公有领域的素材，截取约 4 秒无声画面。 [来源](https://commons.wikimedia.org/wiki/File:The_Cabinet_of_Dr._Caligari_(1920).webm)
- 《芳托马斯：死人杀人》（1913），路易·菲雅德。采用维基共享资源收录的公有领域原片片段，截取约 4 秒无声画面。 [来源](https://commons.wikimedia.org/wiki/File:Fant%C3%B4mas_-_Le_Mort_qui_tue.gif)
- `assets/prologue-theme.mp3` 是为网站制作的 32 秒原创纯音乐循环。
- `assets/reading-room-table.webp` 由内置 ImageGen 编辑原图生成。提示词要求仅移除右下方的红书及其影子，保留桌面、信封、台灯、构图和光照，用于书移开时补出桌面。
- `assets/open-archive-book.webp` 由内置 ImageGen 制作。以参考视频末尾的展开姿态和原图中的暖色灯光为参考，生成透明底、双页空白的旧书。首页文字和链接叠印在书页上。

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
