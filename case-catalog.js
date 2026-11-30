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
];

if (typeof module !== "undefined") module.exports = { caseReports };
