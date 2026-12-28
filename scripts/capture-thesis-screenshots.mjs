import "dotenv/config";
import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync, readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import { getDb } from "../src/lib/server/db";
import { hashPassword } from "../src/lib/server/password";

const EDGE_PATH = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const BASE = "http://localhost:3000";
const OUT_DIR = join(process.cwd(), "docs", "do-an-LSOUL", "screenshots");
const PORT = process.argv.includes("--tryon-only") ? 9233 : 9232;
const ONLY_TRYON = process.argv.includes("--tryon-only");
const SKIP_TRYON = process.argv.includes("--skip-tryon");

mkdirSync(OUT_DIR, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

class CDPClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.id = 0;
    this.pending = new Map();
  }
  async connect() {
    await new Promise((resolve, reject) => {
      this.ws.addEventListener("open", resolve, { once: true });
      this.ws.addEventListener("error", reject, { once: true });
    });
    this.ws.addEventListener("message", (event) => {
      const msg = JSON.parse(String(event.data));
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        if (msg.error) reject(new Error(msg.error.message));
        else resolve(msg.result);
      }
    });
  }
  send(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }
  async eval(expression) {
    const res = await this.send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true
    });
    if (res.exceptionDetails) {
      throw new Error(res.exceptionDetails.text || JSON.stringify(res.exceptionDetails));
    }
    return res.result?.value;
  }
  async navigate(url) {
    await this.send("Page.navigate", { url });
    await sleep(1200);
    for (let i = 0; i < 30; i++) {
      const state = await this.eval("document.readyState").catch(() => "loading");
      if (state === "complete") break;
      await sleep(300);
    }
  }
  async waitUntil(jsPredicate, timeoutMs = 25000, label = "condition") {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try {
        const ok = await this.eval(jsPredicate);
        if (ok) return true;
      } catch { /* retry */ }
      await sleep(500);
    }
    console.warn(`Timeout waiting for ${label}`);
    return false;
  }
  async clickElement(selector) {
    const box = await this.eval(`(() => {
      const el = document.querySelector(${JSON.stringify(selector)});
      if (!el) return null;
      el.scrollIntoView({ block: 'center' });
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    })()`);
    if (!box) return false;
    await this.send("Input.dispatchMouseEvent", { type: "mousePressed", x: box.x, y: box.y, button: "left", clickCount: 1 });
    await this.send("Input.dispatchMouseEvent", { type: "mouseReleased", x: box.x, y: box.y, button: "left", clickCount: 1 });
    return true;
  }
  async typeInto(selector, text) {
    await this.clickElement(selector);
    await sleep(200);
    await this.send("Input.insertText", { text });
    await sleep(200);
  }
  async screenshot(filename, { fullPage = false } = {}) {
    await sleep(600);
    const params = { format: "png" };
    if (fullPage) {
      const metrics = await this.send("Page.getLayoutMetrics");
      const contentSize = metrics.cssContentSize || metrics.contentSize;
      params.clip = {
        x: 0,
        y: 0,
        width: Math.min(1440, Math.ceil(contentSize.width)),
        height: Math.min(2000, Math.ceil(contentSize.height)),
        scale: 1
      };
      params.captureBeyondViewport = true;
    }
    const { data } = await this.send("Page.captureScreenshot", params);
    const outPath = join(OUT_DIR, filename);
    writeFileSync(outPath, Buffer.from(data, "base64"));
    console.log(`Saved ${outPath}`);
  }
  close() {
    this.ws.close();
  }
}

async function launchEdge() {
  const userDataDir = join(process.cwd(), "docs", "do-an-LSOUL", "inspect", "edge-shot-" + Date.now());
  mkdirSync(userDataDir, { recursive: true });
  const proc = spawn(
    EDGE_PATH,
    [
      "--headless=new",
      `--remote-debugging-port=${PORT}`,
      `--user-data-dir=${userDataDir}`,
      "--window-size=1440,960",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "about:blank"
    ],
    { stdio: "ignore" }
  );

  for (let i = 0; i < 30; i++) {
    try {
      const res = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (res.ok) {
        const targets = await res.json();
        const page = targets.find((t) => t.type === "page");
        if (page?.webSocketDebuggerUrl) return { proc, wsUrl: page.webSocketDebuggerUrl };
      }
    } catch { /* wait */ }
    await sleep(400);
  }
  proc.kill();
  throw new Error("Edge CDP did not start in time");
}

async function main() {
  const db = getDb();
  if (!db) throw new Error("No DB");

  const suffix = Date.now().toString().slice(-6);
  const demoEmail = `shot.customer.${suffix}@lsoul.local`;
  const adminEmail = `shot.admin.${suffix}@lsoul.local`;
  const pass = "ShotPass@123";
  const createdOrderIds = [];
  const createdUserIds = [];

  const { proc, wsUrl } = await launchEdge();
  const cdp = new CDPClient(wsUrl);

  try {
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");
    await cdp.send("Emulation.setDeviceMetricsOverride", {
      width: 1440,
      height: 960,
      deviceScaleFactor: 2,
      mobile: false
    });

    const products = await db.product.findMany({
      where: { active: true, tryOnImage: { not: null } },
      include: { variants: { where: { active: true, stock: { gte: 2 } } } },
      take: 15
    });
    const dress = products.find((p) => p.category === "dress" && p.variants.length > 0) ?? products[0];
    const secondProd = products.find((p) => p.id !== dress.id && p.variants.length > 0) ?? products[1];

    const cust = await db.user.create({
      data: {
        email: demoEmail,
        passwordHash: hashPassword(pass),
        name: "Trịnh Thị Tiên Ngọc",
        phone: "0912345678",
        role: "customer",
        addresses: {
          create: {
            label: "Nhà riêng",
            recipientName: "Trịnh Thị Tiên Ngọc",
            phone: "0912345678",
            address: "Số 25 phố Tràng Tiền, Hoàn Kiếm",
            city: "Hà Nội",
            isDefault: true
          }
        },
        wishlist: {
          create: [{ productId: dress.id }, { productId: secondProd.id }]
        },
        cartItems: {
          create: [
            { productId: dress.id, size: dress.variants[0].size, quantity: 1 },
            { productId: secondProd.id, size: secondProd.variants[0].size, quantity: 1 }
          ]
        }
      }
    });
    const adm = await db.user.create({
      data: {
        email: adminEmail,
        passwordHash: hashPassword(pass),
        name: "Quản trị viên LSOUL",
        role: "admin"
      }
    });
    createdUserIds.push(cust.id, adm.id);

    // Log in customer via /login
    await cdp.navigate(`${BASE}/login`);
    await cdp.eval(`(async () => {
      await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: ${JSON.stringify(demoEmail)}, password: ${JSON.stringify(pass)} })
      });
    })()`);

    if (!ONLY_TRYON) {
      // 1. CART (/cart)
      await cdp.navigate(`${BASE}/cart`);
      await cdp.waitUntil(`document.body.innerText.includes(${JSON.stringify(dress.name)})`, 20000, "cart items");
      await cdp.screenshot("ch3-cart.png");

      // 2. CHECKOUT (/checkout)
      await cdp.navigate(`${BASE}/checkout`);
      await cdp.waitUntil(`document.body.innerText.includes('Tiếp tục thanh toán QR')`, 20000, "checkout loaded");
      await cdp.screenshot("ch3-checkout.png");

      // 3. VIETQR WAITING ROOM (submit checkout form -> QR code + 15-min countdown)
      await cdp.clickElement('button[type="submit"]');
      await cdp.waitUntil(`Boolean(document.querySelector('.qrWaitingSection img')) && document.body.innerText.includes('trước khi tự hủy')`, 25000, "VietQR waiting screen");
      await sleep(2000);
      await cdp.screenshot("ch3-qr-payment.png");

      const custOrders = await db.order.findMany({ where: { userId: cust.id }, select: { id: true } });
      for (const o of custOrders) createdOrderIds.push(o.id);

      // 4. AI CHAT ASSISTANT (/shop with live conversation + product cards + actions)
      await cdp.navigate(`${BASE}/shop`);
      await cdp.waitUntil(`document.body.innerText.includes('Bộ sưu tập LSOUL')`, 20000, "shop loaded");
      // Click the floating Stylist AI button
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('button')).find(b => /Stylist AI/i.test(b.textContent || ''));
        if (btn) btn.click();
      })()`);
      await cdp.waitUntil(`Boolean(document.querySelector('input[placeholder*="Ví dụ"], textarea[placeholder*="Ví dụ"]'))`, 10000, "chat opened");
      await cdp.typeInto('input[placeholder*="Ví dụ"], textarea[placeholder*="Ví dụ"]', "Phối giúp mình 1 bộ áo và chân váy đi tiệc tối sang trọng");
      // Click send button
      await cdp.eval(`(() => {
        const form = document.querySelector('input[placeholder*="Ví dụ"], textarea[placeholder*="Ví dụ"]')?.closest('form');
        const submitBtn = form?.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.click();
      })()`);
      await cdp.waitUntil(`document.querySelectorAll('[class*="chatCard"], [class*="chatProduct"], .chatProducts a, button[class*="action"]').length >= 2`, 30000, "chat AI reply + cards");
      await sleep(1500);
      await cdp.screenshot("ch3-chat-assistant.png");

      // 5. ADMIN DASHBOARD (/admin) & ADMIN ORDER DETAIL (/admin/orders/[id])
      await cdp.eval(`(async () => {
        await fetch('/api/auth/logout', { method: 'POST' });
        await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: ${JSON.stringify(adminEmail)}, password: ${JSON.stringify(pass)} })
        });
      })()`);
      await cdp.navigate(`${BASE}/admin`);
      await cdp.waitUntil(`!document.body.innerText.includes('Đang tải dữ liệu hệ thống quản trị') && document.body.innerText.includes('Tổng')`, 25000, "admin dashboard loaded");
      await sleep(1200);
      await cdp.screenshot("ch3-admin-dashboard.png");

      const demoOrderId = `LS${Date.now().toString().slice(-8)}AB`;
      await db.order.create({
        data: {
          id: demoOrderId,
          userId: cust.id,
          subtotal: dress.price,
          shipping: 0,
          discount: 0,
          total: dress.price,
          payment: "cod",
          paymentStatus: "cod_pending",
          status: "cancelled",
          stockRestocked: false,
          shippingCarrier: "Giao Hàng Nhanh (GHN)",
          trackingCode: "GHN88291042",
          customerName: "Trịnh Thị Tiên Ngọc",
          phone: "0912345678",
          address: "Số 25 phố Tràng Tiền, Hoàn Kiếm",
          city: "Hà Nội",
          note: "[Vận hành] Hủy đơn khi đang giao — chưa cộng lại tồn kho cho đến khi kho xác nhận đã nhận hàng hoàn.",
          items: {
            create: [{
              productId: dress.id,
              variantId: dress.variants[0].id,
              productName: dress.name,
              productImage: dress.image,
              productColor: dress.color,
              productPrice: dress.price,
              size: dress.variants[0].size,
              quantity: 1
            }]
          }
        }
      });
      createdOrderIds.push(demoOrderId);

      await cdp.navigate(`${BASE}/admin/orders/${demoOrderId}`);
      await cdp.waitUntil(`document.body.innerText.includes('Xác nhận đã nhận hàng hoàn')`, 25000, "admin order detail loaded");
      await sleep(1000);
      await cdp.screenshot("ch3-admin-order-detail.png");
    }

    if (!SKIP_TRYON) {
      // Log back in as customer if needed
      await cdp.navigate(`${BASE}/login`);
      await cdp.eval(`(async () => {
        await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: ${JSON.stringify(demoEmail)}, password: ${JSON.stringify(pass)} })
        });
      })()`);

      const demoModelPath = join(process.cwd(), "docs", "do-an-LSOUL", "inspect", "demo-model.jpg");
      if (!existsSync(demoModelPath)) throw new Error("Missing demo-model.jpg");
      const modelDataUri = `data:image/jpeg;base64,${readFileSync(demoModelPath).toString("base64")}`;

      await cdp.navigate(`${BASE}/try-on?product=${encodeURIComponent(dress.id)}`);
      await cdp.eval(`window.localStorage.setItem('lsoul_saved_tryon_model', ${JSON.stringify(modelDataUri)});`);
      await cdp.navigate(`${BASE}/try-on?product=${encodeURIComponent(dress.id)}`);
      await cdp.waitUntil(`document.body.innerText.includes('Quy định lưu trữ & bảo mật ảnh cá nhân') && Boolean(document.querySelector('img[alt="Ảnh người dùng"]'))`, 20000, "try-on loaded");

      // Click consent checkbox via real mouse click
      await cdp.clickElement('input[type="checkbox"]');
      await sleep(500);
      // Select Fashn engine so it uses live HuggingFace FASHN VTON (verified working!)
      await cdp.eval(`(() => {
        const btn = Array.from(document.querySelectorAll('.fittingEngineButtons button')).find(b => /Fashn/i.test(b.textContent || ''));
        if (btn) btn.click();
      })()`);
      await sleep(400);
      // Click Try-On button via real mouse click!
      const clicked = await cdp.clickElement('button.fittingRun');
      console.log("Clicked button.fittingRun:", clicked);

      for (let i = 0; i < 160; i++) {
        const state = await cdp.eval(`({
          hasResult: Boolean(document.querySelector('img[alt="Kết quả thử đồ LSOUL"]')),
          hasAssessment: Boolean(document.querySelector('.stylistOverall')),
          status: document.querySelector('.fittingStatus')?.textContent || ''
        })`);
        if (state.hasResult && state.hasAssessment) {
          console.log("LIVE TRY-ON + AI STYLIST COMPLETE!", state.status);
          break;
        }
        if (i % 15 === 0) console.log(`  try-on t=${i}s:`, JSON.stringify(state));
        await sleep(1000);
      }
      await sleep(1500);
      await cdp.screenshot("ch3-tryon-result.png", { fullPage: true });
    }

    console.log("SCREENSHOT RUN FINISHED!");
  } finally {
    cdp.close();
    proc.kill();
    if (createdOrderIds.length) {
      const ordersToClean = await db.order.findMany({
        where: { id: { in: createdOrderIds } },
        include: { items: true }
      });
      for (const ord of ordersToClean) {
        if (ord.status !== "cancelled" && !ord.stockRestocked) {
          for (const it of ord.items) {
            if (it.variantId) {
              await db.productVariant.updateMany({ where: { id: it.variantId }, data: { stock: { increment: it.quantity } } });
            }
            await db.product.updateMany({ where: { id: it.productId }, data: { stock: { increment: it.quantity } } });
          }
        }
      }
      await db.paymentTransaction.deleteMany({ where: { orderId: { in: createdOrderIds } } }).catch(() => undefined);
      await db.order.deleteMany({ where: { id: { in: createdOrderIds } } }).catch(() => undefined);
    }
    if (createdUserIds.length) {
      await db.tryOnSession.deleteMany({ where: { userId: { in: createdUserIds } } }).catch(() => undefined);
      await db.user.deleteMany({ where: { id: { in: createdUserIds } } }).catch(() => undefined);
    }
    await db.$disconnect();
  }
}

main().catch((err) => {
  console.error("SCREENSHOT_ERR:", err);
  process.exit(1);
});
