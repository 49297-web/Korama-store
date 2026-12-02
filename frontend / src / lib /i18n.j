import { createContext, useContext, useState } from "react";

const dict = {
  th: {
    home: "หน้าแรก", shop: "สินค้า", topup: "เติมเงิน", account: "บัญชีของฉัน", admin: "หลังบ้าน", login: "เข้าสู่ระบบ",
    register: "สมัครสมาชิก", logout: "ออกจากระบบ", all: "ทั้งหมด", search: "ค้นหาสินค้า...",
    heroTag: "KORAMA STORE · ส่งของทันทีหลังชำระ", heroTitle1: "ศึกแห่งโชคชะตา", heroTitle2: "ไอดีเกม & ไอเทมสุดพรีเมียม",
    heroSub: "ไอดีเกม ไอเทม และแอปพรีเมียม รับโค้ดหรือข้อมูลบัญชีทันทีหลังกดซื้อ ดูซ้ำได้ตลอดในประวัติการซื้อ",
    shopNow: "เลือกซื้อสินค้า", topupNow: "เติมเงินเข้าระบบ", categories: "หมวดหมู่สินค้า", products: "สินค้าทั้งหมด",
    noProducts: "ยังไม่มีสินค้าในขณะนี้", noProductsSub: "ร้านกำลังเตรียมสินค้า กลับมาใหม่เร็ว ๆ นี้",
    restock: "เติมสต็อกล่าสุด", recentOrders: "รายการสั่งซื้อล่าสุด", faq: "คำถามที่พบบ่อย", stock: "คงเหลือ", pcs: "ชิ้น",
    outOfStock: "สินค้าหมด", buy: "ซื้อทันที", quantity: "จำนวน", total: "ยอดรวม", balance: "ยอดเงิน", confirmBuy: "ยืนยันการซื้อ",
    bought: "ซื้อสำเร็จ! ข้อมูลสินค้าของคุณ", copy: "คัดลอก", copied: "คัดลอกแล้ว", noneYet: "ยังไม่มีรายการ",
    bought2: "ซื้อ", wallet: "กระเป๋าเงิน", topupHistory: "ประวัติเติมเงิน", orderHistory: "ประวัติการซื้อ",
    changePw: "เปลี่ยนรหัสผ่าน", pending: "รอตรวจสอบ", approved: "อนุมัติแล้ว", rejected: "ปฏิเสธ", loginToBuy: "เข้าสู่ระบบเพื่อซื้อ",
    username: "ชื่อผู้ใช้ (Username)", password: "รหัสผ่าน", confirmPw: "ยืนยันรหัสผ่าน", noAccount: "ยังไม่มีบัญชี?", haveAccount: "มีบัญชีแล้ว?",
    bankTransfer: "โอนผ่านธนาคาร", truemoney: "ซองของขวัญ TrueMoney", attachSlip: "แนบสลิป (ไฟล์รูปภาพ)",
    amountOpt: "ยอดที่โอน (ไม่บังคับ, ขั้นต่ำ 10 บาท)", submitTopup: "ส่งคำขอเติมเงิน", pasteLink: "วางลิงก์",
    tmSteps: ["เปิดแอป TrueMoney Wallet เลือก \"ส่งซองของขวัญ\"", "ใส่จำนวนเงิน แบ่งซอง 1 คน แล้วกดสร้างซอง", "คัดลอกลิงก์ซองมาวางที่ช่องด้านล่าง แล้วกดส่ง"],
    topupNote: "ทุกคำขอจะอยู่ในสถานะรอตรวจสอบ จนกว่าแอดมินจะอนุมัติ", back: "กลับ", details: "รายละเอียด",
  },
  en: {
    home: "Home", shop: "Shop", topup: "Top up", account: "My account", admin: "Admin", login: "Log in",
    register: "Sign up", logout: "Log out", all: "All", search: "Search products...",
    heroTag: "KORAMA STORE · Instant delivery", heroTitle1: "Clash of Destiny", heroTitle2: "Premium Game IDs & Items",
    heroSub: "Game IDs, items and premium apps. Get your code or account details instantly and view them anytime in your order history.",
    shopNow: "Shop now", topupNow: "Top up wallet", categories: "Categories", products: "All products",
    noProducts: "No products yet", noProductsSub: "The shop is preparing its stock. Check back soon.",
    restock: "Latest restocks", recentOrders: "Recent orders", faq: "FAQ", stock: "In stock", pcs: "pcs",
    outOfStock: "Sold out", buy: "Buy now", quantity: "Quantity", total: "Total", balance: "Balance", confirmBuy: "Confirm purchase",
    bought: "Purchase complete! Your items", copy: "Copy", copied: "Copied", noneYet: "Nothing yet",
    bought2: "bought", wallet: "Wallet", topupHistory: "Top-up history", orderHistory: "Order history",
    changePw: "Change password", pending: "Pending", approved: "Approved", rejected: "Rejected", loginToBuy: "Log in to buy",
    username: "Username", password: "Password", confirmPw: "Confirm password", noAccount: "No account yet?", haveAccount: "Have an account?",
    bankTransfer: "Bank transfer", truemoney: "TrueMoney gift link", attachSlip: "Attach slip (image file)",
    amountOpt: "Amount transferred (optional, min ฿10)", submitTopup: "Submit top-up", pasteLink: "Paste",
    tmSteps: ["Open TrueMoney Wallet and choose \"Send gift\"", "Enter the amount, split for 1 person, create the gift", "Copy the gift link, paste it below and submit"],
    topupNote: "Every request stays pending until an admin approves it", back: "Back", details: "Details",
  },
};

const LangCtx = createContext(null);

export function LangProvider({ children }) {
  const [lang, setLang] = useState(localStorage.getItem("korama_lang") || "th");
  const toggle = () => {
    const n = lang === "th" ? "en" : "th";
    localStorage.setItem("korama_lang", n);
    setLang(n);
  };
  const t = (k) => dict[lang][k] ?? k;
  return <LangCtx.Provider value={{ lang, toggle, t }}>{children}</LangCtx.Provider>;
}

export const useLang = () => useContext(LangCtx);
