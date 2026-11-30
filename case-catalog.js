const caseReports = [
  {
    id: "gardner-museum", title: "加德纳博物馆艺术品失窃案", status: "open",
    date: "1990年3月18日", country: "US", place: "美国马萨诸塞州波士顿", updated: "2026-11-29",
    summary: "一夜之间，13 件艺术品从波士顿一座博物馆失踪。馆方与联邦调查局至今仍在征集线索。",
    intro: "伊莎贝拉·斯图尔特·加德纳博物馆失窃的馆藏包括伦勃朗和维米尔的作品。馆方公布了失窃清单，并与联邦调查局、联邦检察官办公室合作追查。",
    facts: ["案发日期为 1990 年 3 月 18 日，馆方确认共遗失 13 件作品。", "执法部门在 2015 年公布了一段案发前一天拍摄的馆方录像。"],
    questions: ["失窃作品现在在哪里？", "录像里的人是谁、与盗窃是否有关？目前公开资料无法核实两者之间的联系。"],
    timeline: [
      { id: "theft", date: "1990年3月18日", text: "馆方确认 13 件藏品失窃，并公布作品名单。", source: "museum" },
      { id: "footage", date: "2015年8月6日", text: "联邦调查局发布案发前一晚的录像并征询线索。录像人物与案件的关系尚未证实。", source: "footage" },
    ],
    sources: {
      museum: { label: "加德纳博物馆 · 案情与失窃清单", url: "https://www.gardnermuseum.org/about/theft" },
      footage: { label: "FBI 波士顿办公室 · 录像发布通告", url: "https://www.fbi.gov/contact-us/field-offices/boston/news/press-releases/historic-footage-connected-to-gardner-museum-burglary-released-public-assistance-sought" },
    },
  },
  {
    id: "davidoff-morini", title: "达维多夫—莫里尼小提琴失窃案", status: "open",
    date: "1995年10月（报案）", country: "US", place: "美国纽约市", updated: "2026-11-29",
    summary: "一把制于 1727 年的斯特拉迪瓦里琴在纽约被报失。联邦调查局将它列入公开寻回名单。",
    intro: "这把小提琴属于演奏家埃丽卡·莫里尼，因其历史上的持有者而得名。联邦调查局的公开档案刊有琴身的正背面照片。",
    facts: ["联邦调查局的公开档案记载，失窃在 1995 年 10 月被报告。", "公开档案将失物识别为安东尼奥·斯特拉迪瓦里制作于 1727 年的小提琴。"],
    questions: ["小提琴目前在哪里？", "公开资料未说明可核查的具体失窃时刻，无法确认报案日期是否就是案发日期。"],
    timeline: [
      { id: "report", date: "1995年10月", text: "这把小提琴被报告从莫里尼在纽约的住所失窃。", source: "fbi" },
      { id: "listed", date: "2005年11月", text: "FBI 将该案列入首批重点艺术品盗窃案件。", source: "list" },
    ],
    sources: {
      fbi: { label: "FBI · 失窃小提琴档案及照片", url: "https://www.fbi.gov/investigate/transnational-organized-crime/art-crime/fbi-top-ten-art-crimes/theft-of-the-davidoff-morini-stradivarius" },
      list: { label: "FBI 档案 · 首批重点艺术品盗窃案件", url: "https://archives.fbi.gov/archives/news/stories/2005/november/topten_art111505" },
    },
  },
  {
    id: "ruby-slippers", title: "《绿野仙踪》红宝石鞋失窃案", status: "solved",
    date: "2005年", country: "US", place: "美国明尼苏达州大急流城",
    summary: "朱迪·加兰在《绿野仙踪》中穿过的一双红鞋，从纪念馆展陈中失踪。",
    intro: "失物是朱迪·加兰在 1939 年电影中穿过的道具鞋。案发时，这双鞋正在明尼苏达州的朱迪·加兰博物馆展出。",
    outcome: "警方与 FBI 于 2018 年找回道具鞋。美国联邦法院于 2024 年 1 月 29 日就盗窃重要艺术品对特里·乔恩·马丁判刑，并责令赔偿。",
    timeline: [
      { id: "theft", date: "2005年", text: "一双电影《绿野仙踪》中的原版道具鞋从博物馆失窃。", source: "doj" },
      { id: "recovery", date: "2018年7月", text: "联邦调查局与大急流城警方找回这双道具鞋。", source: "doj", ending: true },
      { id: "sentence", date: "2024年1月29日", text: "美国联邦法院就盗窃重要艺术品作出判刑。", source: "doj", ending: true },
    ],
    sources: {
      doj: { label: "美国司法部 · 红宝石鞋案公开材料", url: "https://www.justice.gov/usao-nd/pr/minnesota-man-sentenced-theft-ruby-slippers-classic-1939-film-wizard-oz" },
    },
  },
  {
    id: "lipinski-violin", title: "利平斯基小提琴失窃案", status: "solved",
    date: "2014年1月", country: "US", place: "美国威斯康星州密尔沃基",
    summary: "密尔沃基交响乐团首席演出后丢失一把制于 1715 年的斯特拉迪瓦里小提琴。",
    intro: "失踪乐器因波兰小提琴家卡罗尔·利平斯基而得名。案发时由乐团首席弗兰克·阿尔蒙德借用演出。密尔沃基警方与联邦调查局共同参与调查。",
    outcome: "案发九天后，小提琴和两支琴弓被找回，琴况良好。两名涉案人分别认罪，并在同年被判刑。",
    timeline: [
      { id: "concert", date: "2014年1月", text: "阿尔蒙德在威斯康星路德学院演出后报告小提琴被夺。", source: "fbi" },
      { id: "recovery", date: "案发九天后", text: "调查人员找回小提琴和两支琴弓。", source: "fbi", ending: true },
      { id: "sentences", date: "2014年5月与11月", text: "FBI 案例档案记载了两名涉案人的认罪和判刑。", source: "fbi", ending: true },
    ],
    sources: {
      fbi: { label: "FBI · 斯特拉迪瓦里小提琴案例档案", url: "https://www.fbi.gov/history/cases-and-criminals/stradivarius-violins" },
    },
  },
  {
    id: "palace-museum-2011", title: "故宫博物院展品失窃案", status: "solved",
    date: "2011年5月8日", country: "CN", place: "中国北京市东城区",
    summary: "故宫博物院一处临时展览的九件展品失窃。展品由香港两依藏博物馆提供。",
    intro: "案发时，故宫博物院正在展出一批近现代工艺品。案件进入司法程序后，检察机关公开说明了失窃展品、损失认定和量刑依据。",
    outcome: "北京市第二中级人民法院以盗窃罪判处被告人有期徒刑十三年，并处罚金。北京市高级人民法院二审维持原判。",
    timeline: [
      { id: "theft", date: "2011年5月8日", text: "故宫博物院内一处展览的九件展品被盗。", source: "prosecution" },
      { id: "trial", date: "2012年3月19日", text: "北京市第二中级人民法院就展品失窃案作出一审判决。", source: "report", ending: true },
      { id: "appeal", date: "2012年5月", text: "北京市高级人民法院维持一审裁判。", source: "prosecution", ending: true },
    ],
    sources: {
      prosecution: { label: "最高人民检察院 · 经办公诉人说明", url: "https://www.spp.gov.cn/spp/gs/201206/t20120608_30868.shtml" },
      report: { label: "中山法院网 · 一审报道", url: "https://www.zsfy.gov.cn/Article/view/cateid/7382/id/37625.html" },
    },
  },
  {
    id: "nanjing-medical-college-1992", title: "原南京医学院校园命案", status: "solved",
    date: "1992年3月20日", country: "CN", place: "中国江苏省南京市",
    summary: "原南京医学院一名学生在校园内遇害。多年后，警方重新比对存档物证，案件进入追诉程序。",
    intro: "原南京医学院在 1992 年发现一起校园命案。当地公安机关持续保存、复核案件材料。江苏检察机关后来公开说明了侦查和审理进展。",
    outcome: "2020 年，最高人民检察院依法核准追诉。南京市中级人民法院于同年作出一审判决，江苏省高级人民法院于 2021 年二审维持原判。",
    timeline: [
      { id: "case", date: "1992年3月", text: "原南京医学院一名学生遇害，警方对案件展开调查。", source: "judgment" },
      { id: "trial", date: "2020年10月14日", text: "南京市中级人民法院作出一审判决。", source: "judgment", ending: true },
      { id: "appeal", date: "2021年1月19日", text: "江苏省高级人民法院二审维持原判。", source: "appeal", ending: true },
    ],
    sources: {
      judgment: { label: "南京市中级人民法院 · 一审通报", url: "https://www.sdcourt.gov.cn/lyynfy/390976/390978/6463534/index.html" },
      appeal: { label: "江苏省人民检察院 · 二审通报", url: "https://www.jsjc.gov.cn/m/anjxx/202101/t20210120_227813.shtml" },
    },
  },
  {
    id: "zhu-ling-1994", title: "朱令中毒案", status: "open",
    date: "1994年12月（首次住院）", country: "CN", place: "中国北京市", updated: "2026-11-30",
    summary: "清华大学学生朱令住院后被确认为铊盐中毒。北京警方立案调查，公开资料尚无确认作案者的司法结论。",
    intro: "北京警方在 2013 年公布了接报时间、立案经过与调查情况。警方确认发生投毒，称接报距最初症状已经数月，调查受到证据灭失等条件限制。",
    facts: ["朱令于 1994 年 12 月住院，1995 年 4 月被确认为铊盐中毒。", "北京警方于 1995 年 5 月接到校方报案，随后立案。"],
    questions: ["能否通过公开材料进一步核实中毒发生的具体时间、场所和经过？", "公开资料尚无法确认作案者。"],
    timeline: [
      { id: "admission", date: "1994年12月", text: "朱令因身体不适住院。", source: "police" },
      { id: "investigation", date: "1995年4月至5月", text: "朱令被确认为铊盐中毒。清华大学保卫部门报案后，北京警方立案调查。", source: "police" },
      { id: "statement", date: "2013年5月8日", text: "北京警方公开回应案件，说明侦查经过及当时面临的证据限制。", source: "police" },
      { id: "review", date: "2024年11月", text: "据公开报道，北京市人民检察院向家属作出侦查监督书面答复。公开报道未显示案件已侦破。", source: "review" },
    ],
    sources: {
      police: { label: "央视网 · 北京警方公开回应", url: "https://news.cntv.cn/2013/05/08/ARTI1368006775968412.shtml" },
      review: { label: "澎湃新闻 · 家属收到检方书面答复的报道", url: "https://m.thepaper.cn/newsDetail_forward_29343485" },
    },
  },
  {
    id: "mona-lisa-theft-1911", title: "《蒙娜丽莎》失窃案", status: "solved",
    date: "1911年8月21日", country: "FR", place: "法国巴黎卢浮宫",
    summary: "卢浮宫馆藏的达·芬奇画作《蒙娜丽莎》在 1911 年失窃，引发跨国调查。",
    intro: "失窃消息公开后，这幅画成为法国及外国报纸持续报道的对象。早期报道和后续庭审记录可通过公共档案查找。",
    outcome: "1913 年，《蒙娜丽莎》在意大利佛罗伦萨被找回。温琴佐·佩鲁贾被捕，并于 1914 年在佛罗伦萨受审。",
    timeline: [
      { id: "theft", date: "1911年8月21日", text: "《蒙娜丽莎》从卢浮宫失窃。", source: "loc" },
      { id: "recovery", date: "1913年12月", text: "画作在意大利佛罗伦萨被找回。", source: "loc", ending: true },
      { id: "trial", date: "1914年6月", text: "佛罗伦萨法院处理了温琴佐·佩鲁贾的案件。", source: "florence", ending: true },
    ],
    sources: {
      loc: { label: "美国国会图书馆 · 当时报纸与案件年表", url: "https://guides.loc.gov/chronicling-america-theft-mona-lisa" },
      florence: { label: "意大利佛罗伦萨国家档案馆 · 佩鲁贾专题", url: "https://archiviodistatofirenze.cultura.gov.it/asfi/mostre/vincenzo-peruggia-1" },
    },
  },
  {
    id: "three-hundred-million-yen", title: "东京三亿日元失窃案", status: "open",
    date: "1968年12月10日", country: "JP", place: "日本东京都府中市", updated: "2026-11-30",
    summary: "东京府中市一辆运钞车失窃，车内约三亿日元下落不明，案件未能侦破。",
    intro: "案件发生在 1968 年 12 月，之后展开长期调查。日本国立国会图书馆的参考数据库保存了可用于查证案发经过及当时背景的书目线索。",
    facts: ["案件于 1968 年 12 月 10 日发生在东京都府中市。", "公开年表记载该案刑事追诉时效于 1975 年届满。"],
    questions: ["失款流向何处？", "公开资料能否证实作案者身份及是否存在共犯？"],
    timeline: [
      { id: "theft", date: "1968年12月10日", text: "府中市一辆运钞车被夺走，车载现金失踪。", source: "reference" },
      { id: "limitation", date: "1975年12月", text: "公开年表记载该案刑事追诉时效届满。", source: "chronology" },
    ],
    sources: {
      reference: { label: "日本国立国会图书馆参考数据库 · 吹田市立中央图书馆书目答复", url: "https://crd.ndl.go.jp/reference/entry/index.php?id=1000284768&page=ref_view" },
      chronology: { label: "富士电视台 · 三亿日元事件年表", url: "https://www.fujitv.co.jp/m/3okuen/story/vol2.html" },
    },
  },
  {
    id: "beaumont-children-1966", title: "博蒙特三兄妹失踪案", status: "open",
    date: "1966年1月26日", country: "AU", place: "澳大利亚南澳大利亚州阿德莱德", updated: "2026-11-30",
    summary: "博蒙特家的三名儿童在前往格雷尔海滩后失踪。多次搜索尚未确认他们的下落。",
    intro: "澳大利亚国家影视声音档案馆保存了与这起失踪有关的南澳电视资料。此后，警方曾在多处地点搜索。",
    facts: ["失踪时间为 1966 年 1 月 26 日，三兄妹当天来到阿德莱德的格雷尔海滩。", "2025 年，南澳警方参与的一次新搜索结束，搜索地点未发现可确认身份的遗骸。"],
    questions: ["三兄妹离开海滩后的行程是什么？", "尚存哪些物证可与早期证词相互印证？"],
    timeline: [
      { id: "missing", date: "1966年1月26日", text: "博蒙特三兄妹前往格雷尔海滩后失去联系。", source: "archive" },
      { id: "search", date: "2025年3月1日", text: "阿德莱德西部的一次搜索结束。ABC 援引警方说明，该搜索未发现遗骸。", source: "search" },
    ],
    sources: {
      archive: { label: "澳大利亚国家影视声音档案馆 · 失踪案档案", url: "https://www.nfsa.gov.au/collection/item/disappearance-beaumont-children" },
      search: { label: "澳大利亚广播公司 · 2025 年搜索报道", url: "https://www.abc.net.au/news/2025-03-01/dig-for-beaumont-childrens-remains-concludes/104997388" },
    },
  },
];

if (typeof module !== "undefined") module.exports = { caseReports };
