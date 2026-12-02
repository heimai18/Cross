# Cross

悬疑推理指南，收录七类流派、悬疑作品、真实案件和原创海龟汤。作品详情提供无剧透介绍、原著与改编关联、读者评分和评论。

## 打开原型

在 Windows 中双击 `打开网站.cmd`。也可在项目目录用 Node.js 22.13 或更新版本运行 `node archive-server.mjs`，再打开 [本机档案馆](http://127.0.0.1:4196/)。直接双击 `index.html` 可以浏览首页和作品资料。

启动脚本会等海龟汤、留言室和账号排行接口及首页视频就绪后再打开浏览器。若端口被旧版进程或其他服务占用，启动窗口会显示原因。启动出错时可查看 `.archive-data/cross-startup.log`。

顶栏可搜索作品、作者、导演、主演、系列或题材，也可在当前页弹出注册和登录界面。首页依次展示湖面首屏、四部作品、分类、每周一题、公开留言和订阅表单。「档案室」默认打开作品检索，页首可以切换至真实案件。流派详情右侧展示代表作品，手机上将代表作品放在介绍之前。

「悬疑作品」支持组合筛选媒介、国家或地区、流派和题材，每页最多显示 12 部作品。网址保留关键词、筛选条件和页码，作品详情的「悬疑作品」链接可以返回原检索页。「最新收录」按作品的 `addedAt` 排序。手机端可展开「筛选」面板选择更多条件。

豆瓣评分、对应条目和核对日期记录在 `catalog.js`。图书评分对应链接中的具体版本，按季收录的评分会标明对应季数。Cross 读者的站内评分采用五星制。

点击导航栏的图标或 Cross 字样可返回首页，键盘聚焦后可按 Enter。鼠标移入品牌区域时，图标顺时针转 45 度，移出后回到斜向。导航栏加载从用户提供的 GIF 转码的 `assets/crossroad-motion.webp`。浏览器标签页和减少动态效果模式使用同一动图的静态帧 `assets/crossroad-poster.png`。

## 密语室、榜单室、留言室与个人档案

密语室按作品和真实案件汇集评论。详情和密语室都能打开同一讨论，读者可以在发表评论时标记剧透。Ross 排行的推荐顺序取自 `catalog.js`。大众排行先按平均星级排序，同分时评分人数多的靠前。同一个浏览器可修改自己的评分。留言室的站点留言公开可读，登录后可用账号名发表。

通过顶栏可以注册或登录，登录后点击用户名打开个人档案。读者可在作品详情记录「想看」或「已看」，也可将作品加入个人排行，在榜单室里调整顺序。访问同一台服务时，读者能在不同设备上登录自己的账号。评分、评论、站点留言、账号、个人档案和个人排行均保存在 `.archive-data/community.sqlite`。

服务默认只监听本机。部署时可用 `ARCHIVE_HOST` 和 `ARCHIVE_PORT` 配置监听地址和端口，并把 `ARCHIVE_DATA_DIR` 指向可持久保存的目录。通过 HTTPS 反向代理提供服务时，将 `ARCHIVE_SECURE_COOKIES` 设为 `1`，并让代理传递原始站点的 Host。

### Vercel 部署

在 Vercel 连接 GitHub 仓库，使用 Node.js 26 和项目内的 `vercel.json`。构建输出包含公开页面与素材，`/api/` 由 Node.js Function 处理。连接 Turso 数据库后，Vercel 会注入 `TURSO_DATABASE_URL` 和 `TURSO_AUTH_TOKEN`。分别给 Preview 和 Production 连接数据库，让预览测试使用独立的数据。

## 真实案件与海龟汤

- 「档案室」的「悬疑作品」与「真实案件」分别打开作品和案件列表。真实案件资料位于 `case-catalog.js`，使用两位国家代码 `country` 生成国家筛选选项。国家、案件状态与年份可组合筛选，筛选条件保存在地址中。每条时间线附公开来源，案件详情可直接引用时间线发表评论，密语室可按案件名找到同一个讨论串。
- 海龟汤精选位于服务端的 `soup-collection.mjs`。列表支持按题名、作者、系列、难度和标签查找，热门按实际查看汤底及提问数计算。首页第 001 题与题库共用记录，汤底在读者主动揭晓时加载。
- 登录后可保存和预览草稿，并选择发布为单人题或开启异步开汤。异步开汤期间，出题人可以查看汤底并回复「是」「否」「无关」。问题在回复后公开，出题人标记猜中或主动结束时公开汤底。玩家创作、问答、案件评论和时间线引用保存在同一个 SQLite 数据库。
- 订阅表单将邮箱登记到 SQLite，重复地址只保留一条。周报投递需要配置邮件服务。

- `catalog.js` 存放流派介绍、作品资料和来源。
- `app.js` 负责页面导航、渲染和作品筛选。
- `styles.css` 负责全站配色、目录和响应式布局。
- `archive.js` 和 `home.css` 负责首页内容和样式。
- `reading.css` 负责流派、作品列表、详情和榜单样式，`community.js` 和 `archive-server.mjs` 负责排行榜、评分和评论。
- `reader.js` 负责个人档案界面，`account-server.mjs` 负责账号、会话和档案数据。
- `ghost-cursor.js` 是 [React Bits Ghost Cursor](https://www.reactbits.dev/animations/ghost-cursor) 的站内适配。鼠标移动时开始绘制烟雾，停止操作后淡出。在仅触屏、开启减少动态效果或无法运行 WebGL 2 的环境中使用静态背景。

### 序章素材

以下素材来自先前的翻页版本，留作历史素材。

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

## 图片

`assets/archive-corridor.jpg` 是早期首页的插图，画面为暗色装饰艺术走廊与一扇透出淡紫色光的门。当前首页使用 Reelmark 原型提供的湖面视频。站内的 `assets/reelmark-lake.mp4` 是无声压缩版，`assets/reelmark-lake.webp` 为同一视频的静态帧，用于减少动态效果模式和视频加载前的背景。

> Create a wide cinematic 3:2 editorial illustration for the right side of an elegant Chinese mystery fiction archive website's masthead. Render a solitary ajar door at the end of a shadowy Art Deco corridor, pale lavender light from the opening reflected along the polished stone floor, rows of barely visible vertical fluted walls, a hint of atmospheric mist. Quiet, alluring, mature noir, photographed on fine-grain black-and-white film with a very restrained violet tint. Strong one-point perspective and refined geometry. The door's bright narrow silhouette should sit at 65% horizontally and around mid-height. Deep near-black charcoal at the left edge and around all four corners, with the lower edge falling into pure shadow so it blends with a dark website. Preserve distinct shadow detail around the door and keep nearby structure visibly readable, but avoid blown-out large areas. No people, desk, book, weapons, text, graphics, icons, signs, borders, logos or watermark. Render only the scene, not the website.

`assets/reading-room.png` 使用内置 ImageGen 生成。生成提示词如下。

> Use case: photorealistic-natural. Editorial cover photograph for a Chinese mystery fiction guide. Landscape 3:2. A dark walnut library table with an old closed oxblood clothbound book, a single unmarked cream envelope and a simple metal desk lamp partially visible, with amber light falling diagonally across the book and envelope. At the back, a shadowy wood-paneled reading room and rain-blurred windows. Photograph from a seated viewpoint, with the book and envelope on the right half and mostly dark shadow on the left. Restrained, tactile film grain, black-brown shadows, deep wine red and soft ochre, art-directed like an independent literary magazine. No people, readable text, symbols, brands, weapons, or watermarks.
