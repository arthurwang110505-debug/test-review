import "dotenv/config";
import fs from "node:fs/promises";
import path from "node:path";
import bcrypt from "bcryptjs";
import { PDFDocument, rgb, StandardFonts, type PDFFont } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { eq, sql } from "drizzle-orm";
import { db, pool } from "./index";
import {
  academicYears,
  activityLogs,
  classes,
  downloads,
  examCategories,
  exams,
  favorites,
  grades,
  subjects,
  users,
} from "./schema";

const STORAGE_DIR = path.resolve(
  process.cwd(),
  process.env.STORAGE_LOCAL_DIR || "storage/pdfs"
);
const CJK_FONT_CANDIDATES = [
  "/tmp/cjk.ttf",
  "/tmp/NotoSansTC-Regular.ttf",
  "/usr/share/fonts/truetype/noto/NotoSansTC-Regular.ttf",
];

let cachedFontBytes: Uint8Array | null = null;

async function loadCjkFontBytes(): Promise<Uint8Array | null> {
  if (cachedFontBytes) return cachedFontBytes;
  for (const candidate of CJK_FONT_CANDIDATES) {
    try {
      const buf = await fs.readFile(candidate);
      cachedFontBytes = new Uint8Array(buf);
      return cachedFontBytes;
    } catch {
      // try next font path
    }
  }
  return null;
}

function wrapText(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth: number
): string[] {
  const lines: string[] = [];
  for (const rawLine of text.split("\n")) {
    let current = "";
    for (const ch of rawLine) {
      const candidate = current + ch;
      if (font.widthOfTextAtSize(candidate, size) > maxWidth && current) {
        lines.push(current);
        current = ch;
      } else {
        current = candidate;
      }
    }
    if (current || rawLine === "") lines.push(current);
  }
  return lines;
}

async function generateExamPdf(opts: {
  title: string;
  subtitle: string;
  grade: string;
  subject: string;
  category: string;
  year: number;
  semester: string;
  isAnswer: boolean;
  pageCount: number;
  questions: string[];
  answers: string[];
}): Promise<Buffer> {
  const pdfDoc = await PDFDocument.create();
  pdfDoc.registerFontkit(fontkit);
  pdfDoc.setTitle(opts.isAnswer ? `${opts.title}（參考答案）` : opts.title);
  pdfDoc.setAuthor("本校教務處試務組");
  pdfDoc.setSubject(`${opts.subject} ${opts.category}`);

  const fontBytes = await loadCjkFontBytes();
  let font: PDFFont;
  let supportsCjk = false;

  if (fontBytes) {
    try {
      font = await pdfDoc.embedFont(fontBytes, { subset: true });
      supportsCjk = true;
    } catch {
      font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    }
  } else {
    font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  }

  const W = 595.28; // A4 portrait width (pt)
  const H = 841.89; // A4 portrait height (pt)
  const marginX = 48;
  const contentW = W - marginX * 2;
  const ink = rgb(0.11, 0.14, 0.2);
  const muted = rgb(0.38, 0.43, 0.5);
  const rule = rgb(0.2, 0.28, 0.42);
  const lightRule = rgb(0.82, 0.85, 0.89);

  for (let p = 0; p < opts.pageCount; p++) {
    const page = pdfDoc.addPage([W, H]);

    // Clean top border line
    page.drawLine({
      start: { x: marginX, y: H - 36 },
      end: { x: W - marginX, y: H - 36 },
      thickness: 1.5,
      color: rule,
    });

    if (p === 0) {
      const headerLine = supportsCjk
        ? `${opts.year} 學年度 ${opts.semester}  ${opts.category}  ${opts.isAnswer ? "【參考答案卷】" : "【試題卷】"}`
        : `Academic Year ${opts.year} - ${opts.isAnswer ? "ANSWER KEY" : "EXAM PAPER"}`;
      const mainTitle = supportsCjk ? opts.title : `Past Exam Paper (${opts.year})`;

      page.drawText(headerLine, {
        x: marginX,
        y: H - 62,
        size: 11,
        font,
        color: muted,
      });

      page.drawText(mainTitle, {
        x: marginX,
        y: H - 88,
        size: 17,
        font,
        color: ink,
      });

      const metaLine = supportsCjk
        ? `年級：${opts.grade}    科目：${opts.subject}    考試類型：${opts.category}    作答時間：50 分鐘`
        : `Grade / Subject Sample Document — Internal Campus Archive`;
      page.drawText(metaLine, {
        x: marginX,
        y: H - 110,
        size: 10,
        font,
        color: ink,
      });

      if (!opts.isAnswer && supportsCjk) {
        page.drawRectangle({
          x: marginX,
          y: H - 144,
          width: contentW,
          height: 24,
          borderColor: lightRule,
          borderWidth: 0.9,
          color: rgb(0.97, 0.98, 0.99),
        });
        page.drawText(
          "班級：____________    座號：________    姓名：________________    得分：________",
          {
            x: marginX + 12,
            y: H - 136,
            size: 10,
            font,
            color: ink,
          }
        );
      }

      page.drawLine({
        start: { x: marginX, y: H - 158 },
        end: { x: W - marginX, y: H - 158 },
        thickness: 1,
        color: rule,
      });

      // Content notice
      const notice = supportsCjk
        ? opts.isAnswer
          ? "※ 本參考答案與詳解僅供本校師生課後檢討與複習使用，請勿任意外流。"
          : "※ 注意事項：請使用黑色或藍色原子筆作答，選擇題請將代號填入答案卡中。本試卷僅供校內學習使用。"
        : "Internal campus use only. Do not distribute outside the school.";
      page.drawText(notice, {
        x: marginX,
        y: H - 178,
        size: 9,
        font,
        color: muted,
      });
    } else {
      const contHeader = supportsCjk
        ? `${opts.title}（${opts.isAnswer ? "參考答案" : "試題續頁"}）`
        : `Exam Paper Continued - Page ${p + 1}`;
      page.drawText(contHeader, {
        x: marginX,
        y: H - 56,
        size: 10,
        font,
        color: muted,
      });
      page.drawLine({
        start: { x: marginX, y: H - 66 },
        end: { x: W - marginX, y: H - 66 },
        thickness: 0.75,
        color: lightRule,
      });
    }

    // Body items distributed across pages
    let cursorY = p === 0 ? H - 210 : H - 96;
    const poolItems = opts.isAnswer ? opts.answers : opts.questions;
    const perPage = Math.max(1, Math.ceil(poolItems.length / opts.pageCount));
    const slice = poolItems.slice(p * perPage, (p + 1) * perPage);

    if (slice.length === 0) {
      const placeholder = supportsCjk
        ? "【本頁為計算與筆記作答預留區，亦可供考前檢討訂正使用】"
        : "[Workspace and review area]";
      page.drawText(placeholder, {
        x: marginX,
        y: cursorY - 20,
        size: 10,
        font,
        color: muted,
      });
      for (let i = 0; i < 16; i++) {
        const ly = cursorY - 60 - i * 32;
        if (ly > 90) {
          page.drawLine({
            start: { x: marginX, y: ly },
            end: { x: W - marginX, y: ly },
            thickness: 0.4,
            color: lightRule,
          });
        }
      }
    } else {
      for (const item of slice) {
        const textToDraw = supportsCjk
          ? item
          : item.replace(/[^\x20-\x7E\n]/g, " ");
        const lines = wrapText(textToDraw, font, 10.5, contentW - 8);
        for (const line of lines) {
          if (cursorY < 86) break;
          page.drawText(line, {
            x: marginX + 4,
            y: cursorY,
            size: 10.5,
            font,
            color: ink,
          });
          cursorY -= 17;
        }
        cursorY -= 14;
        if (cursorY > 96) {
          page.drawLine({
            start: { x: marginX, y: cursorY + 8 },
            end: { x: W - marginX, y: cursorY + 8 },
            thickness: 0.35,
            color: rgb(0.91, 0.93, 0.95),
          });
        }
      }
    }

    // Subtle geometric diagram on page 2 for math/physics questions
    if (!opts.isAnswer && p === 1 && (opts.subject === "數學" || opts.subject === "物理")) {
      const boxY = 120;
      page.drawRectangle({
        x: marginX,
        y: boxY,
        width: contentW,
        height: 115,
        borderColor: lightRule,
        borderWidth: 0.8,
      });
      if (supportsCjk) {
        page.drawText("【附圖參考示意】", {
          x: marginX + 12,
          y: boxY + 95,
          size: 9.5,
          font,
          color: muted,
        });
      }
      // Draw a crisp coordinate/triangle diagram
      const cx = marginX + 110;
      const cy = boxY + 25;
      page.drawLine({ start: { x: cx - 50, y: cy + 25 }, end: { x: cx + 110, y: cy + 25 }, thickness: 0.9, color: ink });
      page.drawLine({ start: { x: cx, y: cy - 5 }, end: { x: cx, y: cy + 75 }, thickness: 0.9, color: ink });
      page.drawLine({ start: { x: cx, y: cy + 25 }, end: { x: cx + 80, y: cy + 65 }, thickness: 1.3, color: rule });
      page.drawLine({ start: { x: cx + 80, y: cy + 65 }, end: { x: cx + 80, y: cy + 25 }, thickness: 0.8, color: muted });
      page.drawCircle({ x: cx + 260, y: cy + 35, size: 32, borderColor: rule, borderWidth: 1.2 });
      page.drawLine({ start: { x: cx + 228, y: cy + 35 }, end: { x: cx + 292, y: cy + 35 }, thickness: 0.7, color: muted });
    }

    // Footer
    page.drawLine({
      start: { x: marginX, y: 56 },
      end: { x: W - marginX, y: 56 },
      thickness: 0.7,
      color: lightRule,
    });
    const footerLeft = supportsCjk
      ? "校內考古題下載與列印平台｜僅限本校師生帳號授權使用"
      : "Campus Past Exam Archive - Authorized School Users Only";
    const footerRight = supportsCjk
      ? `第 ${p + 1} 頁 / 共 ${opts.pageCount} 頁`
      : `Page ${p + 1} / ${opts.pageCount}`;
    page.drawText(footerLeft, {
      x: marginX,
      y: 40,
      size: 8.5,
      font,
      color: muted,
    });
    page.drawText(footerRight, {
      x: W - marginX - font.widthOfTextAtSize(footerRight, 8.5),
      y: 40,
      size: 8.5,
      font,
      color: muted,
    });
  }

  const bytes = await pdfDoc.save();
  return Buffer.from(bytes);
}

const SAMPLE_EXAMS = [
  {
    title: "113學年度 高二上 第一次段考 數學A 試題卷",
    description: "範圍：數A第三冊 第一章 三角函數（弧度制、圖形與週期、和差角公式）。含完整詳解與配分說明。",
    grade: "高二",
    subject: "數學",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 3,
    answerPageCount: 2,
    downloadCount: 248,
    daysAgo: 2,
    questions: [
      "一、單選題（每題 6 分，共 30 分）\n1. 若一扇形之半徑為 6 公分，圓心角為 2π/3 弧度，則此扇形之面積為多少平方公分？\n(A) 6π   (B) 12π   (C) 18π   (D) 24π",
      "2. 試問函數 f(x) = 3 sin(2x - π/4) + 1 的最小正週期為何？\n(A) π/2   (B) π   (C) 2π   (D) 4π",
      "3. 已知 sin θ = 3/5，且 π/2 < θ < π，求 cos 2θ 之值。\n(A) -7/25   (B) 7/25   (C) -24/25   (D) 24/25",
      "二、多選題（每題 8 分，共 24 分）\n4. 關於函數 y = cos(x) 與 y = sin(x + π/2) 之圖形，下列敘述哪些正確？\n(A) 兩者完全重合   (B) 最大值皆為 1   (C) 皆為奇函數   (D) 週期皆為 2π",
      "三、填充題（每格 6 分，共 30 分）\n5. 求 sin 15° cos 15° 之值為 ________。",
      "6. 已知 tan α = 1/2、tan β = 1/3，且 α, β 均為銳角，則 α + β = ________（以弧度表示）。",
      "四、計算與證明題（16 分）\n7. 請繪出 y = 2 cos(x) 在區間 [0, 2π] 上的圖形，並求方程式 2 cos(x) = 1 的所有實數解。",
    ],
    answers: [
      "一、單選題解答\n1. (B) 12π。解析：A = (1/2) r² θ = (1/2) × 36 × (2π/3) = 12π。",
      "2. (B) π。解析：原週期 2π 除以 x 係數絕對值 2，得 π。",
      "3. (B) 7/25。解析：cos 2θ = 1 - 2 sin²θ = 1 - 2(9/25) = 7/25。",
      "二、多選題解答\n4. (A)(B)(D)。解析：sin(x + π/2) = cos(x)，為偶函數。",
      "三、填充題與計算題參考解答\n5. 1/4（利用二倍角公式 (1/2) sin 30°）。\n6. π/4（tan(α+β) = (1/2+1/3)/(1-1/6) = 1）。\n7. cos(x) = 1/2，於 [0, 2π] 之解為 x = π/3 或 x = 5π/3。",
    ],
  },
  {
    title: "113學年度 高三上 第一次段考 英文科 試題卷",
    description: "範圍：龍騰第五冊 L1–L4、核心字彙 Level 5 與綜合測驗、文意選填及篇章結構。",
    grade: "高三",
    subject: "英文",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 312,
    daysAgo: 3,
    questions: [
      "Part I. Vocabulary (20%)\n1. The committee made a ________ effort to reduce single-use plastic across the entire campus.\n(A) deliberate   (B) fragile   (C) hesitant   (D) trivial",
      "2. Because of the prolonged drought, local farmers had to ________ new irrigation techniques.\n(A) abandon   (B) adopt   (C) distort   (D) postpone",
      "Part II. Cloze Test (20%)\nPublic libraries have evolved from quiet rooms filled solely with printed books into vibrant community hubs. Today, students gather not only to borrow reference materials __3__ to collaborate on digital research projects.",
      "Part III. Reading Comprehension & Translation (20%)\n請翻譯：養成規律的閱讀習慣不僅能拓展視野，也能有效提升寫作與思考能力。",
    ],
    answers: [
      "Part I 參考答案：1. (A) deliberate   2. (B) adopt",
      "Part II 參考答案：3. but also（not only ... but also 句型）",
      "Part III 參考翻譯：Developing a regular reading habit not only broadens one's horizons but also effectively improves writing and thinking skills.",
    ],
  },
  {
    title: "113學年度 高一上 第一次段考 國文科 試題卷",
    description: "範圍：師說、桃花源記、現代詩選讀及語文常識（漢字演變與六書）。",
    grade: "高一",
    subject: "國文",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 196,
    daysAgo: 5,
    questions: [
      "一、單選題（每題 4 分）\n1. 下列「」內的字音，何組完全相同？\n(A) 句「讀」／案「牘」   (B) 貽「笑」／心「怡」   (C) 阡「陌」／「驀」然   (D) 豁「然」／「聒」噪",
      "2. 韓愈〈師說〉一文中，提出「師者，所以傳道、受業、解惑也」，其寫作動機為何？\n(A) 闡述科舉考試制度   (B) 針砭當時恥學於師的風氣   (C) 讚頌宮廷禮樂   (D) 記敘貶官潮州經歷",
      "3. 陶淵明〈桃花源記〉中「黃髮垂髫，並怡然自樂」一句，「黃髮」與「垂髫」分別代指何者？",
      "二、簡答題（20 分）\n4. 試比較〈師說〉中「古之聖人」與「今之眾人」在從師態度上的差異。",
    ],
    answers: [
      "一、選擇題解答：1. (B)（皆讀 ㄧˊ）   2. (B)   3. 老人與小孩。",
      "二、簡答題參考重點：古之聖人才能出眾仍從師問學，故聖益聖；今之眾人才能不及聖人卻恥學於師，故愚益愚。",
    ],
  },
  {
    title: "113學年度 高二上 第一次段考 選修物理 I 試題卷",
    description: "範圍：Ch1 測量與不確定度、Ch2 直線運動與平面運動（拋體運動、相對速度）。",
    grade: "高二",
    subject: "物理",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 3,
    answerPageCount: 2,
    downloadCount: 229,
    daysAgo: 6,
    questions: [
      "一、單選題（每題 5 分）\n1. 一物體自靜止開始作等加速度直線運動，若第 2 秒末的速度為 8 m/s，則前 4 秒內的總位移為何？\n(A) 16 m   (B) 24 m   (C) 32 m   (D) 64 m",
      "2. 以初速 20 m/s、仰角 30° 自水平地面斜向拋出一球（取 g = 10 m/s²），求球達最高點所需時間。\n(A) 0.5 s   (B) 1.0 s   (C) 1.73 s   (D) 2.0 s",
      "3. 下列關於 A 類與 B 類不確定度的敘述，何者正確？",
      "二、計算題（25 分）\n4. 自高 45 m 之塔頂水平拋出一石塊，初速為 15 m/s（g = 10 m/s²）。求：(1) 落地時間；(2) 水平射程；(3) 著地瞬間之速度大小。",
    ],
    answers: [
      "一、單選題解答\n1. (C) 32 m。解析：a = 4 m/s²，Δx = (1/2)(4)(16) = 32 m。\n2. (B) 1.0 s。解析：v_y0 = 20 sin30° = 10 m/s，t = 10/10 = 1.0 s。",
      "二、計算題解答\n4. (1) 45 = 5t² ⇒ t = 3 s。\n(2) R = 15 × 3 = 45 m。\n(3) v_y = 30 m/s，v = √(15² + 30²) = 15√5 m/s。",
    ],
  },
  {
    title: "113學年度 高三 學測第一次全校模擬考 自然科",
    description: "涵蓋必修物理、必修化學、必修生物與必修地球科學，含探究與實作混合題型。",
    grade: "高三",
    subject: "自然",
    category: "模擬考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 389,
    daysAgo: 1,
    questions: [
      "第 1 題（化學）：在標準狀態下，下列哪一種物質屬於純物質而非混合物？\n(A) 空氣   (B) 鹽酸   (C) 蒸餾水   (D) 汽油",
      "第 2 題（生物）：真核細胞中，主要負責行有氧呼吸並產生大量 ATP 的胞器為何？\n(A) 粒線體   (B) 高基氏體   (C) 溶體   (D) 核糖體",
      "第 3 題（探究與實作）：某組同學測量不同溫度下酵素催化雙氧水分解的產氣速率，請指出本實驗的操作變因與應變變因。",
    ],
    answers: [
      "1. (C) 蒸餾水（固定組成 H₂O）。\n2. (A) 粒線體。\n3. 操作變因：反應溫度；應變變因：氧氣產生速率。",
    ],
  },
  {
    title: "113學年度 國三上 第一次段考 數學科 試題卷",
    description: "範圍：九上第一章 相似形與比例線段（平行線截比例線段、三角形相似性質）。",
    grade: "國三",
    subject: "數學",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 175,
    daysAgo: 8,
    questions: [
      "1. 在 △ABC 中，D、E 分別在 AB、AC 上且 DE // BC。若 AD = 4、DB = 6、AE = 6，則 EC = ？\n(A) 4   (B) 8   (C) 9   (D) 12",
      "2. 兩個相似三角形的對應邊長比為 3 : 5，則其面積比為何？\n(A) 3 : 5   (B) 6 : 10   (C) 9 : 25   (D) 27 : 125",
      "3. 同一時間測得身高 160 公分的同學影長為 120 公分，若旗竿影長為 6 公尺，求旗竿實際高度。",
    ],
    answers: [
      "1. (C) 9（4 : 6 = 6 : EC）。\n2. (C) 9 : 25。\n3. 8 公尺（1.6 : 1.2 = h : 6 ⇒ h = 8）。",
    ],
  },
  {
    title: "113學年度 高二上 第一次段考 選修化學 I",
    description: "範圍：物質的組成與反應、氣體定律（波以耳、查理與理想氣體方程式 PV = nRT）。",
    grade: "高二",
    subject: "化學",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: false,
    pageCount: 2,
    answerPageCount: 0,
    downloadCount: 118,
    daysAgo: 9,
    questions: [
      "1. 在定溫下，將 2 atm、3 L 的理想氣體壓縮至體積為 1.5 L，此時壓力為何？\n(A) 1 atm   (B) 2 atm   (C) 4 atm   (D) 6 atm",
      "2. 在 STP（0°C, 1 atm）條件下，1 莫耳理想氣體的體積約為多少公升？\n(A) 11.2 L   (B) 22.4 L   (C) 24.5 L   (D) 44.8 L",
      "3. 簡述道耳頓分壓定律的適用條件，並舉一生活實例。",
    ],
    answers: [],
  },
  {
    title: "113學年度 高一上 期中考 必修生物 試題卷",
    description: "範圍：細胞的構造與功能、細胞分裂與遺傳物質 DNA 複製基礎。",
    grade: "高一",
    subject: "生物",
    category: "期中考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 142,
    daysAgo: 12,
    questions: [
      "1. 植物細胞有別於動物細胞之主要構造為何？\n(A) 細胞膜與核糖體   (B) 細胞壁與葉綠體   (C) 粒線體與細胞核   (D) 內質網與中心粒",
      "2. 減數分裂結束後，所產生的子細胞染色體套數為母細胞的幾倍？",
    ],
    answers: ["1. (B) 細胞壁與葉綠體。\n2. 一半（由 2n 變為 n）。"],
  },
  {
    title: "113學年度 國二上 第一次段考 英文科 試題卷",
    description: "範圍：康軒第三冊 Unit 1–Unit 2（過去簡單式、不規則動詞變化與不定代名詞）。",
    grade: "國二",
    subject: "英文",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 134,
    daysAgo: 14,
    questions: [
      "1. Tom ________ to the science museum with his classmates last Sunday.\n(A) go   (B) goes   (C) went   (D) going",
      "2. Did you finish your math homework? — Yes, I ________ it an hour ago.",
    ],
    answers: ["1. (C) went\n2. finished"],
  },
  {
    title: "113學年度 國一上 第一次段考 國文科 試題卷",
    description: "範圍：雅量、夏夜、絕句選及標點符號與詞性辨析。",
    grade: "國一",
    subject: "國文",
    category: "第一次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 161,
    daysAgo: 15,
    questions: [
      "1. 宋晶宜〈雅量〉一文中，同一塊衣料被看成「棋盤」、「稿紙」與「綠豆糕」，作者想表達什麼道理？",
      "2. 楊喚〈夏夜〉一詩運用大量擬人法，請舉出詩中兩句為例並說明其效果。",
    ],
    answers: [
      "1. 每個人的生活背景與性格不同，對事物的看法各異，應學會尊重與欣賞他人觀點。",
      "2. 如「撒了滿天的珍珠和一枚又大又亮的銀幣」、「小雞們睡了」等，營造生動溫馨的夏夜氛圍。",
    ],
  },
  {
    title: "112學年度 高二下 期末考 數學B 試題卷",
    description: "範圍：空間概念、條件機率、貝氏定理與矩陣初步應用。",
    grade: "高二",
    subject: "數學",
    category: "期末考",
    year: 112,
    semester: "下學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 204,
    daysAgo: 28,
    questions: [
      "1. 擲一顆公正骰子，已知出現點數為偶數，則該點數為 4 的條件機率為何？",
      "2. 試計算二階矩陣 A = [[1, 2], [3, 4]] 之行列式值 det(A)。",
    ],
    answers: ["1. 1/3（偶數為 {2, 4, 6}）。\n2. 1×4 - 2×3 = -2。"],
  },
  {
    title: "112學年度 高一下 第二次段考 社會科（歷史・地理）",
    description: "範圍：臺灣史戰後發展、東亞海洋貿易史與地形系統。",
    grade: "高一",
    subject: "社會",
    category: "第二次段考",
    year: 112,
    semester: "下學期",
    hasAnswer: false,
    pageCount: 2,
    answerPageCount: 0,
    downloadCount: 93,
    daysAgo: 35,
    questions: [
      "1. 十七世紀荷蘭聯合東印度公司以臺灣大員為據點，主要扮演何種貿易角色？",
      "2. 簡述臺灣東部斷層海岸（如清水斷崖）與西部沙岸地形的主要成因差異。",
    ],
    answers: [],
  },
  {
    title: "112學年度 國三下 會考第二次模擬考 社會科",
    description: "全冊總複習：歷史、地理與公民跨科素養題組。",
    grade: "國三",
    subject: "社會",
    category: "模擬考",
    year: 112,
    semester: "下學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 267,
    daysAgo: 42,
    questions: [
      "1. 我國憲法規定，中央政府採取五權分立制度，其中負責審議中央政府總預算案的機關為何？",
      "2. 根據季風氣候特徵，臺灣冬季盛行何種風向，並使哪一地區較易降雨？",
    ],
    answers: ["1. 立法院。\n2. 東北季風，使臺灣東北部（基隆、宜蘭等迎風面）較易降雨。"],
  },
  {
    title: "112學年度 高三上 期末考 歷史科 試題卷",
    description: "範圍：選修歷史 世界史專題—工業革命、民族主義與冷戰格局。",
    grade: "高三",
    subject: "歷史",
    category: "期末考",
    year: 112,
    semester: "上學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 88,
    daysAgo: 55,
    questions: [
      "1. 十八世紀工業革命首先發源於英國，請列舉三項有利於英國率先展開工業化的歷史條件。",
      "2. 說明馬歇爾計畫在冷戰初期對西歐經濟重建的意義。",
    ],
    answers: [
      "1. 豐富的煤鐵資源、穩定的君主立憲政局、廣大海外殖民地與市場、資金與技術累積。",
      "2. 美國提供經濟援助協助西歐復興，同時防堵共產主義勢力向西擴張。",
    ],
  },
  {
    title: "112學年度 國二下 期末考 自然科（理化）試題卷",
    description: "範圍：八下 酸鹼鹽、反應速率、有機化合物與力與壓力。",
    grade: "國二",
    subject: "自然",
    category: "期末考",
    year: 112,
    semester: "下學期",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 152,
    daysAgo: 61,
    questions: [
      "1. 常溫下 pH = 3 的水溶液屬於酸性、中性或鹼性？其氫離子濃度為多少 M？",
      "2. 將 2 公斤重的木塊置於面積 0.04 平方公尺的桌面上，求木塊對桌面的壓力（以 kgw/m² 表示）。",
    ],
    answers: ["1. 酸性，[H⁺] = 10⁻³ M。\n2. P = 2 / 0.04 = 50 kgw/m²。"],
  },
  {
    title: "112學年度 高一下 第一次段考 地理科 試題卷",
    description: "範圍：氣候系統、人口轉型與都市化發展。",
    grade: "高一",
    subject: "地理",
    category: "第一次段考",
    year: 112,
    semester: "下學期",
    hasAnswer: false,
    pageCount: 2,
    answerPageCount: 0,
    downloadCount: 76,
    daysAgo: 70,
    questions: [
      "1. 比較溫帶地中海型氣候與副熱帶季風氣候的降水季節分布差異。",
      "2. 繪圖說明人口轉型模式四階段之出生率與死亡率變化趨勢。",
    ],
    answers: [],
  },
  {
    title: "111學年度 高三 學測總複習 公民與社會 試題卷",
    description: "範圍：民主政治、法律基本原則與市場供需均衡分析。",
    grade: "高三",
    subject: "公民",
    category: "模擬考",
    year: 111,
    semester: "全學年",
    hasAnswer: true,
    pageCount: 2,
    answerPageCount: 1,
    downloadCount: 184,
    daysAgo: 95,
    questions: [
      "1. 當政府對某商品設定低於市場均衡價格的「價格上限」時，市場將產生超額供給或超額需求？",
      "2. 試區分「無罪推定原則」與「罪刑法定主義」的核心意涵。",
    ],
    answers: [
      "1. 超額需求（供不應求）。",
      "2. 無罪推定：未經審判證明有罪確定前，推定為無罪；罪刑法定：行為之處罰以行為時法律有明文規定者為限。",
    ],
  },
  {
    title: "113學年度 高二上 第二次段考 數學A 草稿（待審核）",
    description: "教務處預先建檔，待段考結束並確認無誤後改為公開顯示。",
    grade: "高二",
    subject: "數學",
    category: "第二次段考",
    year: 113,
    semester: "上學期",
    hasAnswer: false,
    pageCount: 1,
    answerPageCount: 0,
    downloadCount: 0,
    daysAgo: 0,
    isVisible: false,
    questions: ["（本試卷目前為隱藏待審核狀態，僅管理員於後台可見。）"],
    answers: [],
  },
];

async function main() {
  console.log("🚀 開始初始化校內考古題資料庫與示範 PDF...");
  await fs.mkdir(STORAGE_DIR, { recursive: true });

  // 1. Apply RLS SQL
  try {
    const rlsSql = await fs.readFile(
      path.resolve(process.cwd(), "src/db/rls.sql"),
      "utf8"
    );
    await db.execute(sql.raw(rlsSql));
    console.log("✔ 已套用 PostgreSQL RLS 權限原則");
  } catch (err) {
    console.warn("⚠ RLS SQL 套用提示：", (err as Error).message);
  }

  // 2. Seed Users (Admin, Student, Preview)
  const adminHash = await bcrypt.hash("Admin@1234", 12);
  const studentHash = await bcrypt.hash("Student@1234", 12);

  await db
    .insert(users)
    .values([
      {
        email: "admin@school.edu.tw",
        name: "林教務（管理員）",
        role: "admin",
        authProvider: "local",
        passwordHash: adminHash,
        emailVerified: true,
        isActive: true,
        department: "教務處試務組",
      },
      {
        email: "teacher.chen@school.edu.tw",
        name: "陳怡君 老師",
        role: "admin",
        authProvider: "local",
        passwordHash: adminHash,
        emailVerified: true,
        isActive: true,
        department: "數學科教學研究會",
      },
      {
        email: "student@school.edu.tw",
        name: "王小明",
        role: "student",
        authProvider: "local",
        passwordHash: studentHash,
        emailVerified: true,
        isActive: true,
        department: "高二忠班",
      },
      {
        email: "preview@school.edu.tw",
        name: "預覽訪客",
        role: "student",
        authProvider: "preview",
        passwordHash: null,
        emailVerified: true,
        isActive: true,
        department: "測試預覽模式",
      },
    ])
    .onConflictDoNothing({ target: users.email });

  const allUsers = await db.select().from(users);
  const adminUser = allUsers.find((u) => u.email === "admin@school.edu.tw")!;
  const studentUser = allUsers.find((u) => u.email === "student@school.edu.tw")!;
  const previewUser = allUsers.find((u) => u.email === "preview@school.edu.tw")!;

  // 3. Seed Grades
  const gradeSeeds = [
    { name: "國一", level: "國中", sortOrder: 1 },
    { name: "國二", level: "國中", sortOrder: 2 },
    { name: "國三", level: "國中", sortOrder: 3 },
    { name: "高一", level: "高中", sortOrder: 4 },
    { name: "高二", level: "高中", sortOrder: 5 },
    { name: "高三", level: "高中", sortOrder: 6 },
  ];
  await db
    .insert(grades)
    .values(gradeSeeds)
    .onConflictDoNothing({ target: grades.name });
  const gradeRows = await db.select().from(grades);
  const gradeMap = new Map(gradeRows.map((g) => [g.name, g.id]));

  // 4. Seed Classes
  const classNames = ["忠班", "孝班", "仁班", "愛班"];
  const classValues: { gradeId: number; name: string; sortOrder: number }[] = [];
  for (const g of gradeRows) {
    classNames.forEach((cn, idx) => {
      classValues.push({ gradeId: g.id, name: cn, sortOrder: idx + 1 });
    });
  }
  await db
    .insert(classes)
    .values(classValues)
    .onConflictDoNothing({ target: [classes.gradeId, classes.name] });
  const classRows = await db.select().from(classes);

  // 5. Seed Subjects
  const subjectSeeds = [
    { name: "國文", code: "CHI", color: "rose", sortOrder: 1 },
    { name: "英文", code: "ENG", color: "blue", sortOrder: 2 },
    { name: "數學", code: "MATH", color: "indigo", sortOrder: 3 },
    { name: "自然", code: "SCI", color: "emerald", sortOrder: 4 },
    { name: "社會", code: "SOC", color: "amber", sortOrder: 5 },
    { name: "物理", code: "PHY", color: "cyan", sortOrder: 6 },
    { name: "化學", code: "CHE", color: "violet", sortOrder: 7 },
    { name: "生物", code: "BIO", color: "teal", sortOrder: 8 },
    { name: "地理", code: "GEO", color: "orange", sortOrder: 9 },
    { name: "歷史", code: "HIS", color: "amber", sortOrder: 10 },
    { name: "公民", code: "CIV", color: "slate", sortOrder: 11 },
  ];
  await db
    .insert(subjects)
    .values(subjectSeeds)
    .onConflictDoNothing({ target: subjects.name });
  const subjectRows = await db.select().from(subjects);
  const subjectMap = new Map(subjectRows.map((s) => [s.name, s.id]));

  // 6. Seed Exam Categories
  const categorySeeds = [
    { name: "第一次段考", sortOrder: 1 },
    { name: "第二次段考", sortOrder: 2 },
    { name: "期中考", sortOrder: 3 },
    { name: "期末考", sortOrder: 4 },
    { name: "模擬考", sortOrder: 5 },
    { name: "其他", sortOrder: 6 },
  ];
  await db
    .insert(examCategories)
    .values(categorySeeds)
    .onConflictDoNothing({ target: examCategories.name });
  const categoryRows = await db.select().from(examCategories);
  const categoryMap = new Map(categoryRows.map((c) => [c.name, c.id]));

  // 7. Seed Academic Years
  const yearSeeds = [
    { year: 113, semester: "上學期", label: "113學年度 上學期", isCurrent: true, sortOrder: 1 },
    { year: 112, semester: "下學期", label: "112學年度 下學期", isCurrent: false, sortOrder: 2 },
    { year: 112, semester: "上學期", label: "112學年度 上學期", isCurrent: false, sortOrder: 3 },
    { year: 111, semester: "全學年", label: "111學年度 全學年", isCurrent: false, sortOrder: 4 },
    { year: 111, semester: "下學期", label: "111學年度 下學期", isCurrent: false, sortOrder: 5 },
  ];
  await db
    .insert(academicYears)
    .values(yearSeeds)
    .onConflictDoNothing({ target: academicYears.label });

  // 8. Seed Exams + Generate Real Private PDFs
  const existingExams = await db
    .select({ id: exams.id, title: exams.title, questionFileKey: exams.questionFileKey })
    .from(exams);
  const existingTitles = new Set(existingExams.map((e) => e.title));

  let createdCount = 0;
  for (let i = 0; i < SAMPLE_EXAMS.length; i++) {
    const item = SAMPLE_EXAMS[i];
    if (existingTitles.has(item.title)) {
      continue;
    }

    const gradeId = gradeMap.get(item.grade)!;
    const subjectId = subjectMap.get(item.subject)!;
    const categoryId = categoryMap.get(item.category)!;
    const optionalClass =
      i === 0 ? classRows.find((c) => c.gradeId === gradeId && c.name === "忠班") : null;

    const slug = `seed-exam-${String(i + 1).padStart(2, "0")}`;
    const qKey = `${item.year}/question/${slug}.pdf`;
    const qBuf = await generateExamPdf({
      title: item.title,
      subtitle: item.description.slice(0, 32),
      grade: item.grade,
      subject: item.subject,
      category: item.category,
      year: item.year,
      semester: item.semester,
      isAnswer: false,
      pageCount: item.pageCount,
      questions: item.questions,
      answers: item.answers,
    });
    const qFull = path.join(STORAGE_DIR, qKey);
    await fs.mkdir(path.dirname(qFull), { recursive: true });
    await fs.writeFile(qFull, qBuf);

    let aKey: string | null = null;
    let aName: string | null = null;
    let aSize: number | null = null;
    if (item.hasAnswer) {
      aKey = `${item.year}/answer/${slug}-ans.pdf`;
      aName = `${item.title}_參考答案.pdf`;
      const aBuf = await generateExamPdf({
        title: item.title,
        subtitle: item.description.slice(0, 32),
        grade: item.grade,
        subject: item.subject,
        category: item.category,
        year: item.year,
        semester: item.semester,
        isAnswer: true,
        pageCount: item.answerPageCount || 1,
        questions: item.questions,
        answers: item.answers,
      });
      aSize = aBuf.length;
      const aFull = path.join(STORAGE_DIR, aKey);
      await fs.mkdir(path.dirname(aFull), { recursive: true });
      await fs.writeFile(aFull, aBuf);
    }

    const createdDate = new Date(
      Date.now() - item.daysAgo * 24 * 60 * 60 * 1000 - i * 3600 * 1000
    );

    await db.insert(exams).values({
      title: item.title,
      description: item.description,
      gradeId,
      classId: optionalClass?.id ?? null,
      subjectId,
      categoryId,
      academicYear: item.year,
      semester: item.semester,
      questionFileKey: qKey,
      questionFileName: `${item.title}.pdf`,
      questionFileSize: qBuf.length,
      answerFileKey: aKey,
      answerFileName: aName,
      answerFileSize: aSize,
      hasAnswer: item.hasAnswer,
      pageCount: item.pageCount,
      answerPageCount: item.answerPageCount,
      uploaderId: adminUser.id,
      downloadCount: item.downloadCount,
      viewCount: item.downloadCount * 2 + 31,
      isVisible: item.isVisible ?? true,
      createdAt: createdDate,
      updatedAt: createdDate,
    });
    createdCount++;
  }

  // 9. Seed sample favorites & downloads for student & preview user (idempotent)
  const visibleExams = await db
    .select()
    .from(exams)
    .where(eq(exams.isVisible, true))
    .limit(5);

  if (visibleExams.length >= 3) {
    await db
      .insert(favorites)
      .values([
        { userId: studentUser.id, examId: visibleExams[0].id },
        { userId: studentUser.id, examId: visibleExams[1].id },
        { userId: previewUser.id, examId: visibleExams[0].id },
        { userId: previewUser.id, examId: visibleExams[2].id },
      ])
      .onConflictDoNothing({ target: [favorites.userId, favorites.examId] });

    const existingDownloads = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(downloads);
    if ((existingDownloads[0]?.count ?? 0) === 0) {
      await db.insert(downloads).values([
        {
          userId: studentUser.id,
          examId: visibleExams[0].id,
          fileType: "question",
          downloadedAt: new Date(Date.now() - 86400000 * 2),
        },
        {
          userId: studentUser.id,
          examId: visibleExams[0].id,
          fileType: "answer",
          downloadedAt: new Date(Date.now() - 86400000 * 1),
        },
        {
          userId: previewUser.id,
          examId: visibleExams[1].id,
          fileType: "question",
          downloadedAt: new Date(Date.now() - 3600000 * 5),
        },
      ]);
    }
  }

  // 10. Seed initial activity log if empty
  const existingLogs = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(activityLogs);
  if ((existingLogs[0]?.count ?? 0) === 0) {
    await db.insert(activityLogs).values([
      {
        userId: adminUser.id,
        action: "exam.batch_create",
        targetType: "exam",
        metadata: { count: SAMPLE_EXAMS.length, note: "系統初始建置匯入示範考卷" },
        ipAddress: "127.0.0.1",
      },
    ]);
  }

  console.log(
    `✔ 初始化完成！本次新建 ${createdCount} 份考古題與私有 PDF（總計 ${existingExams.length + createdCount} 份）。`
  );
  console.log("  管理員測試帳號：admin@school.edu.tw / Admin@1234");
  console.log("  學生測試帳號：  student@school.edu.tw / Student@1234");
  console.log("  快速預覽帳號：  preview@school.edu.tw（登入頁右下角一鍵進入）");
}

main()
  .catch((err) => {
    console.error("✖ Seed 失敗：", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
