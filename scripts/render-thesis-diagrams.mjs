import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const OUT_DIR = join(process.cwd(), "docs", "do-an-LSOUL", "diagrams-fixed");
const PORT = 9231;

mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const COMMON_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #ffffff;
    font-family: "Segoe UI", "Arial", sans-serif;
    color: #0f172a;
    -webkit-font-smoothing: antialiased;
  }
  svg { display: block; }
`;

// ============================================================
// HÌNH 2.3: Biểu đồ ca sử dụng hệ thống thời trang LSOUL
// Fixes EVERY advisor item:
// - Every single UC linked to its actor(s)
// - Cổng thanh toán (SePay / PayOS) linked to UC28 (NOT UC29)
// - UC20 --<<include>>--> UC19 (and UC20 --<<include>>--> UC18)
// - Khách hàng inherits Khách truy cập; UC20 requires Khách hàng login
// - Quản trị viên linked to UC34, UC35, UC36
// ============================================================
function htmlFig23() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${COMMON_CSS}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="2050" viewBox="0 0 1600 2050">
  <defs>
    <marker id="arrowOpen" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto-start-reverse">
      <path d="M 1 1 L 10 6 L 1 11" fill="none" stroke="#1e293b" stroke-width="1.8"/>
    </marker>
    <marker id="generalize" viewBox="0 0 14 14" refX="12" refY="7" markerWidth="12" markerHeight="12" orient="auto">
      <path d="M 1 1 L 12 7 L 1 13 Z" fill="#ffffff" stroke="#1e293b" stroke-width="1.8"/>
    </marker>
    <style>
      .title { font-size: 28px; font-weight: 700; fill: #0f172a; text-anchor: middle; }
      .sysTitle { font-size: 22px; font-weight: 700; fill: #0f172a; text-anchor: middle; }
      .grpTitle { font-size: 18px; font-weight: 700; fill: #1e293b; text-anchor: middle; }
      .ucText { font-size: 14.5px; font-weight: 500; fill: #0f172a; text-anchor: middle; }
      .ucBold { font-size: 14.5px; font-weight: 700; fill: #0f172a; text-anchor: middle; }
      .actorName { font-size: 16px; font-weight: 700; fill: #0f172a; text-anchor: middle; }
      .actorSub { font-size: 13.5px; font-style: italic; fill: #475569; text-anchor: middle; }
      .stereo { font-size: 13px; font-weight: 600; fill: #1e3a8a; text-anchor: middle; }
      .assoc { stroke: #334155; stroke-width: 1.6; fill: none; }
      .assocBlue { stroke: #1d4ed8; stroke-width: 1.7; fill: none; }
      .assocGreen { stroke: #047857; stroke-width: 1.8; fill: none; }
      .assocPurple { stroke: #6d28d9; stroke-width: 1.7; fill: none; }
      .assocOrange { stroke: #c2410c; stroke-width: 1.8; fill: none; }
      .dash { stroke: #1e3a8a; stroke-width: 1.7; stroke-dasharray: 7 5; fill: none; marker-end: url(#arrowOpen); }
      .uc { fill: #ffffff; stroke: #1e293b; stroke-width: 1.8; }
      .grp { fill: #f8fafc; stroke: #64748b; stroke-width: 1.5; rx: 14; }
    </style>
  </defs>

  <!-- Background -->
  <rect x="0" y="0" width="1600" height="2050" fill="#ffffff"/>

  <!-- Title Box -->
  <rect x="220" y="24" width="1160" height="58" rx="12" fill="#f8fafc" stroke="#1e293b" stroke-width="2.2"/>
  <text x="800" y="62" class="title">Hình 2.3: Biểu đồ ca sử dụng hệ thống thời trang LSOUL</text>

  <!-- System Boundary -->
  <rect x="295" y="108" width="995" height="1905" rx="16" fill="#ffffff" stroke="#0f172a" stroke-width="2.4"/>
  <text x="792" y="144" class="sysTitle">Hệ thống thương mại điện tử thời trang LSOUL</text>

  <!-- ==================== ACTORS LEFT ==================== -->
  <!-- Khách truy cập -->
  <g transform="translate(115, 290)">
    <circle cx="0" cy="-35" r="18" fill="#ffffff" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="0" y1="-17" x2="0" y2="28" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="-26" y1="0" x2="26" y2="0" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="0" y1="28" x2="-22" y2="62" stroke="#0f172a" stroke-width="2.2"/>
    <line x1="0" y1="28" x2="22" y2="62" stroke="#0f172a" stroke-width="2.2"/>
    <text x="0" y="88" class="actorName">Khách truy cập</text>
    <text x="0" y="108" class="actorSub">(Chưa đăng nhập)</text>
  </g>

  <!-- Generalization: Khách hàng -> Khách truy cập -->
  <line x1="115" y1="860" x2="115" y2="412" stroke="#0f172a" stroke-width="2.2" marker-end="url(#generalize)"/>
  <text x="72" y="640" class="actorSub" transform="rotate(-90 72 640)">Kế thừa quyền xem</text>

  <!-- Khách hàng -->
  <g transform="translate(115, 920)">
    <circle cx="0" cy="-35" r="18" fill="#ffffff" stroke="#1d4ed8" stroke-width="2.4"/>
    <line x1="0" y1="-17" x2="0" y2="28" stroke="#1d4ed8" stroke-width="2.4"/>
    <line x1="-26" y1="0" x2="26" y2="0" stroke="#1d4ed8" stroke-width="2.4"/>
    <line x1="0" y1="28" x2="-22" y2="62" stroke="#1d4ed8" stroke-width="2.4"/>
    <line x1="0" y1="28" x2="22" y2="62" stroke="#1d4ed8" stroke-width="2.4"/>
    <text x="0" y="88" class="actorName" style="fill:#1d4ed8;">Khách hàng</text>
    <text x="0" y="108" class="actorSub">User.role = customer</text>
  </g>

  <!-- Quản trị viên -->
  <g transform="translate(115, 1835)">
    <circle cx="0" cy="-35" r="18" fill="#ffffff" stroke="#047857" stroke-width="2.4"/>
    <line x1="0" y1="-17" x2="0" y2="28" stroke="#047857" stroke-width="2.4"/>
    <line x1="-26" y1="0" x2="26" y2="0" stroke="#047857" stroke-width="2.4"/>
    <line x1="0" y1="28" x2="-22" y2="62" stroke="#047857" stroke-width="2.4"/>
    <line x1="0" y1="28" x2="22" y2="62" stroke="#047857" stroke-width="2.4"/>
    <text x="0" y="88" class="actorName" style="fill:#047857;">Quản trị viên</text>
    <text x="0" y="108" class="actorSub">User.role = admin</text>
  </g>

  <!-- ==================== ACTORS RIGHT ==================== -->
  <!-- Dịch vụ AI -->
  <g transform="translate(1455, 830)">
    <rect x="-112" y="-76" width="224" height="196" rx="12" fill="#f5f3ff" stroke="#6d28d9" stroke-width="2"/>
    <circle cx="0" cy="-36" r="16" fill="#ffffff" stroke="#6d28d9" stroke-width="2.2"/>
    <line x1="0" y1="-20" x2="0" y2="18" stroke="#6d28d9" stroke-width="2.2"/>
    <line x1="-22" y1="-4" x2="22" y2="-4" stroke="#6d28d9" stroke-width="2.2"/>
    <line x1="0" y1="18" x2="-18" y2="46" stroke="#6d28d9" stroke-width="2.2"/>
    <line x1="0" y1="18" x2="18" y2="46" stroke="#6d28d9" stroke-width="2.2"/>
    <text x="0" y="72" class="actorName" style="fill:#6d28d9;">Dịch vụ AI</text>
    <text x="0" y="92" class="actorSub">(Gemini / IDM-VTON</text>
    <text x="0" y="109" class="actorSub">/ FASHN / HF)</text>
  </g>

  <!-- Cổng thanh toán -->
  <g transform="translate(1455, 1345)">
    <rect x="-112" y="-76" width="224" height="180" rx="12" fill="#fff7ed" stroke="#c2410c" stroke-width="2"/>
    <circle cx="0" cy="-36" r="16" fill="#ffffff" stroke="#c2410c" stroke-width="2.2"/>
    <line x1="0" y1="-20" x2="0" y2="18" stroke="#c2410c" stroke-width="2.2"/>
    <line x1="-22" y1="-4" x2="22" y2="-4" stroke="#c2410c" stroke-width="2.2"/>
    <line x1="0" y1="18" x2="-18" y2="46" stroke="#c2410c" stroke-width="2.2"/>
    <line x1="0" y1="18" x2="18" y2="46" stroke="#c2410c" stroke-width="2.2"/>
    <text x="0" y="72" class="actorName" style="fill:#c2410c;">Cổng thanh toán</text>
    <text x="0" y="92" class="actorSub">(SePay / PayOS)</text>
  </g>

  <!-- ==================== GROUPS ==================== -->
  <!-- G01 -->
  <rect x="330" y="165" width="925" height="230" class="grp"/>
  <text x="792" y="195" class="grpTitle">G01 – Quản lý tài khoản</text>

  <!-- G02 -->
  <rect x="330" y="415" width="925" height="310" class="grp"/>
  <text x="792" y="445" class="grpTitle">G02 – Khám phá &amp; Lựa chọn sản phẩm</text>

  <!-- G03 -->
  <rect x="330" y="745" width="925" height="350" class="grp"/>
  <text x="792" y="775" class="grpTitle">G03 – Yêu thích, Phối đồ &amp; Thử đồ ảo bằng AI (Yêu cầu đăng nhập)</text>

  <!-- G04 -->
  <rect x="330" y="1115" width="925" height="310" class="grp"/>
  <text x="792" y="1145" class="grpTitle">G04 – Giỏ hàng, Đặt hàng &amp; Thanh toán</text>

  <!-- G05 -->
  <rect x="330" y="1445" width="925" height="275" class="grp"/>
  <text x="792" y="1475" class="grpTitle">G05 – Trợ lý mua sắm AI</text>

  <!-- G06 -->
  <rect x="330" y="1740" width="925" height="245" class="grp"/>
  <text x="792" y="1770" class="grpTitle">G06 – Quản trị hệ thống</text>

  <!-- ==================== CONNECTIONS (BEHIND OVALS) ==================== -->
  <!-- Khách truy cập bus at x=215 -->
  <path class="assoc" d="M 145 290 H 215"/>
  <!-- Guest to G01 (UC01, UC02, UC04) -->
  <path class="assoc" d="M 215 245 V 575"/>
  <path class="assoc" d="M 215 245 H 370"/>
  <path class="assoc" d="M 215 245 L 350 245 Q 520 205 680 245"/>
  <path class="assoc" d="M 215 340 H 370"/>
  <!-- Guest to G02 (UC09, UC10, UC11, UC13, UC14, UC15) -->
  <path class="assoc" d="M 215 500 H 370"/>
  <path class="assoc" d="M 215 575 H 370"/>
  <path class="assoc" d="M 215 500 L 215 660 H 370"/>
  <!-- Guest to UC10, UC13, UC15 via clean horizontal sub-branches -->
  <path class="assoc" d="M 215 470 H 785 V 480"/>
  <path class="assoc" d="M 215 552 H 785 V 562"/>
  <path class="assoc" d="M 215 632 H 785 V 642"/>
  <!-- Guest to UC31 (chat guest) -->
  <path class="assoc" d="M 190 290 V 1545 H 370"/>

  <!-- Khách hàng bus at x=248 -->
  <path class="assocBlue" d="M 145 920 H 248"/>
  <path class="assocBlue" d="M 248 245 V 1650"/>
  <!-- Customer to G01: UC03, UC06, UC08 -->
  <path class="assocBlue" d="M 248 212 H 1090 V 224"/>
  <path class="assocBlue" d="M 248 310 H 785 V 320"/>
  <path class="assocBlue" d="M 248 380 H 1090 V 365"/>
  <!-- Customer to G03: UC16, UC18, UC20, UC22 -->
  <path class="assocBlue" d="M 248 840 H 370"/>
  <path class="assocBlue" d="M 248 935 H 370"/>
  <path class="assocBlue" d="M 248 1035 H 370"/>
  <path class="assocBlue" d="M 248 795 H 1085 V 810"/>
  <path class="assocBlue" d="M 248 1075 H 790 V 1060"/>
  <!-- Customer to G04: UC23, UC25, UC26, UC29 -->
  <path class="assocBlue" d="M 248 1215 H 370"/>
  <path class="assocBlue" d="M 248 1175 H 785 V 1190"/>
  <path class="assocBlue" d="M 248 1165 H 1085 V 1190"/>
  <path class="assocBlue" d="M 248 1345 H 370"/>
  <!-- Customer to G05: UC31, UC32, UC33 -->
  <path class="assocBlue" d="M 248 1535 H 370"/>
  <path class="assocBlue" d="M 248 1500 H 785 V 1515"/>
  <path class="assocBlue" d="M 248 1490 H 1085 V 1515"/>

  <!-- Quản trị viên bus at x=248 (G06) -->
  <path class="assocGreen" d="M 145 1835 H 260"/>
  <path class="assocGreen" d="M 260 1835 H 370"/>
  <path class="assocGreen" d="M 260 1835 V 1925 H 785 V 1885"/>
  <path class="assocGreen" d="M 260 1945 H 1090 V 1885"/>
  <path class="assocGreen" d="M 260 1835 V 1945"/>

  <!-- Dịch vụ AI connections (right bus x=1315) -->
  <path class="assocPurple" d="M 1343 830 H 1315"/>
  <path class="assocPurple" d="M 1315 505 V 1655"/>
  <path class="assocPurple" d="M 1315 505 H 1210"/> <!-- UC10.1 -->
  <path class="assocPurple" d="M 1315 840 H 1210"/> <!-- UC20 -->
  <path class="assocPurple" d="M 1315 950 H 1210"/> <!-- UC20.1 -->
  <path class="assocPurple" d="M 1315 1595 H 590 V 1575"/> <!-- UC31 -->
  <path class="assocPurple" d="M 1315 1655 H 905"/> <!-- UC32.1 -->
  <path class="assocPurple" d="M 1315 1545 H 905"/> <!-- UC32 -->

  <!-- Cổng thanh toán (SePay / PayOS) -> ONLY UC28 (Thanh toán QR & Xác nhận)! -->
  <path class="assocOrange" d="M 1343 1345 H 1210"/>

  <!-- ==================== USE CASE OVALS ==================== -->
  <!-- G01 -->
  <g>
    <ellipse cx="485" cy="248" rx="122" ry="34" class="uc"/>
    <text x="485" y="244" class="ucText">UC01 – Đăng ký</text>
    <text x="485" y="263" class="ucText">tài khoản</text>

    <ellipse cx="790" cy="248" rx="122" ry="34" class="uc"/>
    <text x="790" y="253" class="ucText">UC02 – Đăng nhập</text>

    <ellipse cx="1095" cy="248" rx="122" ry="34" class="uc"/>
    <text x="1095" y="253" class="ucText">UC03 – Đăng xuất</text>

    <ellipse cx="485" cy="340" rx="122" ry="34" class="uc"/>
    <text x="485" y="336" class="ucText">UC04 – Quên &amp;</text>
    <text x="485" y="355" class="ucText">Đặt lại mật khẩu</text>

    <ellipse cx="790" cy="340" rx="122" ry="34" class="uc"/>
    <text x="790" y="336" class="ucText">UC06 – Quản lý</text>
    <text x="790" y="355" class="ucText">hồ sơ &amp; mật khẩu</text>

    <ellipse cx="1095" cy="340" rx="122" ry="34" class="uc"/>
    <text x="1095" y="336" class="ucText">UC08 – Quản lý</text>
    <text x="1095" y="355" class="ucText">địa chỉ giao hàng</text>
  </g>

  <!-- G02 -->
  <g>
    <ellipse cx="485" cy="505" rx="122" ry="33" class="uc"/>
    <text x="485" y="501" class="ucText">UC09 – Xem danh sách</text>
    <text x="485" y="520" class="ucText">sản phẩm</text>

    <ellipse cx="785" cy="505" rx="115" ry="33" class="uc"/>
    <text x="785" y="501" class="ucText">UC10 – Tìm kiếm</text>
    <text x="785" y="520" class="ucText">sản phẩm</text>

    <ellipse cx="1100" cy="505" rx="115" ry="33" class="uc"/>
    <text x="1100" y="501" class="ucText">UC10.1 – Tìm kiếm</text>
    <text x="1100" y="520" class="ucText">bằng ảnh AI</text>
    <line x1="985" y1="505" x2="904" y2="505" class="dash"/>
    <text x="945" y="495" class="stereo">&lt;&lt;extend&gt;&gt;</text>

    <ellipse cx="485" cy="585" rx="122" ry="31" class="uc"/>
    <text x="485" y="590" class="ucText">UC11–12 – Lọc &amp; Sắp xếp</text>

    <ellipse cx="785" cy="585" rx="115" ry="31" class="uc"/>
    <text x="785" y="581" class="ucText">UC13 – Xem chi tiết</text>
    <text x="785" y="600" class="ucText">sản phẩm</text>

    <ellipse cx="485" cy="668" rx="122" ry="31" class="uc"/>
    <text x="485" y="673" class="ucText">UC14 – Chọn màu sắc</text>

    <ellipse cx="785" cy="668" rx="115" ry="31" class="uc"/>
    <text x="785" y="673" class="ucText">UC15 – Chọn kích cỡ</text>

    <ellipse cx="1100" cy="668" rx="115" ry="31" class="uc"/>
    <text x="1100" y="664" class="ucText">UC15.1 – Gợi ý cỡ</text>
    <text x="1100" y="683" class="ucText">theo số đo (Smart Fit)</text>
    <line x1="985" y1="668" x2="904" y2="668" class="dash"/>
    <text x="945" y="658" class="stereo">&lt;&lt;extend&gt;&gt;</text>
  </g>

  <!-- G03: FIXED <<include>> UC20 -> UC18 and UC20 -> UC19 -->
  <g>
    <ellipse cx="485" cy="840" rx="122" ry="33" class="uc"/>
    <text x="485" y="836" class="ucText">UC16–17 – Thêm &amp; Xem</text>
    <text x="485" y="855" class="ucText">danh sách yêu thích</text>

    <ellipse cx="765" cy="840" rx="115" ry="33" class="uc"/>
    <text x="765" y="845" class="ucText">UC18 – Phối trang phục</text>

    <ellipse cx="1095" cy="840" rx="120" ry="35" class="uc" style="stroke:#1d4ed8;stroke-width:2.2;"/>
    <text x="1095" y="836" class="ucBold">UC20 – Thử đồ ảo</text>
    <text x="1095" y="855" class="ucBold">bằng AI</text>

    <!-- UC20 --<<include>>--> UC18 -->
    <line x1="975" y1="840" x2="884" y2="840" class="dash"/>
    <text x="930" y="828" class="stereo">&lt;&lt;include&gt;&gt;</text>

    <!-- UC19: Tải ảnh cá nhân & xác nhận đồng ý AI -->
    <ellipse cx="765" cy="952" rx="128" ry="35" class="uc"/>
    <text x="765" y="948" class="ucText">UC19 – Tải ảnh cá nhân</text>
    <text x="765" y="967" class="ucText">&amp; Xác nhận đồng ý AI</text>

    <!-- UC20 --<<include>>--> UC19 -->
    <line x1="1012" y1="868" x2="862" y2="928" class="dash"/>
    <text x="965" y="914" class="stereo">&lt;&lt;include&gt;&gt;</text>

    <!-- UC20.1 --<<extend>>--> UC20 -->
    <ellipse cx="1095" cy="952" rx="120" ry="33" class="uc"/>
    <text x="1095" y="948" class="ucText">UC20.1 – Đánh giá</text>
    <text x="1095" y="967" class="ucText">bộ phối AI Stylist</text>
    <line x1="1095" y1="919" x2="1095" y2="879" class="dash"/>
    <text x="1152" y="902" class="stereo">&lt;&lt;extend&gt;&gt;</text>

    <!-- UC20.2 --<<extend>>--> UC20.1 -->
    <ellipse cx="1095" cy="1042" rx="120" ry="31" class="uc"/>
    <text x="1095" y="1038" class="ucText">UC20.2 – Phản hồi</text>
    <text x="1095" y="1057" class="ucText">gợi ý AI Stylist</text>
    <line x1="1095" y1="1011" x2="1095" y2="989" class="dash"/>
    <text x="1152" y="1003" class="stereo">&lt;&lt;extend&gt;&gt;</text>

    <ellipse cx="485" cy="942" rx="122" ry="31" class="uc"/>
    <text x="485" y="938" class="ucText">UC21 – Điều chỉnh màu</text>
    <text x="485" y="957" class="ucText">&amp; cỡ sau khi thử</text>

    <ellipse cx="485" cy="1038" rx="122" ry="31" class="uc"/>
    <text x="485" y="1034" class="ucText">UC22 – Thêm cả bộ</text>
    <text x="485" y="1053" class="ucText">phối vào giỏ hàng</text>
  </g>

  <!-- G04: FIXED Cổng thanh toán -> UC28, UC26 <<include>> UC27, UC28 <<extend>> UC27 -->
  <g>
    <ellipse cx="485" cy="1218" rx="122" ry="33" class="uc"/>
    <text x="485" y="1214" class="ucText">UC23–24 – Thêm &amp;</text>
    <text x="485" y="1233" class="ucText">Cập nhật giỏ hàng</text>

    <ellipse cx="785" cy="1218" rx="115" ry="33" class="uc"/>
    <text x="785" y="1223" class="ucText">UC25 – Áp mã giảm giá</text>

    <ellipse cx="1090" cy="1218" rx="122" ry="35" class="uc" style="stroke:#1d4ed8;stroke-width:2.2;"/>
    <text x="1090" y="1214" class="ucBold">UC26 – Đặt hàng</text>
    <text x="1090" y="1233" class="ucText">(Giỏ hàng / Mua ngay)</text>

    <ellipse cx="485" cy="1345" rx="122" ry="33" class="uc"/>
    <text x="485" y="1341" class="ucText">UC29–30 – Lịch sử &amp;</text>
    <text x="485" y="1360" class="ucText">Theo dõi đơn hàng</text>

    <ellipse cx="785" cy="1345" rx="120" ry="33" class="uc"/>
    <text x="785" y="1341" class="ucText">UC27 – Chọn hình thức</text>
    <text x="785" y="1360" class="ucText">thanh toán (COD / QR)</text>

    <ellipse cx="1090" cy="1345" rx="122" ry="35" class="uc" style="stroke:#c2410c;stroke-width:2.2;"/>
    <text x="1090" y="1341" class="ucBold">UC28 – Thanh toán QR</text>
    <text x="1090" y="1360" class="ucText">&amp; Đối soát tự động</text>

    <!-- UC26 --<<include>>--> UC27 -->
    <line x1="1010" y1="1248" x2="862" y2="1318" class="dash"/>
    <text x="908" y="1282" class="stereo">&lt;&lt;include&gt;&gt;</text>

    <!-- UC28 --<<extend>>--> UC27 -->
    <line x1="968" y1="1345" x2="909" y2="1345" class="dash"/>
    <text x="940" y="1335" class="stereo">&lt;&lt;extend&gt;&gt;</text>
  </g>

  <!-- G05 -->
  <g>
    <ellipse cx="485" cy="1540" rx="122" ry="33" class="uc"/>
    <text x="485" y="1536" class="ucText">UC31 – Tư vấn sản</text>
    <text x="485" y="1555" class="ucText">phẩm, phối đồ &amp; cỡ</text>

    <ellipse cx="785" cy="1540" rx="120" ry="33" class="uc"/>
    <text x="785" y="1536" class="ucText">UC32 – Thao tác mua</text>
    <text x="785" y="1555" class="ucText">sắm trong hội thoại</text>

    <ellipse cx="1095" cy="1540" rx="120" ry="33" class="uc"/>
    <text x="1095" y="1536" class="ucText">UC33 – Quản lý lịch sử</text>
    <text x="1095" y="1555" class="ucText">trò chuyện AI</text>

    <ellipse cx="785" cy="1655" rx="132" ry="33" class="uc"/>
    <text x="785" y="1651" class="ucText">UC32.1 – Thử đồ AI &amp;</text>
    <text x="785" y="1670" class="ucText">Chốt đơn trực tiếp</text>

    <line x1="785" y1="1622" x2="785" y2="1577" class="dash"/>
    <text x="842" y="1603" class="stereo">&lt;&lt;extend&gt;&gt;</text>
    <line x1="665" y1="1540" x2="611" y2="1540" class="dash"/>
    <text x="638" y="1528" class="stereo">&lt;&lt;extend&gt;&gt;</text>
  </g>

  <!-- G06 -->
  <g>
    <ellipse cx="485" cy="1845" rx="124" ry="36" class="uc" style="stroke:#047857;stroke-width:2;"/>
    <text x="485" y="1841" class="ucText">UC34 – Quản lý sản</text>
    <text x="485" y="1860" class="ucText">phẩm, biến thể &amp; tồn kho</text>

    <ellipse cx="790" cy="1845" rx="124" ry="36" class="uc" style="stroke:#047857;stroke-width:2;"/>
    <text x="790" y="1841" class="ucText">UC35 – Quản lý đơn</text>
    <text x="790" y="1860" class="ucText">hàng, vận hành &amp; hoàn tồn</text>

    <ellipse cx="1095" cy="1845" rx="124" ry="36" class="uc" style="stroke:#047857;stroke-width:2;"/>
    <text x="1095" y="1841" class="ucText">UC36 – Thống kê doanh</text>
    <text x="1095" y="1860" class="ucText">thu &amp; giám sát dịch vụ AI</text>
  </g>
</svg>
</body></html>`;
}

// ============================================================
// Helper for crisp large-font ERD Entity Cards
// ============================================================
function entityCard(x, y, w, headerBg, borderColor, title, subtitle, fields) {
  const rowH = 27;
  const headH = 52;
  const h = headH + fields.length * rowH + 14;
  const rows = fields.map((f, idx) => {
    const ry = y + headH + 22 + idx * rowH;
    const badge = f.tag ? `<text x="${x + w - 12}" y="${ry}" text-anchor="end" font-size="13.5" font-weight="700" fill="${f.tag === 'PK' ? '#b91c1c' : f.tag === 'FK' ? '#1d4ed8' : '#047857'}">${f.tag}</text>` : "";
    return `<text x="${x + 14}" y="${ry}" font-size="14.5" font-weight="${f.bold ? '700' : '500'}" fill="#0f172a">${f.name}</text>${badge}`;
  }).join("");
  return `
  <g>
    <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="10" fill="#ffffff" stroke="${borderColor}" stroke-width="2.2"/>
    <path d="M ${x} ${y + 10} Q ${x} ${y} ${x + 10} ${y} H ${x + w - 10} Q ${x + w} ${y} ${x + w} ${y + 10} V ${y + headH} H ${x} Z" fill="${headerBg}" stroke="${borderColor}" stroke-width="2.2"/>
    <text x="${x + w / 2}" y="${y + 24}" text-anchor="middle" font-size="16" font-weight="700" fill="#0f172a">${title}</text>
    <text x="${x + w / 2}" y="${y + 43}" text-anchor="middle" font-size="13" fill="#334155">${subtitle}</text>
    ${rows}
  </g>`;
}

// ============================================================
// HÌNH 2.25: Sơ đồ ERD – Phân hệ Tài khoản, Sản phẩm, Đơn hàng & Thanh toán
// Large, crystal-clear print text; matches caption Hình 2.25; NO Social/LegacyReview!
// ============================================================
function htmlFig225() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${COMMON_CSS}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1750" height="1320" viewBox="0 0 1750 1320">
  <rect x="0" y="0" width="1750" height="1320" fill="#ffffff"/>
  <text x="875" y="46" text-anchor="middle" font-size="28" font-weight="700" fill="#0f172a">Hình 2.25: Sơ đồ thực thể liên kết (ERD) – Phân hệ Tài khoản, Sản phẩm và Đơn hàng</text>
  <text x="875" y="76" text-anchor="middle" font-size="17" fill="#475569">Cơ sở dữ liệu thương mại cốt lõi LSOUL (PostgreSQL / Prisma – G01, G02, G04, G06)</text>

  <!-- Relations (drawn behind cards) -->
  <g stroke="#475569" stroke-width="2.2" fill="none">
    <!-- User -> Address, Session, PasswordResetToken -->
    <path d="M 205 330 V 405"/>
    <path d="M 380 265 H 415 V 705 H 380"/>
    <path d="M 415 705 V 1015 H 380"/>
    <!-- User -> WishlistItem, CartItem, Order -->
    <path d="M 380 185 H 460 V 795 H 485"/>
    <path d="M 460 795 V 1045 H 485"/>
    <path d="M 380 155 H 915"/>
    <!-- Product -> ProductVariant, WishlistItem, CartItem -->
    <path d="M 670 390 V 450"/>
    <path d="M 855 310 H 885 V 795 H 855"/>
    <path d="M 885 795 V 1045 H 855"/>
    <!-- Coupon -> Order -->
    <path d="M 1360 220 H 1300"/>
    <!-- Order -> OrderItem, PaymentTransaction -->
    <path d="M 1110 538 V 605"/>
    <path d="M 1300 410 H 1335 V 775 H 1360"/>
    <!-- ProductVariant -> OrderItem -->
    <path d="M 855 600 H 915 V 715 H 915"/>
  </g>

  <!-- Cardinality labels -->
  <g font-size="13.5" font-weight="700" fill="#1e293b">
    <text x="216" y="355">1</text><text x="216" y="396">0..n</text>
    <text x="392" y="148">0..1</text><text x="875" y="148">0..n</text>
    <text x="680" y="414">1</text><text x="680" y="442">1..n</text>
    <text x="1308" y="210">0..n</text><text x="1340" y="242">0..1</text>
    <text x="1122" y="555">1</text><text x="1122" y="596">1..n</text>
    <text x="1310" y="400">1</text><text x="1302" y="766">0..n</text>
  </g>

  <!-- COL 1: Tài khoản -->
  ${entityCard(30, 108, 350, "#fce7f3", "#be185d", "User", "Tài khoản người dùng", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "email: String", tag: "UQ" },
    { name: "passwordHash: String" },
    { name: "name: String; phone: String?" },
    { name: "role: UserRole (customer | admin)" },
    { name: "createdAt / updatedAt: DateTime" }
  ])}

  ${entityCard(30, 405, 350, "#fce7f3", "#be185d", "Address", "Địa chỉ giao hàng", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "label: String; recipientName: String" },
    { name: "phone: String; address: String" },
    { name: "city: String; isDefault: Boolean" }
  ])}

  ${entityCard(30, 650, 350, "#fce7f3", "#be185d", "Session", "Phiên đăng nhập", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "tokenHash: String", tag: "UQ" },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "expiresAt / createdAt: DateTime" }
  ])}

  ${entityCard(30, 880, 350, "#fce7f3", "#be185d", "PasswordResetToken", "Mã đặt lại mật khẩu", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "tokenHash: String", tag: "UQ" },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "expiresAt: DateTime; usedAt: DateTime?" }
  ])}

  <!-- COL 2: Danh mục & Giỏ -->
  ${entityCard(485, 108, 370, "#f3e8ff", "#7e22ce", "Product", "Sản phẩm thời trang", [
    { name: "id: String", tag: "PK", bold: true },
    { name: "sku: String", tag: "UQ" },
    { name: "groupCode: String?; name: String" },
    { name: "category: String; type: String" },
    { name: "price: Int; oldPrice: Int?" },
    { name: "color: String; colorFamily: String" },
    { name: "sizes: Json; stock: Int; active: Boolean" },
    { name: "image / tryOnImage: String?" }
  ])}

  ${entityCard(485, 450, 370, "#f3e8ff", "#7e22ce", "ProductVariant", "Biến thể cỡ & tồn kho", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "productId: String → Product.id", tag: "FK" },
    { name: "sku: String", tag: "UQ" },
    { name: "size: String  [UQ(productId, size)]", tag: "UQ" },
    { name: "stock: Int; active: Boolean" }
  ])}

  ${entityCard(485, 715, 370, "#e0f2fe", "#0369a1", "WishlistItem", "Sản phẩm yêu thích", [
    { name: "id: Int (Auto)", tag: "PK", bold: true },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "productId: String → Product.id", tag: "FK" },
    { name: "createdAt: DateTime [UQ(user, prod)]", tag: "UQ" }
  ])}

  ${entityCard(485, 950, 370, "#e0f2fe", "#0369a1", "CartItem", "Dòng giỏ hàng", [
    { name: "id: Int (Auto)", tag: "PK", bold: true },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "productId: String → Product.id", tag: "FK" },
    { name: "size: String; quantity: Int" },
    { name: "UQ(userId, productId, size)", tag: "UQ" }
  ])}

  <!-- COL 3: Đơn hàng -->
  ${entityCard(915, 108, 385, "#dbeafe", "#1d4ed8", "Order", "Đơn hàng", [
    { name: "id: String (Mã đơn LS...)", tag: "PK", bold: true },
    { name: "userId: String? → User.id", tag: "FK" },
    { name: "couponCode: String? → Coupon.code", tag: "FK" },
    { name: "subtotal / shipping / discount / total: Int" },
    { name: "payment: PaymentMethod (qr | cod)" },
    { name: "paymentStatus: PaymentStatus" },
    { name: "status: OrderStatus" },
    { name: "customerName, phone, address, city" },
    { name: "shippingCarrier?, trackingCode?" },
    { name: "paidAt?, paymentProvider?" },
    { name: "paymentExpiresAt: DateTime? (Hạn QR)", bold: true },
    { name: "stockRestocked: Boolean (Hoàn tồn)", bold: true },
    { name: "returnReceivedAt: DateTime? (Hàng hoàn)", bold: true }
  ])}

  ${entityCard(915, 605, 385, "#dbeafe", "#1d4ed8", "OrderItem", "Chi tiết dòng đơn (Snapshot)", [
    { name: "id: Int (Auto)", tag: "PK", bold: true },
    { name: "orderId: String → Order.id", tag: "FK" },
    { name: "variantId: String? → Variant.id", tag: "FK" },
    { name: "productId: String (Index tham chiếu)" },
    { name: "productName, productColor, productImage" },
    { name: "productPrice: Int; size: String?; quantity: Int" }
  ])}

  <!-- COL 4: Ưu đãi & Thanh toán -->
  ${entityCard(1360, 108, 360, "#dcfce7", "#15803d", "Coupon", "Mã giảm giá", [
    { name: "code: String", tag: "PK", bold: true },
    { name: "type: DiscountType (percentage | fixed)" },
    { name: "value: Int; minOrder: Int" },
    { name: "maxDiscount: Int?; usageLimit: Int?" },
    { name: "usedCount: Int; active: Boolean" },
    { name: "startsAt: DateTime?; endsAt: DateTime?" }
  ])}

  ${entityCard(1360, 560, 360, "#dcfce7", "#15803d", "PaymentTransaction", "Giao dịch đối soát QR", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "orderId: String? → Order.id", tag: "FK" },
    { name: "provider: String (sepay | payos)" },
    { name: "providerTransactionId: String", tag: "UQ" },
    { name: "amount: Int; transferType: String" },
    { name: "content: String; referenceCode?" },
    { name: "matched: Boolean; failureReason?" },
    { name: "rawPayload: Json; receivedAt: DateTime" }
  ])}

  ${entityCard(1360, 940, 360, "#f1f5f9", "#475569", "StoreSetting", "Cấu hình cửa hàng", [
    { name: "key: String", tag: "PK", bold: true },
    { name: "value: String" }
  ])}

  <!-- Legend -->
  <rect x="30" y="1232" width="1690" height="58" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="875" y="1267" text-anchor="middle" font-size="16" font-weight="600" fill="#1e293b">
    Chú thích: PK = Khóa chính  |  FK = Khóa ngoại  |  UQ = Ràng buộc duy nhất  |  1–0..n / 1–1..n = Lực lượng quan hệ  |  Các bảng AI/cá nhân hóa xem Hình 2.26
  </text>
</svg>
</body></html>`;
}

// ============================================================
// HÌNH 2.26: Quan hệ dữ liệu AI và cá nhân hóa (same large crisp style)
// ============================================================
function htmlFig226() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${COMMON_CSS}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1750" height="1100" viewBox="0 0 1750 1100">
  <rect x="0" y="0" width="1750" height="1100" fill="#ffffff"/>
  <text x="875" y="46" text-anchor="middle" font-size="28" font-weight="700" fill="#0f172a">Hình 2.26: Quan hệ dữ liệu trợ lý AI, thử đồ ảo và cá nhân hóa</text>
  <text x="875" y="76" text-anchor="middle" font-size="17" fill="#475569">Liên kết từ User &amp; Product tới các bảng hội thoại, phiên thử đồ, đánh giá stylist và vector ngữ nghĩa (pgvector)</text>

  <!-- Relations -->
  <g stroke="#475569" stroke-width="2.2" fill="none">
    <!-- User -> ChatConversation, TryOnSession, UserStyleProfile, UserBehaviorEvent, ProductAffinity, AIRecommendation -->
    <path d="M 380 185 H 455"/>
    <path d="M 380 220 H 420 V 505 H 455"/>
    <path d="M 420 505 V 805 H 455"/>
    <path d="M 205 290 V 455"/>
    <path d="M 205 645 V 740"/>
    <!-- ChatConversation -> ChatMessage, AIRecommendation -->
    <path d="M 835 190 H 910"/>
    <path d="M 835 235 H 872 V 490 H 910"/>
    <!-- TryOnSession -> OutfitAssessment (1-0..1) -->
    <path d="M 835 535 H 910"/>
    <!-- Product -> ProductSemanticEmbedding (1-0..1), ProductAffinity, UserBehaviorEvent -->
    <path d="M 1530 280 V 380"/>
    <path d="M 1350 200 H 1315 V 820 H 1290"/>
    <path d="M 1350 230 H 1330 V 910 H 835"/>
  </g>

  <g font-size="14" font-weight="700" fill="#1e293b">
    <text x="850" y="182">1..n</text>
    <text x="848" y="527">1 : 0..1</text>
    <text x="1542" y="338">1 : 0..1</text>
    <text x="216" y="375">1 : 0..1</text>
  </g>

  <!-- COL 1 -->
  ${entityCard(30, 110, 350, "#fce7f3", "#be185d", "User (Tham chiếu)", "Thực thể trung tâm từ Hình 2.25", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "email: String", tag: "UQ" },
    { name: "role: UserRole" }
  ])}

  ${entityCard(30, 455, 350, "#ede9fe", "#6d28d9", "UserStyleProfile", "Hồ sơ gu thẩm mỹ học được", [
    { name: "userId: String → User.id", tag: "PK", bold: true },
    { name: "preferredCategories / Colors: Json" },
    { name: "preferredStyles / Occasions: Json" },
    { name: "priceMin / priceMax: Int" },
    { name: "sizeProfile: Json; confidence: Float" },
    { name: "eventCount: Int; lastLearnedAt?" }
  ])}

  ${entityCard(30, 740, 350, "#ede9fe", "#6d28d9", "UserBehaviorEvent", "Nhật ký hành vi mua sắm", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId: String? → User.id", tag: "FK" },
    { name: "productId: String? → Product.id", tag: "FK" },
    { name: "type: BehaviorEventType; weight: Float" },
    { name: "source: String; metadata: Json" },
    { name: "createdAt: DateTime" }
  ])}

  <!-- COL 2 -->
  ${entityCard(455, 110, 380, "#e0e7ff", "#3730a3", "ChatConversation", "Cuộc hội thoại trợ lý AI", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "title: String" },
    { name: "createdAt / updatedAt: DateTime" }
  ])}

  ${entityCard(455, 385, 380, "#e0e7ff", "#3730a3", "TryOnSession", "Phiên thử đồ ảo AI", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId: String? → User.id (Bắt buộc API)", tag: "FK" },
    { name: "personImageHash: String? (Xóa được)" },
    { name: "productIds / categorySequence: Json" },
    { name: "status: TryOnStatus" },
    { name: "resultUrl: String? (Tự xóa sau 30 ngày)" },
    { name: "rating: Int?; accepted: Boolean?" }
  ])}

  ${entityCard(455, 720, 380, "#ede9fe", "#6d28d9", "ProductAffinity", "Điểm tương hợp người dùng – SP", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId: String → User.id", tag: "FK" },
    { name: "productId: String → Product.id", tag: "FK" },
    { name: "score: Float; signals: Json" },
    { name: "UQ(userId, productId)", tag: "UQ" }
  ])}

  <!-- COL 3 -->
  ${entityCard(910, 110, 380, "#e0e7ff", "#3730a3", "ChatMessage", "Tin nhắn trong hội thoại", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "conversationId → Conversation.id", tag: "FK" },
    { name: "role: String (user | assistant)" },
    { name: "content: String" },
    { name: "productIds: Json; actions: Json" },
    { name: "createdAt: DateTime" }
  ])}

  ${entityCard(910, 385, 380, "#e0e7ff", "#3730a3", "OutfitAssessment", "Đánh giá bộ phối AI Stylist", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "tryOnSessionId → TryOnSession.id", tag: "UQ" },
    { name: "userId: String? → User.id", tag: "FK" },
    { name: "overallScore, colorScore, styleScore: Int" },
    { name: "verdict / summary: String" },
    { name: "positives / cautions / suggestions: Json" },
    { name: "feedback: String?; feedbackAt?" }
  ])}

  ${entityCard(910, 720, 380, "#ede9fe", "#6d28d9", "AIRecommendation", "Gợi ý AI & phản hồi", [
    { name: "id: String (UUID)", tag: "PK", bold: true },
    { name: "userId? → User.id; conversationId?", tag: "FK" },
    { name: "requestText: String; productIds: Json" },
    { name: "scores / context: Json; model: String" },
    { name: "feedback: RecommendationFeedback" },
    { name: "acceptedProductIds: Json; feedbackAt?" }
  ])}

  <!-- COL 4 -->
  ${entityCard(1350, 110, 370, "#f3e8ff", "#7e22ce", "Product (Tham chiếu)", "Thực thể từ Hình 2.25", [
    { name: "id: String", tag: "PK", bold: true },
    { name: "sku: String", tag: "UQ" },
    { name: "aiSearchText: String" }
  ])}

  ${entityCard(1350, 380, 370, "#fef3c7", "#b45309", "ProductSemanticEmbedding", "Vector tìm kiếm ngữ nghĩa (pgvector)", [
    { name: "productId: String → Product.id", tag: "PK", bold: true },
    { name: "model: String (gemini-embedding)" },
    { name: "dimensions: Int (768)" },
    { name: "semanticText: String" },
    { name: "embedding: vector(768)", bold: true },
    { name: "updatedAt: DateTime" }
  ])}

  <rect x="30" y="1015" width="1690" height="56" rx="10" fill="#f8fafc" stroke="#cbd5e1" stroke-width="1.5"/>
  <text x="875" y="1049" text-anchor="middle" font-size="15.5" font-weight="600" fill="#1e293b">
    Quyền riêng tư Try-On: Ảnh gốc chỉ lưu tạm trên trình duyệt; TryOnSession.resultUrl &amp; personImageHash tự động xóa sau 30 ngày hoặc xóa ngay qua DELETE /api/tryon/privacy
  </text>
</svg>
</body></html>`;
}

// ============================================================
// HÌNH 2.22: Biểu đồ trạng thái đơn hàng (cập nhật hạn QR 15 phút & hủy khi đang giao chờ hoàn kho)
// ============================================================
function htmlFig222() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${COMMON_CSS}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="620" viewBox="0 0 1500 620">
  <defs>
    <marker id="arr" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 1 1 L 10 6 L 1 11 z" fill="#1e293b"/>
    </marker>
    <marker id="arrRed" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 1 1 L 10 6 L 1 11 z" fill="#b91c1c"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="1500" height="620" fill="#ffffff"/>
  <text x="750" y="42" text-anchor="middle" font-size="25" font-weight="700" fill="#0f172a">Hình 2.22: Biểu đồ trạng thái đơn hàng (OrderStatus)</text>

  <!-- Start dot -->
  <circle cx="65" cy="190" r="14" fill="#0f172a"/>
  <line x1="79" y1="190" x2="148" y2="190" stroke="#1e293b" stroke-width="2.2" marker-end="url(#arr)"/>

  <!-- States -->
  <rect x="155" y="145" width="215" height="90" rx="14" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="262" y="182" text-anchor="middle" font-size="18" font-weight="700">Đang xử lý</text>
  <text x="262" y="208" text-anchor="middle" font-size="14" fill="#475569">(processing)</text>

  <rect x="495" y="145" width="215" height="90" rx="14" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="602" y="182" text-anchor="middle" font-size="18" font-weight="700">Đã xác nhận</text>
  <text x="602" y="208" text-anchor="middle" font-size="14" fill="#475569">(confirmed)</text>

  <rect x="835" y="145" width="215" height="90" rx="14" fill="#fefce8" stroke="#b45309" stroke-width="2.2"/>
  <text x="942" y="182" text-anchor="middle" font-size="18" font-weight="700">Đang giao</text>
  <text x="942" y="208" text-anchor="middle" font-size="14" fill="#475569">(shipping)</text>

  <rect x="1175" y="145" width="215" height="90" rx="14" fill="#dcfce7" stroke="#15803d" stroke-width="2.2"/>
  <text x="1282" y="182" text-anchor="middle" font-size="18" font-weight="700">Hoàn tất</text>
  <text x="1282" y="208" text-anchor="middle" font-size="14" fill="#475569">(completed)</text>

  <!-- End dot after completed -->
  <line x1="1390" y1="190" x2="1434" y2="190" stroke="#1e293b" stroke-width="2.2" marker-end="url(#arr)"/>
  <circle cx="1455" cy="190" r="16" fill="#ffffff" stroke="#0f172a" stroke-width="2.2"/>
  <circle cx="1455" cy="190" r="10" fill="#0f172a"/>

  <!-- Forward arrows -->
  <line x1="370" y1="190" x2="488" y2="190" stroke="#1e293b" stroke-width="2.2" marker-end="url(#arr)"/>
  <text x="430" y="114" text-anchor="middle" font-size="13.5" font-weight="600">Quản trị xác nhận</text>
  <text x="430" y="132" text-anchor="middle" font-size="12.5" fill="#475569">hoặc Webhook QR khớp</text>

  <line x1="710" y1="190" x2="828" y2="190" stroke="#1e293b" stroke-width="2.2" marker-end="url(#arr)"/>
  <text x="772" y="114" text-anchor="middle" font-size="13.5" font-weight="600">Có hãng VC &amp; mã vận đơn</text>
  <text x="772" y="132" text-anchor="middle" font-size="12.5" fill="#475569">(Đơn QR phải đã thanh toán)</text>

  <line x1="1050" y1="190" x2="1168" y2="190" stroke="#1e293b" stroke-width="2.2" marker-end="url(#arr)"/>
  <text x="1110" y="125" text-anchor="middle" font-size="13.5" font-weight="600">Giao hàng thành công</text>

  <!-- Cancelled states (two sub-cases clearly distinguished!) -->
  <rect x="245" y="430" width="390" height="108" rx="14" fill="#fef2f2" stroke="#b91c1c" stroke-width="2.2"/>
  <text x="440" y="464" text-anchor="middle" font-size="17.5" font-weight="700" fill="#991b1b">Đã hủy – Đã hoàn tồn ngay</text>
  <text x="440" y="489" text-anchor="middle" font-size="14" fill="#7f1d1d">(cancelled · stockRestocked = true)</text>
  <text x="440" y="514" text-anchor="middle" font-size="13.5" fill="#475569">Hủy trước khi xuất kho hoặc QR quá hạn 15 phút</text>

  <rect x="820" y="430" width="450" height="108" rx="14" fill="#fff7ed" stroke="#c2410c" stroke-width="2.2"/>
  <text x="1045" y="464" text-anchor="middle" font-size="17.5" font-weight="700" fill="#9a3412">Đã hủy khi đang giao – Chờ nhận hàng hoàn</text>
  <text x="1045" y="489" text-anchor="middle" font-size="14" fill="#9a3412">(cancelled · stockRestocked = false)</text>
  <text x="1045" y="514" text-anchor="middle" font-size="13.5" fill="#475569">Chưa cộng tồn cho đến khi kho xác nhận nhận lại hàng</text>

  <!-- Cancel arrows -->
  <path d="M 262 235 V 422" stroke="#b91c1c" stroke-width="2" fill="none" marker-end="url(#arrRed)"/>
  <text x="142" y="325" text-anchor="middle" font-size="13.5" font-weight="600" fill="#991b1b">Hủy đơn / QR quá hạn 15p</text>
  <text x="142" y="344" text-anchor="middle" font-size="12.5" fill="#7f1d1d">(tự động hoàn tồn &amp; mã giảm giá)</text>

  <path d="M 602 235 V 330 H 505 V 422" stroke="#b91c1c" stroke-width="2" fill="none" marker-end="url(#arrRed)"/>
  <text x="692" y="315" text-anchor="middle" font-size="13.5" font-weight="600" fill="#991b1b">Hủy trước khi giao</text>
  <text x="692" y="334" text-anchor="middle" font-size="12.5" fill="#7f1d1d">(hoàn tồn ngay)</text>

  <path d="M 942 235 V 422" stroke="#c2410c" stroke-width="2.2" fill="none" marker-end="url(#arrRed)"/>
  <text x="1072" y="325" text-anchor="middle" font-size="13.5" font-weight="600" fill="#9a3412">Hủy khi đang vận chuyển</text>
  <text x="1072" y="344" text-anchor="middle" font-size="12.5" fill="#9a3412">(không hoàn tồn ngay)</text>

  <!-- Return receipt confirmation arrow -->
  <path d="M 820 484 H 643" stroke="#15803d" stroke-width="2.4" fill="none" marker-end="url(#arr)"/>
  <text x="730" y="454" text-anchor="middle" font-size="13.5" font-weight="700" fill="#15803d">Kho xác nhận</text>
  <text x="730" y="472" text-anchor="middle" font-size="13" fill="#15803d">đã nhận hàng hoàn</text>
  <text x="730" y="506" text-anchor="middle" font-size="12.5" fill="#475569">(hoàn tồn 1 lần)</text>
</svg>
</body></html>`;
}

// ============================================================
// HÌNH 2.23: Biểu đồ trạng thái thanh toán (cập nhật quá hạn QR 15p -> failed)
// ============================================================
function htmlFig223() {
  return `<!DOCTYPE html><html><head><meta charset="utf-8"><style>${COMMON_CSS}</style></head><body>
<svg xmlns="http://www.w3.org/2000/svg" width="1500" height="520" viewBox="0 0 1500 520">
  <defs>
    <marker id="arr" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 1 1 L 10 6 L 1 11 z" fill="#1e293b"/>
    </marker>
    <marker id="arrRed" viewBox="0 0 12 12" refX="10" refY="6" markerWidth="10" markerHeight="10" orient="auto">
      <path d="M 1 1 L 10 6 L 1 11 z" fill="#b91c1c"/>
    </marker>
  </defs>
  <rect x="0" y="0" width="1500" height="520" fill="#ffffff"/>
  <text x="750" y="42" text-anchor="middle" font-size="25" font-weight="700" fill="#0f172a">Hình 2.23: Biểu đồ trạng thái thanh toán (PaymentStatus)</text>

  <!-- Start -->
  <circle cx="55" cy="245" r="14" fill="#0f172a"/>
  <path d="M 69 245 H 125 V 150 H 235" stroke="#1e293b" stroke-width="2.2" fill="none" marker-end="url(#arr)"/>
  <path d="M 125 245 V 360 H 235" stroke="#1e293b" stroke-width="2.2" fill="none" marker-end="url(#arr)"/>
  <text x="132" y="138" font-size="14" font-weight="600">Chọn VietQR</text>
  <text x="132" y="348" font-size="14" font-weight="600">Chọn COD</text>

  <!-- pending (QR) -->
  <rect x="242" y="105" width="260" height="90" rx="14" fill="#fefce8" stroke="#b45309" stroke-width="2.2"/>
  <text x="372" y="143" text-anchor="middle" font-size="18" font-weight="700">Chờ thanh toán QR</text>
  <text x="372" y="169" text-anchor="middle" font-size="14" fill="#475569">(pending · hạn 15 phút)</text>

  <!-- Self loop on mismatch -->
  <path d="M 330 105 C 330 62, 425 62, 425 99" stroke="#64748b" stroke-width="1.8" fill="none" marker-end="url(#arr)"/>
  <text x="378" y="68" text-anchor="middle" font-size="13" fill="#475569">Webhook sai mã / sai tiền (ghi matched=false)</text>

  <!-- cod_pending -->
  <rect x="242" y="315" width="260" height="90" rx="14" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2.2"/>
  <text x="372" y="353" text-anchor="middle" font-size="18" font-weight="700">Chờ thu tiền mặt COD</text>
  <text x="372" y="379" text-anchor="middle" font-size="14" fill="#475569">(cod_pending)</text>

  <!-- paid -->
  <rect x="850" y="195" width="265" height="95" rx="14" fill="#dcfce7" stroke="#15803d" stroke-width="2.4"/>
  <text x="982" y="234" text-anchor="middle" font-size="18.5" font-weight="700" fill="#166534">Đã thanh toán</text>
  <text x="982" y="260" text-anchor="middle" font-size="14" fill="#166534">(paid · ghi paidAt)</text>

  <!-- failed -->
  <rect x="850" y="365" width="265" height="90" rx="14" fill="#fef2f2" stroke="#b91c1c" stroke-width="2.2"/>
  <text x="982" y="402" text-anchor="middle" font-size="18" font-weight="700" fill="#991b1b">Thất bại / Hết hạn QR</text>
  <text x="982" y="428" text-anchor="middle" font-size="14" fill="#7f1d1d">(failed · tự hủy &amp; hoàn tồn)</text>

  <!-- refunded (dashed/future) -->
  <rect x="1220" y="195" width="240" height="95" rx="14" fill="#f8fafc" stroke="#64748b" stroke-width="2" stroke-dasharray="6 4"/>
  <text x="1340" y="232" text-anchor="middle" font-size="17" font-weight="700" fill="#475569">Đã hoàn tiền</text>
  <text x="1340" y="256" text-anchor="middle" font-size="13.5" fill="#64748b">(refunded · định nghĩa sẵn,</text>
  <text x="1340" y="274" text-anchor="middle" font-size="13.5" fill="#64748b">chưa tự động hóa)</text>

  <!-- Transitions -->
  <path d="M 502 145 H 660 V 225 H 842" stroke="#15803d" stroke-width="2.2" fill="none" marker-end="url(#arr)"/>
  <text x="690" y="122" text-anchor="middle" font-size="13.5" font-weight="600" fill="#166534">Webhook SePay/PayOS hợp lệ</text>
  <text x="690" y="140" text-anchor="middle" font-size="12.5" fill="#475569">(đúng chữ ký, mã đơn &amp; số tiền)</text>

  <path d="M 502 175 H 580 V 412 H 842" stroke="#b91c1c" stroke-width="2.2" fill="none" marker-end="url(#arrRed)"/>
  <text x="712" y="402" text-anchor="middle" font-size="13.5" font-weight="600" fill="#991b1b">Quá hạn 15 phút chưa thanh toán</text>
  <text x="712" y="432" text-anchor="middle" font-size="12.5" fill="#7f1d1d">(expireOverdueQrOrders)</text>

  <path d="M 502 360 H 670 V 262 H 842" stroke="#1d4ed8" stroke-width="2.2" fill="none" marker-end="url(#arr)"/>
  <rect x="684" y="274" width="152" height="38" fill="#ffffff" rx="4"/>
  <text x="760" y="290" text-anchor="middle" font-size="13" font-weight="600" fill="#1d4ed8">Ghi nhận thu COD</text>
  <text x="760" y="307" text-anchor="middle" font-size="12.5" fill="#475569">(chỉ khi Hoàn tất)</text>

  <line x1="1115" y1="242" x2="1212" y2="242" stroke="#64748b" stroke-width="1.8" stroke-dasharray="6 4" marker-end="url(#arr)"/>
</svg>
</body></html>`;
}

async function renderHtmlToPng(cdp, html, width, height, filename) {
  const htmlPath = join(OUT_DIR, filename.replace(/\.png$/, ".html"));
  writeFileSync(htmlPath, html, "utf8");
  await cdp.send("Emulation.setDeviceMetricsOverride", {
    width,
    height,
    deviceScaleFactor: 2,
    mobile: false
  });
  const fileUrl = "file:///" + htmlPath.replace(/\\/g, "/");
  await cdp.send("Page.navigate", { url: fileUrl });
  await sleep(600);
  const { data } = await cdp.send("Page.captureScreenshot", {
    format: "png",
    clip: { x: 0, y: 0, width, height, scale: 1 }
  });
  const pngPath = join(OUT_DIR, filename);
  writeFileSync(pngPath, Buffer.from(data, "base64"));
  console.log(`Rendered ${pngPath} (${width * 2}x${height * 2})`);
}

async function main() {
  const userDataDir = join(process.cwd(), "docs", "do-an-LSOUL", "inspect", "edge-diag-" + Date.now());
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    EDGE_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      "--disable-gpu",
      "--no-first-run",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  let wsUrl = "";
  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page");
        if (page?.webSocketDebuggerUrl) { wsUrl = page.webSocketDebuggerUrl; break; }
      }
    } catch { /* wait */ }
    await sleep(300);
  }
  if (!wsUrl) { proc.kill(); throw new Error("Edge CDP failed to start"); }

  const ws = new WebSocket(wsUrl);
  let id = 0;
  const pending = new Map();
  await new Promise((res, rej) => {
    ws.addEventListener("open", res, { once: true });
    ws.addEventListener("error", rej, { once: true });
  });
  ws.addEventListener("message", (ev) => {
    const m = JSON.parse(String(ev.data));
    if (m.id && pending.has(m.id)) {
      const { resolve, reject } = pending.get(m.id);
      pending.delete(m.id);
      if (m.error) reject(new Error(m.error.message));
      else resolve(m.result);
    }
  });
  const cdp = {
    send(method, params = {}) {
      const cid = ++id;
      return new Promise((resolve, reject) => {
        pending.set(cid, { resolve, reject });
        ws.send(JSON.stringify({ id: cid, method, params }));
      });
    }
  };

  try {
    await cdp.send("Page.enable");
    await renderHtmlToPng(cdp, htmlFig23(), 1600, 2050, "fig2-3-usecase.png");
    await renderHtmlToPng(cdp, htmlFig225(), 1750, 1320, "fig2-25-erd-commerce.png");
    await renderHtmlToPng(cdp, htmlFig226(), 1750, 1100, "fig2-26-erd-ai.png");
    await renderHtmlToPng(cdp, htmlFig222(), 1500, 620, "fig2-22-state-order.png");
    await renderHtmlToPng(cdp, htmlFig223(), 1500, 520, "fig2-23-state-payment.png");
  } finally {
    ws.close();
    proc.kill();
  }
}

main().catch((e) => { console.error(e); process.exit(1); });
