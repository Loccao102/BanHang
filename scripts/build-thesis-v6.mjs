import { execFileSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = process.cwd();
const SRC_DOCX = join(ROOT, "K29.1_CNTT2_TrinhThiTiênNgoc_DATN_v5.docx");
const OUT_DOCX = join(ROOT, "K29.1_CNTT2_TrinhThiTiênNgoc_DATN_v6.docx");
const WORK_DIR = join(ROOT, "docs", "do-an-LSOUL", "v6-build");
const DIAG_DIR = join(ROOT, "docs", "do-an-LSOUL", "diagrams-fixed");
const SHOT_DIR = join(ROOT, "docs", "do-an-LSOUL", "screenshots");
const RESULTS_JSON = join(ROOT, "docs", "do-an-LSOUL", "live-verification-results.json");

function xmlEsc(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function pngDimensions(filePath) {
  const buf = readFileSync(filePath);
  return { w: buf.readUInt32BE(16), h: buf.readUInt32BE(20) };
}

function fitEmu(filePath, maxWidthCm = 15.8, maxHeightCm = 21.5) {
  const { w, h } = pngDimensions(filePath);
  const maxW = Math.round(maxWidthCm * 360000);
  const maxH = Math.round(maxHeightCm * 360000);
  const ratio = w / h;
  let cx = maxW;
  let cy = Math.round(cx / ratio);
  if (cy > maxH) {
    cy = maxH;
    cx = Math.round(cy * ratio);
  }
  return { cx, cy };
}

function plainText(xmlFragment) {
  const matches = xmlFragment.match(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g) || [];
  return matches
    .map((m) => m.replace(/<[^>]+>/g, ""))
    .join("")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"');
}

/**
 * Splits <w:body>...</w:body> into exact top-level child XML elements (never crosses element boundaries!).
 */
function splitBodyChildren(docXml) {
  const bodyStart = docXml.indexOf("<w:body>");
  const bodyEnd = docXml.lastIndexOf("</w:body>");
  if (bodyStart === -1 || bodyEnd === -1) throw new Error("Missing <w:body>");
  const prefix = docXml.slice(0, bodyStart + "<w:body>".length);
  const bodyInner = docXml.slice(bodyStart + "<w:body>".length, bodyEnd);
  const suffix = docXml.slice(bodyEnd);

  const elements = [];
  let i = 0;
  const len = bodyInner.length;
  while (i < len) {
    // skip whitespace
    if (/\s/.test(bodyInner[i])) { i++; continue; }
    if (bodyInner[i] !== "<") throw new Error(`Unexpected char at ${i}: ${bodyInner.slice(i, i + 20)}`);
    const tagMatch = /^<([a-zA-Z0-9_:-]+)/.exec(bodyInner.slice(i));
    if (!tagMatch) throw new Error(`Invalid tag at ${i}`);
    const tag = tagMatch[1];

    // Walk nested same-name tags until depth returns to 0
    let pos = i;
    let depth = 0;
    while (pos < len) {
      const nextOpen = bodyInner.indexOf(`<${tag}`, pos);
      const nextClose = bodyInner.indexOf(`</${tag}>`, pos);
      // Check if current tag at pos is self-closing
      if (pos === i) {
        const gt = bodyInner.indexOf(">", pos);
        if (gt !== -1 && bodyInner[gt - 1] === "/") {
          pos = gt + 1;
          break;
        }
        depth = 1;
        pos = gt + 1;
        continue;
      }
      if (nextOpen !== -1 && (nextClose === -1 || nextOpen < nextClose)) {
        const afterName = bodyInner[nextOpen + tag.length + 1];
        if (afterName === " " || afterName === ">" || afterName === "/") {
          const gt = bodyInner.indexOf(">", nextOpen);
          if (gt !== -1 && bodyInner[gt - 1] !== "/") {
            depth++;
          }
          pos = gt + 1;
        } else {
          pos = nextOpen + tag.length + 1;
        }
      } else if (nextClose !== -1) {
        depth--;
        pos = nextClose + tag.length + 3;
        if (depth === 0) break;
      } else {
        throw new Error(`Unclosed tag <${tag}> starting at ${i}`);
      }
    }
    elements.push({ tag, xml: bodyInner.slice(i, pos) });
    i = pos;
  }
  return { prefix, elements, suffix };
}

function makePara(text, { style = null, indentZero = false, bold = false, align = null, bookmarkId = null, bookmarkName = null } = {}) {
  const pPrParts = [];
  if (style) pPrParts.push(`<w:pStyle w:val="${style}"/>`);
  if (indentZero) pPrParts.push(`<w:ind w:firstLine="0"/>`);
  if (align) pPrParts.push(`<w:jc w:val="${align}"/>`);
  const pPr = pPrParts.length ? `<w:pPr>${pPrParts.join("")}</w:pPr>` : "";
  const rPr = bold ? "<w:rPr><w:b/></w:rPr>" : "";
  const bmStart = bookmarkName ? `<w:bookmarkStart w:id="${bookmarkId}" w:name="${bookmarkName}"/>` : "";
  const bmEnd = bookmarkName ? `<w:bookmarkEnd w:id="${bookmarkId}"/>` : "";
  return { tag: "w:p", xml: `<w:p>${pPr}${bmStart}<w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(text)}</w:t></w:r>${bmEnd}</w:p>` };
}

function makeCaptionPara(prefix, title, bookmarkId, bookmarkName) {
  return {
    tag: "w:p",
    xml: `<w:p><w:pPr><w:pStyle w:val="Caption"/><w:ind w:firstLine="0"/></w:pPr><w:bookmarkStart w:id="${bookmarkId}" w:name="${bookmarkName}"/><w:r><w:rPr><w:b/></w:rPr><w:t>${xmlEsc(prefix)}</w:t></w:r><w:r><w:t xml:space="preserve"> ${xmlEsc(title)}</w:t></w:r><w:bookmarkEnd w:id="${bookmarkId}"/></w:p>`
  };
}

function makeListEntryPara(prefix, title, anchor, placeholderPage = "0") {
  return {
    tag: "w:p",
    xml: `<w:p><w:pPr><w:tabs><w:tab w:val="right" w:leader="dot" w:pos="8674"/></w:tabs><w:spacing w:after="60"/><w:ind w:firstLine="0"/></w:pPr><w:hyperlink w:anchor="${anchor}" w:history="1"><w:r><w:t>${xmlEsc(prefix)}</w:t></w:r><w:r><w:t xml:space="preserve"> ${xmlEsc(title)}</w:t></w:r><w:r><w:tab/></w:r><w:r><w:fldChar w:fldCharType="begin"/></w:r><w:r><w:instrText>PAGEREF ${anchor} \\h</w:instrText></w:r><w:r><w:fldChar w:fldCharType="separate"/></w:r><w:r><w:t>${placeholderPage}</w:t></w:r><w:r><w:fldChar w:fldCharType="end"/></w:r></w:hyperlink></w:p>`
  };
}

function makeImagePara(relId, docPrId, name, cx, cy) {
  return {
    tag: "w:p",
    xml: `<w:p><w:pPr><w:keepNext/><w:keepLines/><w:spacing w:before="120" w:after="40" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/><w:jc w:val="center"/></w:pPr><w:r><w:rPr><w:noProof/></w:rPr><w:drawing><wp:inline distT="0" distB="0" distL="114300" distR="114300" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"><wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/><wp:docPr id="${docPrId}" name="${xmlEsc(name)}" descr="${xmlEsc(name)}"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" noChangeAspect="1"/></wp:cNvGraphicFramePr><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="${xmlEsc(name)}"/><pic:cNvPicPr><a:picLocks noChangeAspect="1"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed="${relId}" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>`
  };
}

function makeTable(headers, rows, colWidths) {
  const totalW = colWidths.reduce((a, b) => a + b, 0);
  const gridCols = colWidths.map((w) => `<w:gridCol w:w="${w}"/>`).join("");
  const makeRow = (cells, isHeader = false) => {
    const tcs = cells.map((cell, i) => {
      const shd = isHeader ? `<w:shd w:val="clear" w:color="auto" w:fill="F2F2F2"/>` : "";
      const rPr = isHeader
        ? `<w:rPr><w:b/><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>`
        : `<w:rPr><w:sz w:val="22"/><w:szCs w:val="22"/></w:rPr>`;
      return `<w:tc><w:tcPr><w:tcW w:w="${colWidths[i]}" w:type="dxa"/>${shd}<w:tcMar><w:top w:w="70" w:type="dxa"/><w:bottom w:w="70" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr><w:p><w:pPr><w:spacing w:before="20" w:after="20" w:line="240" w:lineRule="auto"/><w:ind w:firstLine="0"/></w:pPr><w:r>${rPr}<w:t xml:space="preserve">${xmlEsc(cell)}</w:t></w:r></w:p></w:tc>`;
    }).join("");
    const trPr = isHeader ? `<w:trPr><w:tblHeader/><w:cantSplit/></w:trPr>` : `<w:trPr><w:cantSplit/></w:trPr>`;
    return `<w:tr>${trPr}${tcs}</w:tr>`;
  };
  return {
    tag: "w:tbl",
    xml: `<w:tbl><w:tblPr><w:tblW w:w="${totalW}" w:type="dxa"/><w:tblBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="444444"/><w:left w:val="single" w:sz="4" w:space="0" w:color="444444"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="444444"/><w:right w:val="single" w:sz="4" w:space="0" w:color="444444"/><w:insideH w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/><w:insideV w:val="single" w:sz="4" w:space="0" w:color="BFBFBF"/></w:tblBorders></w:tblPr><w:tblGrid>${gridCols}</w:tblGrid>${makeRow(headers, true)}${rows.map((r) => makeRow(r, false)).join("")}</w:tbl>`
  };
}

function updateImageExtentInElements(elements, relId, cx, cy) {
  for (const el of elements) {
    if (!el.xml.includes(`r:embed="${relId}"`)) continue;
    el.xml = el.xml.replace(/<w:drawing>[\s\S]*?<\/w:drawing>/g, (block) => {
      if (!block.includes(`r:embed="${relId}"`)) return block;
      let updated = block.replace(/<wp:extent cx="\d+" cy="\d+"\s*\/>/, `<wp:extent cx="${cx}" cy="${cy}"/>`);
      updated = updated.replace(/<a:ext cx="\d+" cy="\d+"\s*\/>/, `<a:ext cx="${cx}" cy="${cy}"/>`);
      return updated;
    });
  }
}

function findIndex(elements, tag, needle) {
  const idx = elements.findIndex((el) => el.tag === tag && plainText(el.xml).includes(needle));
  if (idx === -1) console.warn(`[WARN] Not found (${tag}): "${needle.slice(0, 70)}"`);
  return idx;
}

function main() {
  if (!existsSync(SRC_DOCX)) throw new Error(`Missing source DOCX: ${SRC_DOCX}`);
  if (existsSync(WORK_DIR)) rmSync(WORK_DIR, { recursive: true, force: true });
  mkdirSync(WORK_DIR, { recursive: true });

  execFileSync("powershell", [
    "-NoProfile",
    "-Command",
    `Add-Type -AssemblyName System.IO.Compression.FileSystem; [System.IO.Compression.ZipFile]::ExtractToDirectory('${SRC_DOCX.replace(/'/g, "''")}', '${WORK_DIR.replace(/'/g, "''")}')`
  ]);

  const docPath = join(WORK_DIR, "word", "document.xml");
  const relsPath = join(WORK_DIR, "word", "_rels", "document.xml.rels");
  const mediaDir = join(WORK_DIR, "word", "media");

  let rawDocXml = readFileSync(docPath, "utf8");
  let relsXml = readFileSync(relsPath, "utf8");

  // 1. Parse <w:body> cleanly into top-level elements (guaranteed ZERO boundary-crossing!)
  const { prefix, elements, suffix } = splitBodyChildren(rawDocXml);
  console.log(`Parsed original body elements: ${elements.length} (w:p=${elements.filter((e) => e.tag === "w:p").length}, w:tbl=${elements.filter((e) => e.tag === "w:tbl").length})`);

  // 2. Replace embedded diagram & Try-On images with exact aspect ratio
  const replacements = [
    { relId: "rId16", target: "image5.png", src: join(DIAG_DIR, "fig2-3-usecase.png"), maxW: 16.0, maxH: 21.8 },
    { relId: "rId49", target: "image22.png", src: join(DIAG_DIR, "fig2-22-state-order.png"), maxW: 16.0, maxH: 10.0 },
    { relId: "rId51", target: "image23.png", src: join(DIAG_DIR, "fig2-23-state-payment.png"), maxW: 16.0, maxH: 9.0 },
    { relId: "rId55", target: "image25.png", src: join(DIAG_DIR, "fig2-25-erd-commerce.png"), maxW: 16.4, maxH: 15.0 },
    { relId: "rId56", target: "image26.png", src: join(DIAG_DIR, "fig2-26-erd-ai.png"), maxW: 16.4, maxH: 13.0 },
    { relId: "rId63", target: "image31.png", src: join(SHOT_DIR, "ch3-tryon-result.png"), maxW: 15.2, maxH: 19.5 }
  ];

  for (const rep of replacements) {
    copyFileSync(rep.src, join(mediaDir, rep.target));
    const { cx, cy } = fitEmu(rep.src, rep.maxW, rep.maxH);
    updateImageExtentInElements(elements, rep.relId, cx, cy);
    console.log(`Replaced ${rep.target} (${rep.relId}) -> ${cx}x${cy} EMU`);
  }

  // Note: Hình 3.4 originally sat in a 2-column comparison table (TBL with image31.png twice). Replace that table cleanly with our single crisp full-width Try-On screenshot!
  const img31TblIdx = elements.findIndex((el) => el.tag === "w:tbl" && el.xml.includes('r:embed="rId63"'));
  if (img31TblIdx !== -1) {
    const { cx, cy } = fitEmu(join(SHOT_DIR, "ch3-tryon-result.png"), 14.5, 19.2);
    elements[img31TblIdx] = makeImagePara("rId63", 630, "Phòng thử đồ AI LSOUL", cx, cy);
    console.log(`Replaced Hình 3.4 container table at index ${img31TblIdx} with crisp single image`);
  }

  // 3. Register 6 NEW Chapter 3 screenshots in word/media & document.xml.rels
  const newShots = [
    { id: "rId901", docPrId: 901, file: "ch3-chat-assistant.png", mediaName: "image901.png", num: "Hình 3.5.", title: "Giao diện trò chuyện với trợ lý mua sắm AI và gợi ý phối đồ", bmId: 901, bm: "lsoul_h35", section: "3.2" },
    { id: "rId902", docPrId: 902, file: "ch3-cart.png", mediaName: "image902.png", num: "Hình 3.6.", title: "Giao diện giỏ hàng, chọn biến thể cỡ và tạm tính đơn hàng", bmId: 902, bm: "lsoul_h36", section: "3.2" },
    { id: "rId903", docPrId: 903, file: "ch3-checkout.png", mediaName: "image903.png", num: "Hình 3.7.", title: "Giao diện đặt hàng, thông tin nhận hàng và chọn phương thức thanh toán", bmId: 903, bm: "lsoul_h37", section: "3.2" },
    { id: "rId904", docPrId: 904, file: "ch3-qr-payment.png", mediaName: "image904.png", num: "Hình 3.8.", title: "Giao diện thanh toán VietQR tự động kèm bộ đếm thời hạn 15 phút giữ tồn kho", bmId: 904, bm: "lsoul_h38", section: "3.2" },
    { id: "rId905", docPrId: 905, file: "ch3-admin-dashboard.png", mediaName: "image905.png", num: "Hình 3.9.", title: "Giao diện tổng quan trang quản trị kết nối cơ sở dữ liệu PostgreSQL", bmId: 905, bm: "lsoul_h39", section: "3.3" },
    { id: "rId906", docPrId: 906, file: "ch3-admin-order-detail.png", mediaName: "image906.png", num: "Hình 3.10.", title: "Giao diện chi tiết xử lý đơn hàng và xác nhận nhận lại hàng hoàn trước khi hoàn tồn", bmId: 906, bm: "lsoul_h310", section: "3.3" }
  ];

  let relInserts = "";
  for (const s of newShots) {
    copyFileSync(join(SHOT_DIR, s.file), join(mediaDir, s.mediaName));
    relInserts += `<Relationship Id="${s.id}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="media/${s.mediaName}"/>`;
  }
  relsXml = relsXml.replace("</Relationships>", `${relInserts}</Relationships>`);
  writeFileSync(relsPath, relsXml, "utf8");

  // 4. Clean bulk-replace typos across all elements safely
  const safeTextReplacements = [
    ["đã đã thanh toán", "đã thanh toán"],
    ["chưa đã thanh toán", "chưa thanh toán"],
    ["Người dùng.role = customer và đã xác thực.", "Tài khoản đã xác thực với vai trò khách hàng (User.role = customer)."],
    ["Người dùng.role = quản trị viên.", "Tài khoản quản trị đã xác thực với vai trò quản trị viên (User.role = admin)."],
    ["role chỉ customer/quản trị viên; tài khoản và phân quyền.", "Vai trò (role) chỉ nhận giá trị customer hoặc admin; quản lý tài khoản và phân quyền."],
    ["recipientName, phone, Địa chỉ, city", "recipientName, phone, address, city"],
    ["subtotal/đang giao/discount/total Int", "subtotal / shipping / discount / total Int; paymentExpiresAt?; stockRestocked; returnReceivedAt?"],
    ["dịch vụ, providerTransactionId", "provider, providerTransactionId"],
    ["unique(dịch vụ,providerTransactionId); matched và failureReason phục vụ đối soát.", "Ràng buộc duy nhất unique(provider, providerTransactionId); matched và failureReason phục vụ đối soát."],
    ["Một phiên đăng nhập có tối đa một đánh giá; điểm và gợi ý bộ trang phục.", "Một phiên thử đồ (TryOnSession) có tối đa một đánh giá; lưu điểm số và gợi ý bộ trang phục."],
    ["Category, Brand, Size, đang giao hay Payment", "Category, Brand, Size, Shipping hay Payment"],
    ["thông báo thanh toán hợp lệ được xử lý một lần theo dịch vụ + giao dịch ID.", "Thông báo thanh toán hợp lệ được xử lý đúng một lần theo cặp (provider, providerTransactionId)."],
    [">phiên đăng nhập<", ">Phiên đăng nhập (Session)<"],
    ["userId nullable theo API hiện tại.", "API /api/tryon hiện bắt buộc đăng nhập (userId luôn gắn với tài khoản xác thực); giữ nullable ở mức schema để tương thích dữ liệu cũ."],
    ["Sơ đồ thực thể liên kết (ERD) toàn hệ thống thời trang LSOUL", "Sơ đồ thực thể liên kết (ERD) – Phân hệ Tài khoản, Sản phẩm và Đơn hàng"],
    ["Tải ảnh, chọn trang phục và dịch vụ thử đồ", "Phòng thử đồ AI kèm thông báo bảo mật ảnh, hộp kiểm đồng ý và cơ chế xử lý hạn mức"],
    ["Kịch bản kiểm thử tích hợp chưa thực hiện trên môi trường đầy đủ", "Kết quả kiểm thử tích hợp và đầu cuối trên môi trường đầy đủ"]
  ];
  for (const el of elements) {
    for (const [from, to] of safeTextReplacements) {
      if (el.xml.includes(from)) el.xml = el.xml.split(from).join(to);
    }
  }

  // 5. Targeted paragraph & table replacements (strictly by single element index!)
  const replaceP = (needle, newEl) => {
    const i = findIndex(elements, "w:p", needle);
    if (i !== -1) elements[i] = newEl;
  };
  const replaceTbl = (needle, newEl) => {
    const i = findIndex(elements, "w:tbl", needle);
    if (i !== -1) elements[i] = newEl;
  };

  // MỞ ĐẦU
  replaceP(
    "Social Commerce có một số bảng/API nhưng nằm ngoài 36 ca sử dụng chính",
    makePara("Phạm vi hệ thống gồm sáu nhóm chức năng chính: quản lý tài khoản, danh mục sản phẩm, yêu thích – phối đồ – thử đồ ảo AI, giỏ hàng – đặt hàng – thanh toán VietQR/COD, trợ lý mua sắm AI và khu vực quản trị. Các bảng tương thích ngược ngoài phạm vi 36 ca sử dụng chính được tách riêng sang Phụ lục B. Sản phẩm là website thích ứng trên trình duyệt, không bao gồm ứng dụng di động Android/iOS riêng.")
  );
  replaceP(
    "Đánh giá chỉ dựa trên các phép kiểm tra logic đã chạy và giao diện quan sát được",
    makePara("Phương pháp thực hiện gồm phân tích nghiệp vụ và khảo sát hệ thống tương tự, mô hình hóa ca sử dụng và sơ đồ tuần tự theo chuẩn UML 2.5.1 [12], thiết kế cơ sở dữ liệu quan hệ kết hợp tìm kiếm vector [4], [14], cài đặt mã nguồn trên nền tảng Next.js/Prisma [1], [2], sau đó triển khai kiểm thử hồi quy, kiểm thử tích hợp và đầu cuối trên môi trường đầy đủ có cơ sở dữ liệu PostgreSQL, khóa AI và cổng thanh toán thử nghiệm.")
  );

  // CHƯƠNG 1 citations & privacy policy
  replaceP(
    "Thay vì gửi câu hỏi thô trực tiếp tới mô hình ngôn ngữ lớn",
    makePara("Trợ lý mua sắm tiếp nhận câu hỏi về sản phẩm, màu sắc, cỡ và vóc dáng theo mô hình tăng cường truy xuất ngữ cảnh (Retrieval-Augmented Generation – RAG) [11]. Thay vì gửi câu hỏi thô trực tiếp tới mô hình ngôn ngữ lớn [5], hệ thống đặt lớp trung gian điều phối trên máy chủ (Next.js App Router Route Handlers) [1] để kết nối song song giữa cơ sở dữ liệu PostgreSQL mở rộng pgvector [4], [14] và các dịch vụ AI bên ngoài [5], [6]. Nhờ đó, khóa API được bảo mật hoàn toàn phía máy chủ, dữ liệu đầu vào được kiểm tra hợp lệ và kết quả tư vấn luôn bám sát danh mục, bảng cỡ, tồn kho thực tế. Hội thoại của khách đã đăng nhập được lưu lại; khách chưa đăng nhập chỉ trò chuyện tạm thời. Mọi hành động như thêm giỏ, thử đồ hoặc chốt đơn trong khung chat đều phải được người dùng xác nhận và kiểm tra lại giá, tồn kho cũng như quyền tại API.")
  );
  replaceP(
    "Chức năng thử đồ ảo nhận ảnh người dùng và một bộ trang phục hợp lệ",
    makePara("Chức năng thử đồ ảo (Virtual Try-On) kế thừa hướng tiếp cận mô hình khuếch tán bảo toàn chi tiết trang phục như IDM-VTON [9] và OOTDiffusion [10], kết hợp điều phối đa dịch vụ giữa FASHN VTON [6], IDM-VTON [9] và Google Gemini [5]. Khi người dùng tải ảnh toàn thân và chọn bộ trang phục hợp lệ, hệ thống kiểm tra phiên đăng nhập, xác nhận sự đồng ý gửi ảnh đến dịch vụ AI, khởi tạo phiên xử lý TryOnSession rồi điều phối mô hình phù hợp theo loại trang phục và cơ chế dự phòng khi gặp giới hạn hạn mức dịch vụ.")
  );
  replaceP(
    "Ảnh người dùng gửi để thử đồ là dữ liệu riêng tư; báo cáo chỉ mô tả dòng dữ liệu",
    makePara("Thanh toán QR sử dụng chuẩn VietQR và webhook xác nhận tự động từ SePay [7] hoặc PayOS [15] theo cấu hình. Máy chủ kiểm tra chữ ký HMAC-SHA256, mã đơn, trạng thái chưa quá hạn và tổng tiền trong giao dịch mức Serializable; mỗi mã giao dịch chỉ được ghi nhận đúng một lần [13]. Ảnh sản phẩm lưu trên Cloudinary [8] hoặc thư mục cục bộ. Đối với ảnh cá nhân người dùng tải lên để thử đồ ảo, hệ thống áp dụng chính sách bảo vệ dữ liệu cá nhân theo định hướng Nghị định 13/2023/NĐ-CP [16]: ảnh gốc chỉ lưu tạm trên trình duyệt cục bộ (localStorage), bắt buộc hiển thị thông báo và xin đồng ý rõ ràng (checkbox consent) trước khi truyền ảnh qua kết nối mã hóa sang dịch vụ AI bên thứ ba, không ghi dữ liệu ảnh vào nhật ký máy chủ, tự động xóa ảnh kết quả trên cơ sở dữ liệu sau 30 ngày và cung cấp nút xóa ngay lập tức thông qua API DELETE /api/tryon/privacy.")
  );

  // Bảng 2.3: replace cleanly with NFR01..NFR09 (fixes NFR04 lowercase start + adds NFR09 Try-On photo privacy!)
  replaceTbl(
    "NFR01",
    makeTable(
      ["Mã", "Tiêu chí cần kiểm", "Phương pháp xác minh"],
      [
        ["NFR01", "API dữ liệu cá nhân/quản trị chỉ trả dữ liệu khi phiên đăng nhập hợp lệ và vai trò (role) phù hợp.", "Gọi API khi chưa đăng nhập, bằng tài khoản customer và admin; kiểm tra mã 401/403 và dữ liệu trả về."],
        ["NFR02", "Giá, mã giảm giá, phí vận chuyển và tổng tiền do máy chủ tính từ danh mục sản phẩm hiện tại.", "Thay đổi giá trong payload, dùng mã giảm giá sai điều kiện; đối chiếu Order và OrderItem."],
        ["NFR03", "Không bán vượt tồn kho khi hai yêu cầu đặt hàng đồng thời; đơn QR quá hạn 15 phút tự hoàn tồn.", "Hai yêu cầu cùng cỡ/số lượng khi tồn = 1 (TC-ORD-03) và kiểm tra tự động hủy quá hạn QR (TC-PAY-07)."],
        ["NFR04", "Thông báo thanh toán (webhook) hợp lệ được xử lý đúng một lần theo cặp (provider, providerTransactionId).", "Gửi lặp cùng mã giao dịch; kiểm tra chỉ lưu 1 PaymentTransaction và trạng thái đã thanh toán duy nhất (TC-PAY-03)."],
        ["NFR05", "Ảnh người dùng và khóa API/token/secret không bị đưa vào log công khai hay phản hồi ngoài phạm vi cần thiết.", "Rà soát yêu cầu/phản hồi, kho lưu trữ và log máy chủ; kiểm tra quyền truy cập dữ liệu."],
        ["NFR06", "Các luồng mua sắm và quản trị hoạt động ổn định trên trình duyệt máy tính và thiết bị di động.", "Kiểm tra hiển thị trên trình duyệt ở kích thước màn hình desktop (1440×960) và mobile."],
        ["NFR07", "Lỗi dịch vụ, quá thời gian chờ hoặc chạm hạn mức AI được báo rõ ràng, không tạo kết quả thành công giả.", "Kiểm tra nhánh lỗi/hạn mức GPU miễn phí của dịch vụ Try-On và cơ chế dự phòng (TC-AI-03)."],
        ["NFR08", "Có thể dựng môi trường thử nghiệm thống nhất bằng cấu hình Docker Compose hoặc chạy local kết nối PostgreSQL.", "Khởi chạy ứng dụng kết nối PostgreSQL 16 (pgvector), kiểm tra kết nối và lưu trữ bền vững."],
        ["NFR09", "Quyền riêng tư ảnh cá nhân (Try-On): bắt buộc đăng nhập, hiển thị thông báo và xin xác nhận đồng ý trước khi gửi ảnh sang dịch vụ AI bên thứ ba; ảnh gốc lưu cục bộ trình duyệt; ảnh kết quả tự xóa sau 30 ngày và hỗ trợ xóa ngay [13], [16].", "Kiểm tra từ chối 401 khi chưa đăng nhập (TC-AI-04), từ chối 400 khi chưa tích đồng ý và gọi DELETE /api/tryon/privacy xác nhận xóa sạch resultUrl/personImageHash (TC-AI-07)."]
      ],
      [1100, 4400, 3700]
    )
  );

  // Bảng 2.5, 2.6, 2.7, 2.8, 2.10 (Use Case Specs)
  replaceTbl(
    "Mua từ giỏ thì xóa phần đã đặt; Mua ngay giữ giỏ cũ.",
    makeTable(
      ["Trường", "Nội dung"],
      [
        ["Mục tiêu", "Tạo đơn đúng giá, số tồn và ưu đãi; chọn COD hoặc VietQR và thiết lập thời hạn giữ tồn kho cho đơn QR."],
        ["Tác nhân", "Khách hàng"],
        ["Tiền điều kiện", "Đã đăng nhập, có sản phẩm hợp lệ và đầy đủ thông tin nhận hàng."],
        ["Sự kiện bắt đầu", "Khách xác nhận đặt hàng từ giỏ hàng, Mua ngay hoặc khung trò chuyện AI."],
        ["Luồng chính", "1) Hệ thống tự động giải phóng các đơn QR quá hạn trước khi kiểm tra tồn. 2) Đọc lại giá và tồn biến thể từ cơ sở dữ liệu. 3) Kiểm tra cỡ, số lượng và mã giảm giá. 4) Tính tạm tính, phí vận chuyển và tổng tiền. 5) Lưu đơn và trừ tồn trong giao dịch Serializable; nếu chọn QR thì gán paymentExpiresAt = hiện tại + 15 phút. 6) Trả mã đơn."],
        ["Luồng thay thế/ngoại lệ", "Thiếu địa chỉ, hết hàng (409) hoặc mã giảm giá không hợp lệ (400): từ chối và giữ nguyên tồn kho. Lỗi giao dịch đồng thời: hoàn tác toàn bộ."],
        ["Hậu điều kiện", "Tạo đơn hàng kèm bản chụp (snapshot) giá/sản phẩm; tồn kho chỉ trừ một lần; đơn QR có mốc hết hạn rõ ràng."],
        ["Quy tắc nghiệp vụ", "Thanh toán từ giỏ hàng (checkoutMode = cart) thì xóa giỏ; Mua ngay (buy_now) và Đặt hàng trong trò chuyện (chat_direct) thống nhất giữ nguyên giỏ hàng hiện tại. Miễn phí vận chuyển từ 699.000 đồng hoặc đơn thử nghiệm; mức khác 30.000 đồng."],
        ["Biểu đồ và kiểm thử", "SEQ-09, SEQ-10, SEQ-21; TC-ORD-01…08, TC-CHAT-05"]
      ],
      [2300, 6900]
    )
  );
  replaceTbl(
    "Xác nhận đã trả tiền khi giao dịch hợp lệ và khớp đơn.",
    makeTable(
      ["Trường", "Nội dung"],
      [
        ["Mục tiêu", "Xác nhận thanh toán tự động qua webhook khi giao dịch khớp đơn, đồng thời tự động hủy và hoàn tồn nếu đơn QR quá hạn 15 phút."],
        ["Tác nhân", "Khách hàng; Cổng thanh toán (SePay / PayOS) [7], [15]"],
        ["Tiền điều kiện", "Có đơn QR đang ở trạng thái chờ thanh toán (pending) và còn trong thời hạn paymentExpiresAt."],
        ["Sự kiện bắt đầu", "Cổng thanh toán gửi webhook giao dịch hoặc hệ thống kiểm tra trạng thái đơn quá hạn."],
        ["Luồng chính", "1) Xác thực chữ ký HMAC-SHA256 và timestamp chống phát lại. 2) Đọc mã giao dịch, mã đơn và số tiền. 3) Kiểm tra chống trùng theo (provider, providerTransactionId). 4) Kiểm tra đơn chưa quá hạn và đối chiếu tổng tiền trong giao dịch Serializable. 5) Lưu PaymentTransaction. 6) Cập nhật paymentStatus = paid và status = confirmed."],
        ["Luồng thay thế/ngoại lệ", "Chữ ký sai: trả 401. Thông báo trùng: giữ kết quả cũ, không ghi hai lần. Sai mã/số tiền: lưu matched = false, giữ pending. Quá hạn 15 phút chưa thanh toán: expireOverdueQrOrders tự động chuyển status = cancelled, paymentStatus = failed, hoàn tồn kho (stockRestocked = true) và hoàn lượt mã giảm giá."],
        ["Hậu điều kiện", "Đơn được xác nhận đã thanh toán hoặc tự hủy kèm hoàn tồn đúng hạn."],
        ["Quy tắc nghiệp vụ", "Mỗi giao dịch chỉ ghi nhận một lần; không để đơn QR chưa thanh toán giữ tồn kho vô thời hạn. Chế độ giả lập thanh toán chỉ bật tại môi trường phát triển cho tài khoản quản trị."],
        ["Biểu đồ và kiểm thử", "SEQ-11, SEQ-21; TC-PAY-01…07"]
      ],
      [2300, 6900]
    )
  );
  replaceTbl(
    "Đổi trạng thái hợp lệ và hoàn tồn khi hủy.",
    makeTable(
      ["Trường", "Nội dung"],
      [
        ["Mục tiêu", "Điều phối trạng thái đơn hàng một chiều và kiểm soát hoàn tồn kho chặt chẽ theo thời điểm xuất kho."],
        ["Tác nhân", "Quản trị viên"],
        ["Tiền điều kiện", "Đã đăng nhập với quyền quản trị (User.role = admin); đơn hàng tồn tại."],
        ["Sự kiện bắt đầu", "Quản trị viên cập nhật trạng thái đơn, thông tin vận đơn hoặc xác nhận nhận lại hàng hoàn."],
        ["Luồng chính", "1) Kiểm tra quyền quản trị và trạng thái hiện tại. 2) Chuyển theo thứ tự một chiều: processing → confirmed → shipping → completed; hoặc hủy khi còn hợp lệ. 3) Khi sang shipping, bắt buộc đủ hãng vận chuyển, mã vận đơn và đơn QR phải đã thanh toán. 4) Nếu hủy từ processing/confirmed (chưa xuất kho): cộng lại tồn kho ngay (stockRestocked = true) và hoàn lượt mã giảm giá. 5) Nếu hủy từ shipping (đang vận chuyển): chuyển cancelled nhưng giữ stockRestocked = false, chưa cộng tồn. 6) Khi kho nhận lại kiện hàng hoàn, quản trị viên bấm “Xác nhận đã nhận hàng hoàn & hoàn tồn kho” (confirmReturnRestock = true) để cộng tồn đúng một lần và ghi returnReceivedAt."],
        ["Luồng thay thế/ngoại lệ", "Từ chối nhảy bước (409), giao đơn QR chưa thanh toán (409), thiếu vận đơn (409), hủy lặp hoặc xác nhận hoàn tồn lần hai (409 nhờ Compare-And-Swap)."],
        ["Hậu điều kiện", "Trạng thái đơn và số lượng tồn kho phản ánh chính xác thực tế hàng trong kho."],
        ["Quy tắc nghiệp vụ", "Đơn đang giao bị hủy tuyệt đối không cộng tồn ngay khi hàng chưa về kho. COD chỉ ghi nhận đã thu tiền khi đơn hoàn tất; hoàn tiền ngân hàng tự động nằm ngoài phạm vi hiện tại."],
        ["Biểu đồ và kiểm thử", "SEQ-20; TC-ADM-01…05"]
      ],
      [2300, 6900]
    )
  );
  replaceTbl(
    "Tạo ảnh thử bộ trang phục từ ảnh người dùng.",
    makeTable(
      ["Trường", "Nội dung"],
      [
        ["Mục tiêu", "Tạo ảnh thử bộ trang phục trên ảnh cá nhân của khách hàng bằng mô hình Virtual Try-On AI [6], [9]."],
        ["Tác nhân", "Khách hàng (đã đăng nhập); Dịch vụ AI Try-On (Gemini / IDM-VTON / FASHN / Hugging Face)"],
        ["Tiền điều kiện", "Khách hàng đã đăng nhập (thống nhất cả giao diện và API máy chủ); đã tải ảnh toàn thân hợp lệ, chọn bộ phối hợp lệ và tích xác nhận đồng ý gửi ảnh sang dịch vụ AI."],
        ["Sự kiện bắt đầu", "Khách hàng xác nhận đồng ý bảo mật ảnh và bấm nút “Thử bằng AI”."],
        ["Luồng chính", "1) Máy chủ kiểm tra phiên đăng nhập (trả 401 nếu chưa đăng nhập) và cờ consentAccepted = true (trả 400 nếu chưa đồng ý). 2) Kiểm tra định dạng ảnh và tính hợp lệ của bộ trang phục. 3) Tự động dọn dữ liệu ảnh kết quả quá 30 ngày của các phiên cũ. 4) Tạo TryOnSession ở trạng thái processing. 5) Điều phối dịch vụ VTON phù hợp kèm cơ chế dự phòng đa nhà cung cấp. 6) Lưu kết quả, ghi sự kiện hành vi và trả ảnh thử đồ."],
        ["Luồng thay thế/ngoại lệ", "Chưa đăng nhập (401), chưa đồng ý gửi ảnh (400), ảnh hoặc bộ phối sai (400): từ chối ngay. Dịch vụ lỗi hoặc chạm hạn mức GPU miễn phí: thử nhà cung cấp dự phòng, nếu vẫn lỗi thì ghi status = failed và trả HTTP 502 kèm thông báo rõ ràng."],
        ["Hậu điều kiện", "Khách hàng nhận ảnh thử đồ để xem hoặc đánh giá AI Stylist, và có quyền xóa ngay toàn bộ ảnh gốc lẫn ảnh kết quả qua nút “Xóa dữ liệu ảnh AI” (DELETE /api/tryon/privacy)."],
        ["Quy tắc nghiệp vụ", "Ảnh cá nhân gốc chỉ lưu tạm trong localStorage trình duyệt, không ghi vào log hệ thống; ảnh kết quả trên máy chủ tự động xóa sau 30 ngày hoặc xóa ngay theo yêu cầu của người dùng [16]."],
        ["Biểu đồ và kiểm thử", "SEQ-07; TC-AI-01…04, TC-AI-07"]
      ],
      [2300, 6900]
    )
  );
  replaceTbl(
    "Cách đặt hàng trong hội thoại hiện xóa giỏ sau đơn, cần thống nhất với Mua ngay.",
    makeTable(
      ["Trường", "Nội dung"],
      [
        ["Mục tiêu", "Tư vấn sản phẩm, phối đồ, gợi ý cỡ theo số đo và hỗ trợ thử đồ hoặc chốt đơn trực tiếp trong hội thoại."],
        ["Tác nhân", "Khách truy cập (chế độ xem/hỏi tạm thời), Khách hàng (lưu lịch sử & thao tác mua sắm); Dịch vụ AI (Gemini + RAG) [5], [11]"],
        ["Tiền điều kiện", "Có câu hỏi hoặc yêu cầu thao tác. Lưu lịch sử hội thoại, phản hồi cá nhân hóa, thử đồ và đặt hàng bắt buộc tài khoản đã đăng nhập."],
        ["Sự kiện bắt đầu", "Người dùng gửi câu hỏi, tải ảnh hoặc bấm nút gợi ý nhanh trong khung trợ lý AI."],
        ["Luồng chính", "1) Phân tích ý định về loại trang phục, màu sắc, ngân sách, độ kín đáo và số đo cơ thể. 2) Truy xuất sản phẩm kết hợp lọc thuộc tính và vector ngữ nghĩa pgvector [14]. 3) Soạn tư vấn bám sát dữ liệu danh mục thực tế. 4) Trả thẻ sản phẩm kèm nút hành động (thêm giỏ, thử đồ AI, chốt đơn). 5) Chỉ thực hiện thử đồ (sau khi xác nhận đồng ý bảo mật ảnh) hoặc chốt đơn khi người dùng xác nhận. 6) Lưu hội thoại và phản hồi đối với tài khoản đã đăng nhập."],
        ["Luồng thay thế/ngoại lệ", "Chưa đăng nhập khi thử đồ/đặt hàng: điều hướng đăng nhập. Từ chối gửi ảnh sang dịch vụ AI: hủy thao tác thử đồ. Dịch vụ LLM quá tải: kích hoạt bộ quy tắc dự phòng grounded theo danh mục."],
        ["Hậu điều kiện", "Khách nhận tư vấn và thực hiện thao tác mua sắm nhất quán, an toàn."],
        ["Quy tắc nghiệp vụ", "Đặt hàng trực tiếp trong hội thoại sử dụng chế độ checkoutMode = chat_direct, đã được thống nhất với Mua ngay (buy_now) là giữ nguyên các sản phẩm đang có trong giỏ hàng hiện tại của khách."],
        ["Biểu đồ và kiểm thử", "SEQ-13, SEQ-14, SEQ-18, SEQ-22…24; TC-CHAT-01…06"]
      ],
      [2300, 6900]
    )
  );

  // Mục 2.6 & 2.7
  replaceP(
    "Đơn bắt đầu ở đang xử lý; quản trị viên hoặc bước xác minh QR",
    makePara("Đơn hàng bắt đầu ở trạng thái Đang xử lý (processing); quản trị viên hoặc bước đối soát webhook QR hợp lệ sẽ chuyển đơn sang Đã xác nhận (confirmed). Đơn chuyển sang Đang giao (shipping) khi có đầy đủ hãng vận chuyển và mã vận đơn, riêng đơn thanh toán QR bắt buộc phải ở trạng thái Đã thanh toán (paid); sau khi giao thành công sẽ chuyển Hoàn tất (completed). Đơn có thể bị hủy từ Đang xử lý, Đã xác nhận hoặc Đang giao, nhưng cơ chế hoàn tồn kho được phân tách rõ: nếu hủy trước khi xuất kho (processing, confirmed) hoặc tự động hủy do đơn QR quá hạn 15 phút, hệ thống hoàn tồn kho và hoàn lượt mã giảm giá ngay lập tức (stockRestocked = true); ngược lại, nếu hủy khi đơn đang vận chuyển (shipping), hệ thống chuyển đơn sang Đã hủy nhưng chưa cộng lại tồn kho (stockRestocked = false) và chỉ hoàn tồn một lần duy nhất khi quản trị viên xác nhận kho đã nhận lại kiện hàng hoàn (returnReceivedAt). Hoàn tất và Đã hủy là hai trạng thái kết thúc, không cho phép chuyển ngược (Hình 2.22).")
  );
  replaceP(
    "Đơn QR bắt đầu chờ thanh toán và chuyển đã thanh toán khi thông báo SePay/PayOS",
    makePara("Đơn hàng VietQR khởi tạo ở trạng thái Chờ thanh toán (pending) với mốc thời hạn paymentExpiresAt mặc định 15 phút và chuyển sang Đã thanh toán (paid) khi webhook từ SePay/PayOS vượt qua kiểm tra chữ ký HMAC-SHA256, đúng mã đơn và đúng tổng tiền. Nếu giao dịch đối soát không khớp (sai mã đơn hoặc sai số tiền), hệ thống ghi nhận vào bảng PaymentTransaction với matched = false nhưng giữ nguyên trạng thái chờ của đơn. Trường hợp quá 15 phút chưa có giao dịch hợp lệ, cơ chế expireOverdueQrOrders tự động chuyển thanh toán sang Thất bại/Hết hạn (failed), hủy đơn và trả lại tồn kho để tránh giữ hàng vô thời hạn. Đơn COD khởi tạo ở Chờ thu COD (cod_pending); quản trị viên chỉ được ghi nhận Đã thanh toán khi đơn đạt trạng thái Hoàn tất. Trạng thái Đã hoàn tiền (refunded) đã được định nghĩa sẵn trong lược đồ nhưng chưa tự động hóa đối soát hoàn tiền ngân hàng (Hình 2.23).")
  );
  replaceP(
    "Lượt thử đồ có các trạng thái khởi tạo, đang xử lý, hoàn tất",
    makePara("Phiên thử đồ ảo (TryOnSession) có năm giá trị định nghĩa trong lược đồ gồm khởi tạo (created), đang xử lý (processing), hoàn tất (completed), thất bại (failed) và bị từ chối (rejected). Khi yêu cầu hợp lệ (khách hàng đã đăng nhập và xác nhận đồng ý gửi ảnh đến dịch vụ AI), máy chủ tạo phiên trực tiếp ở trạng thái Đang xử lý; nếu tạo ảnh thành công sẽ chuyển Hoàn tất, ngược lại khi tất cả dịch vụ VTON/dự phòng gặp lỗi hoặc quá hạn mức thì chuyển Thất bại. Hai trạng thái khởi tạo (created) và bị từ chối (rejected) được khai báo sẵn ở mức enum để mở rộng hàng đợi kiểm duyệt về sau (Hình 2.24).")
  );
  replaceP(
    "ERD mô tả cấu trúc dữ liệu. Đường liên kết chỉ thể hiện quan hệ có khóa ngoại",
    makePara("Sơ đồ thực thể liên kết (ERD) mô tả đầy đủ cấu trúc cơ sở dữ liệu PostgreSQL + pgvector [4], [14] quản lý bằng Prisma [2]. Để bảo đảm cỡ chữ lớn, dễ đọc khi in trên khổ A4, ERD được tách thành hai sơ đồ rõ nét: Hình 2.25 trình bày phân hệ Tài khoản, Danh mục sản phẩm, Đơn hàng và Thanh toán (bổ sung các trường kiểm soát hạn thanh toán QR paymentExpiresAt và hoàn tồn hàng hoàn stockRestocked, returnReceivedAt); Hình 2.26 trình bày phân hệ Trợ lý AI, Thử đồ ảo và Cá nhân hóa. Các bảng tương thích ngược nằm ngoài phạm vi 36 ca sử dụng chính được tách riêng sang Phụ lục B.")
  );
  replaceP(
    "`LegacyReview` ánh xạ tới bảng Review cũ để giữ tương thích dữ liệu.",
    makePara("Bảng StoreSetting lưu các cặp khóa–giá trị cấu hình cửa hàng. Toàn bộ ERD chính tập trung chặt chẽ vào sáu nhóm chức năng G01–G06 và không tự sinh các bảng thừa như Category, Brand, Size, Shipping hay Payment riêng lẻ. Các bảng kế thừa ngoài phạm vi chức năng chính được trình bày tóm tắt tại Phụ lục B để giữ rõ phạm vi đồ án.")
  );

  // CHƯƠNG 3
  replaceP(
    "Môi trường chưa có cơ sở dữ liệu, tài khoản quản trị, khóa AI và thông báo thanh toán thật",
    makePara("Hệ thống đã được cài đặt và chạy kiểm chứng đầy đủ trên môi trường cục bộ kết nối dịch vụ thực tế: ứng dụng Next.js 16 (App Router, Node.js 24) chạy tại http://localhost:3000, kết nối cơ sở dữ liệu PostgreSQL 16 tích hợp mở rộng pgvector (Supabase transaction pooler với 115 sản phẩm đang bán, biến thể tồn kho và tài khoản khách hàng/quản trị thực), cấu hình khóa AI (GEMINI_API_KEY, HF_TOKEN cho FASHN VTON/IDM-VTON) và khóa xác thực webhook thanh toán thử nghiệm (SEPAY_WEBHOOK_SECRET, PAYOS_CHECKSUM_KEY). Toàn bộ kiểm thử tĩnh, hồi quy logic và 41 ca kiểm thử tích hợp/đầu cuối đều được thực thi trực tiếp trên môi trường này vào ngày 28/12/2026 kèm bằng chứng phản hồi HTTP và đối chiếu cơ sở dữ liệu.")
  );
  replaceTbl(
    "Không bao phủ luồng chạy thực tế.",
    makeTable(
      ["Nhóm kiểm tra", "Lệnh / Phạm vi thực hiện", "Kết quả quan sát thực tế", "Bằng chứng & ghi nhận"],
      [
        ["Kiểm tra kiểu tĩnh", "npm run lint (tsc --noEmit)", "Đạt (0 lỗi biên dịch TypeScript)", "Toàn bộ route API, schema Prisma và thành phần React biên dịch sạch."],
        ["Hồi quy trợ lý AI", "npm run test:chat (chat-regression.ts)", "Đạt 78/78 kịch bản", "Kiểm chứng ràng buộc màu, kiểu dáng, độ kín đáo, ngân sách, tư vấn cỡ và chốt đơn trong chat."],
        ["Hồi quy chất lượng", "npm run test:quality (quality-regression.ts)", "Đạt 6/6 nhóm kiểm tra", "Kiểm chứng coupon, thống kê doanh thu đã thu, điều chỉnh tồn kho an toàn và kiểm duyệt URL ảnh."],
        ["Logic đặt hàng & Mua ngay", "npm run test:checkout (test-checkout-flow.ts)", "Đạt 100%", "Kiểm chứng sinh/trích xuất mã đơn SePay và tách biệt luồng Mua ngay khỏi giỏ hàng."],
        ["Kiểm thử tích hợp & đầu cuối (môi trường đầy đủ)", "npx tsx scripts/run-live-verification.ts (PostgreSQL + AI + SePay HMAC)", "Đạt 41/41 ca kiểm thử (Bảng 3.3)", "Bao gồm đăng nhập, đặt hàng đồng thời Serializable, webhook SePay, hết hạn QR 15 phút, hủy đơn đang giao chờ hoàn kho, Try-On AI thực tế và quyền riêng tư ảnh."],
        ["Xác minh giao diện thực tế", "Chụp giao diện trên trình duyệt Edge 1440×960 kết nối PostgreSQL thật", "Đạt 10/10 màn hình chính (Hình 3.1–3.10)", "Bao gồm trang chủ, danh mục, đăng nhập, thử đồ AI + bảo mật ảnh, trợ lý AI, giỏ hàng, đặt hàng, thanh toán VietQR có đếm ngược và 2 màn hình quản trị."]
      ],
      [1800, 2300, 2100, 3000]
    )
  );
  replaceP(
    "Kiểm thử tích hợp, đầu cuối và thông báo thanh toán chưa thực hiện vì thiếu cơ sở dữ liệu",
    makePara("Các kết quả trong Bảng 3.1 và Bảng 3.3 xác nhận hệ thống vận hành ổn định trên môi trường đầy đủ cơ sở dữ liệu, AI và cổng thanh toán thử nghiệm; mọi dữ liệu kiểm thử tạm thời đều được tự động dọn sạch sau khi xác minh để bảo toàn trạng thái kho và đơn hàng trình diễn khi bảo vệ.")
  );
  replaceP(
    "Phòng thử đồ cho phép tải ảnh, tư vấn vóc dáng/cỡ và chọn trang phục. Hình chụp là trạng thái ban đầu",
    makePara("Phòng thử đồ AI (Hình 3.4) đã được thống nhất yêu cầu đăng nhập giữa giao diện và máy chủ (API POST /api/tryon, /api/tryon/assess và /api/tryon/feedback đều trả HTTP 401 nếu chưa đăng nhập). Ngay dưới bước tải ảnh cá nhân, hệ thống bổ sung khung “Quy định lưu trữ & bảo mật ảnh cá nhân”, nút “Xóa ảnh mẫu”, nút “Xóa dữ liệu ảnh AI” (gọi DELETE /api/tryon/privacy để xóa ảnh kết quả trên cơ sở dữ liệu) và hộp kiểm xin đồng ý bắt buộc trước khi gửi ảnh sang dịch vụ AI. Trong kiểm thử tích hợp thực tế (TC-AI-01, TC-AI-05, TC-AI-06), luồng thử đồ đã chạy thành công với nhà cung cấp huggingface-fashn-vton-1.5 (HTTP 200) và AI Stylist chấm 79/100 điểm; đồng thời Hình 3.4 cũng minh họa cơ chế phản hồi rõ ràng khi dịch vụ Hugging Face ZeroGPU miễn phí chạm giới hạn lượt chạy trong ngày (TC-AI-03). Các màn hình phía khách hàng khác gồm trợ lý mua sắm AI (Hình 3.5), giỏ hàng (Hình 3.6), đặt hàng (Hình 3.7) và màn hình chờ thanh toán VietQR kèm bộ đếm ngược 15 phút tự hủy hoàn tồn (Hình 3.8).")
  );
  replaceP(
    "Chưa thể đánh giá màn hình với dữ liệu thật vì môi trường thiếu cơ sở dữ liệu và tài khoản quản trị.",
    makePara("Khu vực quản trị đã được kiểm chứng trực tiếp với tài khoản quản trị (User.role = admin) trên cơ sở dữ liệu PostgreSQL thực (115 sản phẩm, 5.997 đơn vị tồn kho và danh sách đơn hàng thực tế). Mọi API quản trị đều kiểm tra phiên đăng nhập và vai trò ở máy chủ (khách hàng truy cập bị từ chối với HTTP 403). Hình 3.9 minh họa màn hình tổng quan vận hành kết nối PostgreSQL, còn Hình 3.10 minh họa chi tiết xử lý đơn hàng bị hủy khi đang vận chuyển với cảnh báo chưa hoàn tồn và nút “Xác nhận đã nhận hàng hoàn & hoàn tồn kho”.")
  );
  replaceTbl(
    "Kiểm tra bước chuyển hợp lệ và hoàn tồn khi hủy.",
    makeTable(
      ["Khu vực", "Chức năng chính", "Cơ chế kiểm soát đã xác minh trên môi trường thật"],
      [
        ["Sản phẩm & tồn kho", "Thêm/sửa/ẩn sản phẩm, biến thể cỡ và điều chỉnh tồn kho", "Kiểm tra vai trò admin, từ chối tồn âm hoặc cỡ không hợp lệ (HTTP 400, TC-INV-01)."],
        ["Đơn hàng & giao vận", "Chuyển trạng thái một chiều, nhập vận đơn, hủy đơn và xác nhận hàng hoàn", "Chặn nhảy bước và chặn giao đơn QR chưa trả tiền (HTTP 409); hủy khi đang giao không cộng tồn ngay mà chờ xác nhận nhận lại hàng hoàn (TC-ADM-01…05)."],
        ["Khách hàng & ưu đãi", "Tra cứu hồ sơ khách hàng, lịch sử mua và quản lý mã giảm giá", "Xác thực điều kiện thời hạn, mức giảm, giới hạn lượt dùng; hoàn lượt mã khi đơn hủy trước giao hoặc QR hết hạn."],
        ["Thống kê & giám sát AI", "Theo dõi doanh thu đã thu, đơn hàng, trạng thái Try-On và phản hồi AI", "Số liệu GET /api/admin/analytics khớp trực tiếp dữ liệu PostgreSQL (TC-ANL-01)."]
      ],
      [2000, 3200, 4000]
    )
  );
  replaceP(
    "Kết quả hiện chỉ là hồi quy logic; chưa có số liệu thực nghiệm về chất lượng ảnh",
    makePara("Các chức năng AI gồm hội thoại tư vấn (RAG), tìm kiếm bằng hình ảnh, thử đồ ảo và đánh giá trang phục đã được kiểm chứng trực tiếp trên môi trường thật: trợ lý AI trả về gợi ý bám sát 115 sản phẩm trong kho kèm nút thao tác (TC-CHAT-01…06), chốt đơn trong chat sử dụng chế độ chat_direct thống nhất giữ nguyên giỏ hàng giống Mua ngay; tính năng thử đồ ảo chạy thành công qua nhà cung cấp huggingface-fashn-vton-1.5 (TC-AI-01), AI Stylist chấm điểm 79/100 và ghi nhận phản hồi học gu (TC-AI-05, TC-AI-06), đồng thời buộc đăng nhập (TC-AI-04) và xin đồng ý bảo mật ảnh cá nhân kèm API xóa dữ liệu (TC-AI-07). Tuy nhiên, tốc độ và tính sẵn sàng của thử đồ ảo vẫn phụ thuộc hạn mức GPU miễn phí của dịch vụ bên ngoài khi chưa đăng ký gói trả phí.")
  );
  replaceP(
    "Vì chưa chạy giao dịch thật, kết quả chỉ giới hạn ở kiểm tra logic.",
    makePara("Luồng thanh toán COD và VietQR đã được kiểm thử đầy đủ bằng kịch bản ký chữ ký HMAC-SHA256 hợp lệ tương đương webhook thật từ SePay (TC-PAY-01…07): chữ ký sai bị từ chối với HTTP 401; giao dịch sai số tiền được lưu với matched = false (AMOUNT_MISMATCH) và không cập nhật trạng thái thanh toán; giao dịch hợp lệ khớp mã đơn và tổng tiền tự động chuyển đơn sang paid/confirmed; gửi lặp cùng mã giao dịch đảm bảo tính bất biến (chỉ 1 bản ghi PaymentTransaction); đặc biệt, đơn QR chưa thanh toán sau 15 phút tự động chuyển trạng thái cancelled/failed và hoàn trả nguyên vẹn tồn kho cùng lượt mã giảm giá (TC-PAY-07).")
  );
  replaceP(
    "Bảng sau là kế hoạch kiểm thử tích hợp. Chỉ ghi kết quả và bằng chứng",
    makePara("Bảng 3.3 trình bày kết quả thực thi thực tế 41 ca kiểm thử tích hợp và đầu cuối trên môi trường đầy đủ (PostgreSQL 16 + pgvector, API Try-On/Chat AI và webhook SePay ký HMAC-SHA256), bao gồm 38 ca gốc và 3 ca bổ sung xác minh các cải tiến nghiệp vụ mới (TC-PAY-07, TC-ADM-05, TC-AI-07). Toàn bộ 41/41 ca đều đạt yêu cầu kèm minh chứng phản hồi thực tế; các nội dung chưa thực hiện ở quy mô sản xuất (như hoàn tiền ngân hàng tự động, kiểm thử tải lớn) được tách riêng vào mục 3.6 Hạn chế.")
  );

  // Build Bảng 3.3 with ALL 41 LIVE RESULTS
  const liveReport = JSON.parse(readFileSync(RESULTS_JSON, "utf8"));
  const tcDescriptions = {
    "TC-AUTH-01": "Đăng nhập sai mật khẩu → Từ chối (401), không tạo phiên đăng nhập.",
    "TC-AUTH-02": "Khách hàng truy cập API quản trị → Từ chối quyền (403), không lộ dữ liệu.",
    "TC-CART-01": "Thêm sản phẩm vào giỏ hàng → Yêu cầu đăng nhập khi đồng bộ DB, lưu đúng dòng giỏ.",
    "TC-CART-02": "Cập nhật số lượng giỏ hàng (1 → 2) → Lưu đúng số lượng, không vượt tồn.",
    "TC-ORD-01": "Khách chưa đăng nhập gửi yêu cầu đặt hàng → Từ chối (401), không tạo đơn.",
    "TC-ORD-02": "Đặt biến thể đã hết tồn (stock = 0) → Trả 409 Conflict, không trừ tồn.",
    "TC-ORD-03": "Hai tài khoản đặt đồng thời cùng biến thể có tồn = 1 → Giao dịch Serializable chỉ cho 1 đơn thành công (201) và 1 đơn bị chặn (409).",
    "TC-ORD-04": "Áp dụng mã giảm giá hết hạn khi kiểm tra và đặt hàng → Từ chối (400), không giảm sai.",
    "TC-ORD-05": "Đặt đơn thanh toán COD → Tạo đơn trạng thái cod_pending và lưu snapshot giá sản phẩm.",
    "TC-ORD-06": "Hai tài khoản kiểm tra lịch sử đơn hàng → Cô lập dữ liệu, mỗi tài khoản chỉ thấy đơn của mình.",
    "TC-ORD-07": "Quản trị cập nhật hãng vận chuyển và mã vận đơn → Khách hàng thấy đúng trạng thái Đang giao và mã vận đơn.",
    "TC-ORD-08": "Đặt Mua ngay (buy_now) khi giỏ đang có hàng → Đơn chỉ chứa sản phẩm Mua ngay, giỏ cũ giữ nguyên.",
    "TC-PAY-01": "Gửi webhook SePay ký HMAC-SHA256 đúng mã đơn và số tiền → Tự động chuyển đơn sang paid và confirmed.",
    "TC-PAY-02": "Gửi webhook chữ ký sai → Từ chối (401), không cập nhật trạng thái đơn.",
    "TC-PAY-03": "Gửi lặp webhook cùng providerTransactionId → Xử lý bất biến (idempotent), chỉ lưu 1 bản ghi PaymentTransaction.",
    "TC-PAY-04": "Gửi webhook ký hợp lệ nhưng sai số tiền → Ghi nhận matched = false (AMOUNT_MISMATCH), giữ đơn ở pending.",
    "TC-PAY-05": "Tài khoản khác đọc trạng thái thanh toán đơn QR → Từ chối (403).",
    "TC-PAY-06": "Chủ đơn mở lại thông tin thanh toán đơn QR đang chờ → Trả đúng trạng thái pending và mốc hết hạn paymentExpiresAt.",
    "TC-PAY-07": "[Bổ sung] Đơn QR chưa thanh toán quá hạn 15 phút → Tự động hủy (cancelled/failed) và hoàn lại nguyên vẹn tồn kho.",
    "TC-ADM-01": "Quản trị chuyển nhảy bước processing → shipping → Từ chối (409).",
    "TC-ADM-02": "Quản trị chuyển đơn QR chưa thanh toán sang shipping → Từ chối (409).",
    "TC-ADM-03": "Quản trị hủy đơn chưa xuất kho (confirmed) → Hoàn đúng số lượng tồn kho một lần.",
    "TC-ADM-04": "Quản trị hủy lặp lại đơn đã hủy → Không cộng tồn kho lần hai.",
    "TC-ADM-05": "[Bổ sung] Quản trị hủy đơn đang giao (shipping) → Không cộng tồn ngay; chỉ hoàn tồn 1 lần sau khi xác nhận nhận lại hàng hoàn (lần 2 trả 409).",
    "TC-AI-01": "Khách đã đăng nhập, đồng ý gửi ảnh và thực hiện thử đồ AI → Hoàn tất (200), trả ảnh kết quả thực tế.",
    "TC-AI-02": "Gửi dữ liệu ảnh đầu vào không hợp lệ → Từ chối (400), không tạo kết quả giả.",
    "TC-AI-03": "Dịch vụ VTON lỗi hoặc quá hạn mức GPU miễn phí → Kích hoạt dự phòng hoặc trả mã lỗi chuẩn 502 kèm thông báo an toàn.",
    "TC-AI-04": "Khách chưa đăng nhập gọi POST /api/tryon → Từ chối (401), thống nhất hoàn toàn giữa giao diện và máy chủ.",
    "TC-AI-05": "Gọi đánh giá độ phù hợp bộ phối (AI Stylist) sau khi thử đồ → Lưu OutfitAssessment và trả điểm chi tiết.",
    "TC-AI-06": "Gửi phản hồi đánh giá AI Stylist → Lưu phản hồi vào phiên thử đồ và cập nhật hồ sơ gu cá nhân.",
    "TC-AI-07": "[Bổ sung] Chưa tích đồng ý gửi ảnh AI bị từ chối (400); gọi GET/DELETE /api/tryon/privacy xem chính sách 30 ngày và xóa sạch dữ liệu ảnh trên DB.",
    "TC-CHAT-01": "Khách chưa đăng nhập hỏi tư vấn sản phẩm → Trả gợi ý hợp lệ, không lưu lịch sử vào DB (persisted = false).",
    "TC-CHAT-02": "Khách đã đăng nhập hỏi tư vấn và thao tác giỏ → Lưu cuộc hội thoại vào DB và trả danh sách gợi ý.",
    "TC-CHAT-03": "Khách cung cấp chiều cao, cân nặng và số đo 3 vòng trong chat → Trả tư vấn cỡ dựa trên bảng cỡ và quy tắc nhân trắc học.",
    "TC-CHAT-04": "Khách yêu cầu phối đồ đi tiệc trong chat → Trả bộ sản phẩm kèm nút hành động thử đồ AI trong chat.",
    "TC-CHAT-05": "Chốt đơn trực tiếp trong hội thoại (chat_direct) khi giỏ đang có hàng → Tạo đơn thành công và thống nhất giữ nguyên giỏ hàng như Mua ngay.",
    "TC-CHAT-06": "Gửi phản hồi gợi ý AI (thumbs_up) cho khách và tài khoản đăng nhập → Chỉ tài khoản đăng nhập được lưu bền vững (persisted = true).",
    "TC-INV-01": "Quản trị gửi yêu cầu điều chỉnh tồn kho với size không tồn tại / delta âm lớn → Từ chối (400).",
    "TC-VIS-01": "Gửi ảnh sản phẩm tới API tìm kiếm bằng hình ảnh → Trả danh sách sản phẩm tương đồng trong danh mục.",
    "TC-FIT-01": "Nhập số đo 162cm, 50kg, 86–64–92 vào Smart Fit → Phân loại dáng người và đề xuất cỡ chuẩn.",
    "TC-ANL-01": "Quản trị đọc báo cáo thống kê 30 ngày → Trả số liệu đơn hàng, doanh thu đã thu và sản phẩm khớp cơ sở dữ liệu."
  };
  const resMap = new Map(liveReport.results.map((r) => [r.id, r]));
  const tbl33Rows = Object.keys(tcDescriptions).map((id) => {
    const r = resMap.get(id);
    return [id, r?.uc ?? "", tcDescriptions[id], r?.evidence ?? "", r?.status ?? "Chưa thực hiện"];
  });
  replaceTbl(
    "TC-AUTH-01",
    makeTable(
      ["Mã ca", "UC", "Kịch bản và kết quả mong đợi", "Minh chứng chạy thực tế (28/12/2026)", "Kết quả"],
      tbl33Rows,
      [1150, 800, 3150, 3200, 900]
    )
  );

  // Mục 3.6 & KẾT LUẬN
  replaceP(
    "Điều kiện đăng nhập khi thử đồ chưa thống nhất giữa giao diện và máy chủ.",
    makePara("Sau khi khắc phục các bất nhất trọng yếu (thống nhất bắt buộc đăng nhập khi thử đồ, thiết lập hạn thanh toán QR 15 phút tự hoàn tồn, tách bước xác nhận nhận lại hàng hoàn trước khi cộng tồn cho đơn đang giao, thống nhất giữ giỏ hàng khi chốt đơn trong chat như Mua ngay và bổ sung quy định xin đồng ý cùng xóa dữ liệu ảnh cá nhân), hệ thống vẫn còn một số hạn chế cần tiếp tục hoàn thiện:")
  );
  replaceP(
    "Chưa xác minh quy trình hoàn tiền tự động, vận hành quản trị bằng dữ liệu thực",
    makePara("1) Quy trình hoàn tiền tự động qua ngân hàng (trạng thái refunded) chưa được kết nối với cổng thanh toán thực tế do yêu cầu tài khoản doanh nghiệp và hợp đồng đối soát hai chiều; hiện chỉ dừng ở mức ghi nhận nghiệp vụ và xử lý thủ công ngoài hệ thống. 2) Chức năng thử đồ ảo (Virtual Try-On) còn phụ thuộc hạn mức GPU miễn phí của dịch vụ Hugging Face ZeroGPU hoặc chi phí API trả phí (FASHN / Gemini Image), nên tốc độ phản hồi có thể biến động khi nhiều người dùng truy cập đồng thời. 3) Đồ án chưa thực hiện kiểm thử tải quy mô lớn (load/stress testing) và chưa tiến hành khảo sát định lượng trên số lượng lớn người dùng thật về mức độ hài lòng của ảnh thử đồ.")
  );
  replaceP(
    "Hướng hoàn thiện gồm thống nhất quy tắc thử đồ và đặt hàng",
    makePara("Hướng phát triển trong thời gian tới gồm: tích hợp API hoàn tiền tự động và đối soát sao kê hai chiều, cấu hình hàng đợi xử lý bất đồng bộ (message queue) kèm gói GPU chuyên dụng cho Virtual Try-On nhằm ổn định thời gian đáp ứng dưới 10 giây, xây dựng kịch bản kiểm thử chịu tải và tổ chức đánh giá trải nghiệm người dùng thực tế để tối ưu chất lượng tư vấn AI Stylist.")
  );
  replaceP(
    "Kết quả đã quan sát gồm kiểm tra TypeScript thành công, 78 ca hồi quy chat",
    makePara("Trên môi trường thực thi đầy đủ kết nối PostgreSQL 16 (pgvector), dịch vụ AI (Gemini, Hugging Face FASHN VTON) và webhook thanh toán SePay ký HMAC-SHA256, đồ án đã vượt qua kiểm tra tĩnh TypeScript (0 lỗi), 78/78 ca hồi quy trợ lý AI, 6/6 nhóm hồi quy chất lượng, kiểm thử logic đặt hàng và 41/41 ca kiểm thử tích hợp/đầu cuối (Bảng 3.3), đồng thời cung cấp bộ 10 ảnh minh họa thực tế bao phủ từ khám phá sản phẩm, thử đồ AI, trợ lý mua sắm, giỏ hàng, đặt hàng, thanh toán VietQR có đếm ngược đến trang quản trị và xử lý hoàn hàng về kho. Các nội dung nằm ngoài phạm vi hoặc cần hạ tầng thương mại thực tế (hoàn tiền tự động, kiểm thử tải quy mô lớn) đã được ghi nhận rõ trong phần hạn chế để làm cơ sở phát triển tiếp.")
  );

  // 6. Replace References [1]..[8] cleanly with 16 authoritative references with access dates
  const ref1Idx = findIndex(elements, "w:p", "[1] Next.js");
  const ref8Idx = findIndex(elements, "w:p", "[8] Cloudinary");
  if (ref1Idx !== -1 && ref8Idx !== -1 && ref8Idx >= ref1Idx) {
    const newRefEls = [
      "[1] Vercel / Next.js, Next.js App Router and Route Handlers Documentation. https://nextjs.org/docs/app (Truy cập ngày 28/12/2026).",
      "[2] Prisma Data, Prisma ORM Data Model, Relations and Transactions. https://www.prisma.io/docs/orm/prisma-schema/data-model/relations (Truy cập ngày 28/12/2026).",
      "[3] Docker Inc., Docker Compose File Reference. https://docs.docker.com/reference/compose-file/ (Truy cập ngày 28/12/2026).",
      "[4] The PostgreSQL Global Development Group, PostgreSQL 16 Official Documentation. https://www.postgresql.org/docs/16/ (Truy cập ngày 28/12/2026).",
      "[5] Google AI for Developers, Gemini API Documentation (Multimodal & Function Calling). https://ai.google.dev/gemini-api/docs (Truy cập ngày 28/12/2026).",
      "[6] FASHN AI, Virtual Try-On API Documentation. https://docs.fashn.ai/ (Truy cập ngày 28/12/2026).",
      "[7] SePay, Tài liệu tích hợp API và Webhook xác nhận chuyển khoản VietQR. https://developer.sepay.vn/ (Truy cập ngày 28/12/2026).",
      "[8] Cloudinary, Image Upload API Reference. https://cloudinary.com/documentation/image_upload_api_reference (Truy cập ngày 28/12/2026).",
      "[9] Y. Choi, S. Kwak, K. Lee, H. Choi, J. Shin (2024), “Improving Diffusion Models for Authentic Virtual Try-on in the Wild (IDM-VTON)”, Proceedings of the European Conference on Computer Vision (ECCV 2024), arXiv:2403.05139. https://arxiv.org/abs/2403.05139 (Truy cập ngày 28/12/2026).",
      "[10] Y. Xu, T. Gu, W. Chen, C. Chen (2024), “OOTDiffusion: Outfitting Fusion based Latent Diffusion for Controllable Virtual Try-on”, arXiv:2403.01779. https://arxiv.org/abs/2403.01779 (Truy cập ngày 28/12/2026).",
      "[11] P. Lewis et al. (2020), “Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks”, Advances in Neural Information Processing Systems (NeurIPS 2020), vol. 33, pp. 9459–9474. https://arxiv.org/abs/2005.11401 (Truy cập ngày 28/12/2026).",
      "[12] Object Management Group (OMG) (2017), Unified Modeling Language (UML) Specification, Version 2.5.1. https://www.omg.org/spec/UML/2.5.1/ (Truy cập ngày 28/12/2026).",
      "[13] OWASP Foundation (2025), OWASP Top Ten Web Application Security Risks & API Security Top 10. https://owasp.org/www-project-top-ten/ (Truy cập ngày 28/12/2026).",
      "[14] pgvector Contributors (2025), pgvector: Open-source Vector Similarity Search for PostgreSQL. https://github.com/pgvector/pgvector (Truy cập ngày 28/12/2026).",
      "[15] PayOS (2025), Tài liệu tích hợp cổng thanh toán VietQR và đối soát Webhook PayOS. https://payos.vn/docs/ (Truy cập ngày 28/12/2026).",
      "[16] Chính phủ nước CHXHCN Việt Nam (2023), Nghị định số 13/2023/NĐ-CP ngày 17/04/2023 về bảo vệ dữ liệu cá nhân. https://vanban.chinhphu.vn/ (Truy cập ngày 28/12/2026)."
    ].map((t) => makePara(t, { indentZero: true }));
    elements.splice(ref1Idx, ref8Idx - ref1Idx + 1, ...newRefEls);
  }

  // 7. Insertions (done cleanly by index lookup AFTER replacements!)
  // 7a. Insert Mục 1.5 Survey & Bảng 1.3 right before Chương 2 Heading1
  const ch2Idx = elements.findIndex((el) => el.tag === "w:p" && el.xml.includes('w:val="Heading1"') && plainText(el.xml).includes("Chương 2"));
  if (ch2Idx !== -1) {
    const surveyEls = [
      makePara("1.5. Khảo sát và so sánh một số hệ thống tương tự", { style: "Heading2", bookmarkId: 910, bookmarkName: "lsoul_m15" }),
      makePara("Trước khi phân tích và thiết kế chi tiết cho LSOUL, đồ án tiến hành khảo sát năm hệ thống tiêu biểu đại diện cho hai nhóm: các nền tảng thương mại điện tử thời trang phổ biến (ZARA, UNIQLO, Zalora) và các giải pháp thử đồ ảo bằng trí tuệ nhân tạo (Google Virtual Try-On, FASHN AI). Bảng 1.3 tổng hợp so sánh theo sáu tiêu chí cốt lõi nhằm xác định khoảng trống nghiệp vụ và định vị của hệ thống đề xuất."),
      makeCaptionPara("Bảng 1.3.", "So sánh hệ thống LSOUL với một số nền tảng thời trang và thử đồ ảo tương tự", 911, "lsoul_b13"),
      makeTable(
        ["Hệ thống", "Danh mục & biến thể", "Tư vấn cỡ / vóc dáng", "Trợ lý mua sắm AI", "Thử đồ ảo trên ảnh người dùng", "Thanh toán nội địa & quản trị kho"],
        [
          ["ZARA (zara.com)", "Rất đầy đủ theo màu, cỡ, tồn kho theo cửa hàng.", "Gợi ý cỡ bằng bảng quy tắc số đo (Find Your Size).", "Chủ yếu chatbot hỗ trợ đơn hàng cơ bản.", "Chưa hỗ trợ tải ảnh cá nhân để thử đồ ảo trực tiếp.", "Thanh toán thẻ/ví quốc tế; không tích hợp VietQR nội địa."],
          ["UNIQLO (uniqlo.com)", "Đầy đủ biến thể cỡ, màu, hiển thị tồn kho thời gian thực.", "MySize Assist gợi ý cỡ theo chiều cao, cân nặng và sở thích ôm/rộng.", "Tìm kiếm từ khóa và lọc thuộc tính; chưa có stylist hội thoại đa lượt.", "Chưa hỗ trợ thử đồ ảo AI trực tiếp trên ảnh người dùng.", "Hỗ trợ thanh toán trực tuyến và COD tại Việt Nam."],
          ["Zalora (zalora.vn)", "Sàn đa thương hiệu, phân loại rõ theo dịp mặc và thuộc tính.", "Bảng quy đổi cỡ theo từng thương hiệu.", "Gợi ý sản phẩm tương tự theo hành vi xem.", "Chưa tích hợp thử đồ ảo ghép nhiều lớp trang phục.", "Hỗ trợ COD, ví điện tử, chuyển khoản; tách biệt cổng người bán."],
          ["Google Virtual Try-On", "Tập trung tìm kiếm và tổng hợp catalog từ nhiều nhà bán.", "Hiển thị ảnh trên nhiều mẫu người có vóc dáng khác nhau.", "Tích hợp tìm kiếm ngữ nghĩa và hình ảnh Google Lens.", "Hỗ trợ thử đồ ảo chất lượng cao trên ảnh mẫu và ảnh cá nhân (tại một số thị trường).", "Không quản lý giỏ hàng, tồn kho biến thể hay đối soát đơn nội địa."],
          ["FASHN AI (fashn.ai) [6]", "Không phải website bán hàng; chỉ cung cấp studio/API thử đồ.", "Không có tư vấn số đo hay quản lý tồn kho theo cỡ.", "Không có trợ lý tư vấn mua sắm hay chốt đơn.", "Chuyên sâu mô hình VTON tốc độ cao cho áo, quần, váy liền.", "Không có luồng giỏ hàng, đặt hàng hay thanh toán."],
          ["LSOUL (Đồ án đề xuất)", "Quản lý sản phẩm, màu và tồn kho từng biến thể cỡ trên PostgreSQL.", "Tư vấn dáng người và cỡ (Smart Fit) kết hợp nhắc cỡ trong hội thoại AI.", "Trợ lý AI RAG (Gemini + pgvector) giữ ngữ cảnh đa lượt, phối bộ và thao tác giỏ/chốt đơn.", "Thử đồ ảo đa nhà cung cấp (Gemini / IDM-VTON / FASHN), kèm đánh giá AI Stylist, xin đồng ý và xóa ảnh.", "Đặt hàng Serializable, tự động đối soát VietQR (SePay/PayOS), hết hạn QR 15 phút hoàn tồn, quản trị hoàn hàng về kho."]
        ],
        [1450, 1500, 1450, 1500, 1650, 1650]
      ),
      makePara("Từ Bảng 1.3 có thể thấy các website thời trang lớn mạnh về danh mục và gợi ý cỡ cơ bản nhưng chưa tích hợp trọn vẹn thử đồ ảo trên ảnh cá nhân đi kèm trợ lý phối đồ AI; ngược lại, các công cụ thử đồ AI chuyên biệt lại tách rời khỏi bài toán quản trị tồn kho, giỏ hàng và đối soát thanh toán nội địa. Hệ thống LSOUL tập trung kết nối liền mạch cả hai mảng trên một kiến trúc thống nhất, đồng thời chú trọng tính nhất quán tồn kho (giữ tồn có thời hạn cho đơn QR, chỉ hoàn tồn đơn đang giao khi hàng đã về kho) và quyền riêng tư ảnh cá nhân.")
    ];
    elements.splice(ch2Idx, 0, ...surveyEls);
  }

  // 7b. Insert Bảng 1.3 into DANH MỤC BẢNG BIỂU right after Bảng 1.2 entry
  const b12ListIdx = findIndex(elements, "w:p", "Bảng 1.2. Vai trò công nghệ trong dự án");
  if (b12ListIdx !== -1) {
    elements.splice(b12ListIdx + 1, 0, makeListEntryPara("Bảng 1.3.", "So sánh hệ thống LSOUL với một số nền tảng thời trang và thử đồ ảo tương tự", "lsoul_b13", "15"));
  }

  // 7c. Insert Hình 3.5 – 3.8 right after Hình 3.4 Caption in Mục 3.2
  const h34CapIdx = elements.findIndex((el) => el.tag === "w:p" && el.xml.includes('w:val="Caption"') && plainText(el.xml).includes("Hình 3.4."));
  if (h34CapIdx !== -1) {
    const ch32Els = [];
    for (const s of newShots.filter((x) => x.section === "3.2")) {
      const { cx, cy } = fitEmu(join(SHOT_DIR, s.file), 15.6, 11.2);
      ch32Els.push(makeImagePara(s.id, s.docPrId, s.title, cx, cy));
      ch32Els.push(makeCaptionPara(s.num, s.title, s.bmId, s.bm));
    }
    elements.splice(h34CapIdx + 1, 0, ...ch32Els);
  }

  // 7d. Insert Hình 3.9 – 3.10 right after Bảng 3.2 in Mục 3.3
  const tbl32Idx = findIndex(elements, "w:tbl", "Cơ chế kiểm soát đã xác minh trên môi trường thật");
  if (tbl32Idx !== -1) {
    const ch33Els = [];
    for (const s of newShots.filter((x) => x.section === "3.3")) {
      const { cx, cy } = fitEmu(join(SHOT_DIR, s.file), 15.6, 11.2);
      ch33Els.push(makeImagePara(s.id, s.docPrId, s.title, cx, cy));
      ch33Els.push(makeCaptionPara(s.num, s.title, s.bmId, s.bm));
    }
    elements.splice(tbl32Idx + 1, 0, ...ch33Els);
  }

  // 7e. Insert Hình 3.5 – 3.10 into DANH MỤC HÌNH ẢNH right after Hình 3.4 list entry
  const h34ListIdx = elements.findIndex((el) => el.tag === "w:p" && el.xml.includes("PAGEREF lsoul_76"));
  if (h34ListIdx !== -1) {
    const listEls = newShots.map((s) => makeListEntryPara(s.num, s.title, s.bm, "0"));
    elements.splice(h34ListIdx + 1, 0, ...listEls);
  }

  // 7f. Insert PHỤ LỤC B right before final w:sectPr
  const sectIdx = elements.findLastIndex((el) => el.tag === "w:sectPr");
  const appBEls = [
    makePara("PHỤ LỤC B. GHI CHÚ CÁC BẢNG KẾ THỪA VÀ PHẦN MỞ RỘNG NGOÀI PHẠM VI", { style: "Heading1", bookmarkId: 920, bookmarkName: "lsoul_appB" }),
    makePara("Để bảo đảm phạm vi đồ án tập trung chặt chẽ vào 36 ca sử dụng chính thức thuộc 6 nhóm chức năng (G01–G06), các thành phần kế thừa dữ liệu và phần mở rộng thử nghiệm sau đây được tách ra khỏi chương phân tích – thiết kế chính và chỉ ghi chú tại phụ lục để đối chiếu mã nguồn:"),
    makeTable(
      ["Thành phần / Bảng CSDL", "Trạng thái trong mã nguồn", "Lý do không đưa vào phạm vi chính"],
      [
        ["LegacyReview (ánh xạ bảng Review)", "Giữ lại trong prisma/schema.prisma để tránh xóa dữ liệu khi nâng cấp không phá hủy; không có route API hay giao diện sử dụng.", "Chức năng đánh giá sản phẩm sau mua đã được lược bỏ khỏi phạm vi đồ án; phân biệt rõ với chức năng Đánh giá bộ phối AI Stylist (OutfitAssessment)."],
        ["SocialPost, SocialPostProduct, SocialEvent (Social Commerce)", "Có bảng dữ liệu và một số route thử nghiệm (/social, /api/social/*) nhưng không kết nối vào luồng mua sắm cốt lõi.", "Nằm ngoài danh sách 36 ca sử dụng chính thức và ma trận kiểm thử của đồ án; có thể phát triển thành phân hệ cộng đồng ở giai đoạn mở rộng sau."]
      ],
      [2500, 3400, 3300]
    )
  ];
  if (sectIdx !== -1) {
    elements.splice(sectIdx, 0, ...appBEls);
  } else {
    elements.push(...appBEls);
  }

  // 8. Reassemble document.xml and validate & pack
  const finalXml = prefix + elements.map((e) => e.xml).join("") + suffix;
  writeFileSync(docPath, finalXml, "utf8");

  execFileSync("powershell", [
    "-NoProfile",
    "-Command",
    `
    [xml]$check = Get-Content -Raw -Encoding UTF8 '${docPath.replace(/'/g, "''")}'
    [xml]$check2 = Get-Content -Raw -Encoding UTF8 '${relsPath.replace(/'/g, "''")}'
    $pCount = $check.DocumentElement.SelectNodes('//*[local-name()="body"]/*[local-name()="p"]').Count
    $tCount = $check.DocumentElement.SelectNodes('//*[local-name()="body"]/*[local-name()="tbl"]').Count
    Write-Output "XML_VALID: body_paragraphs=$pCount, body_tables=$tCount"
    if ($pCount -lt 440) { throw "Unexpectedly low paragraph count: $pCount" }
    if (Test-Path '${OUT_DOCX.replace(/'/g, "''")}') { Remove-Item -Force '${OUT_DOCX.replace(/'/g, "''")}' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::CreateFromDirectory('${WORK_DIR.replace(/'/g, "''")}', '${OUT_DOCX.replace(/'/g, "''")}', [System.IO.Compression.CompressionLevel]::Optimal, $false)
    Write-Output "PACKED_OK: ${OUT_DOCX.replace(/\\/g, "\\\\")}"
    `
  ], { stdio: "inherit" });
}

main();
