import asyncio
import logging
import math
import os
import re
import uuid
from contextlib import suppress
from datetime import datetime, timezone, timedelta
from pathlib import Path
from typing import List, Optional

import bcrypt
import jwt
from dotenv import load_dotenv
from fastapi import FastAPI, APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, Response
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

import storage  # noqa: E402

client = AsyncIOMotorClient(os.environ['MONGO_URL'])
db = client[os.environ['DB_NAME']]
JWT_SECRET = os.environ['JWT_SECRET']
APP_NAME = os.environ['APP_NAME']
logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(name)s - %(levelname)s - %(message)s')

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("username", ASCENDING)], name="username", unique=True)],
    "products": [IndexModel([("id", ASCENDING)], name="id", unique=True),
                 IndexModel([("category", ASCENDING)], name="category"),
                 IndexModel([("last_restock_at", DESCENDING)], name="restock")],
    "stock": [IndexModel([("id", ASCENDING)], name="id", unique=True),
              IndexModel([("product_id", ASCENDING), ("status", ASCENDING), ("created_at", ASCENDING), ("seq", ASCENDING)], name="pick")],
    "orders": [IndexModel([("id", ASCENDING)], name="id", unique=True),
               IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
               IndexModel([("created_at", DESCENDING)], name="created")],
    "topups": [IndexModel([("id", ASCENDING)], name="id", unique=True),
               IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
               IndexModel([("status", ASCENDING), ("created_at", DESCENDING)], name="status_created")],
    "files": [IndexModel([("id", ASCENDING)], name="id", unique=True)],
}

CATEGORIES = [
    {"id": "game_id", "name_th": "ไอดีเกม", "name_en": "Game IDs"},
    {"id": "game_items", "name_th": "ไอเทมเกม", "name_en": "Game Items"},
    {"id": "premium_app", "name_th": "แอปพรีเมียม", "name_en": "Premium Apps"},
    {"id": "game_topup", "name_th": "เติมเกม", "name_en": "Game Top-up"},
    {"id": "gift_card", "name_th": "โค้ด/บัตรของขวัญ", "name_en": "Codes & Gift Cards"},
]
CATEGORY_IDS = {c["id"] for c in CATEGORIES}
DEFAULT_FAQ = [
    {"q": "เติมเงินอย่างไร?", "a": "โอนเข้าบัญชีกรุงไทยหรือสแกน PromptPay แล้วแนบสลิปที่หน้าเติมเงิน หรือส่งลิงก์ซองของขวัญ TrueMoney"},
    {"q": "อนุมัติยอดเงินนานแค่ไหน?", "a": "แอดมินตรวจสอบและอนุมัติโดยปกติภายใน 5-30 นาทีในเวลาทำการ"},
    {"q": "รับสินค้าอย่างไร?", "a": "หลังกดซื้อ ระบบจะแสดงโค้ดหรือข้อมูลบัญชีทันที และดูซ้ำได้ที่หน้าบัญชีของฉัน > ประวัติการซื้อ"},
    {"q": "ติดต่อร้านได้ทางไหน?", "a": "ติดต่อแอดมินผ่านช่องทางที่ร้านแจ้งไว้ พร้อมแจ้ง Username และเลขออเดอร์"},
]
MAX_IMAGE = 8 * 1024 * 1024

app = FastAPI()
api = APIRouter(prefix="/api")
bearer = HTTPBearer(auto_error=False)


def now() -> str:
    return datetime.now(timezone.utc).isoformat()


def new_id() -> str:
    return str(uuid.uuid4())


# ---------- auth helpers
def hash_pw(p: str) -> str:
    return bcrypt.hashpw(p.encode(), bcrypt.gensalt()).decode()


def check_pw(p: str, h: str) -> bool:
    return bcrypt.checkpw(p.encode(), h.encode())


def make_token(uid: str) -> str:
    return jwt.encode({"sub": uid, "exp": datetime.now(timezone.utc) + timedelta(days=30)}, JWT_SECRET, algorithm="HS256")


def rank_of(u: dict) -> str:
    if u.get("is_owner"):
        return "owner"
    return "admin" if u.get("role") == "admin" else "member"


def public_user(u: dict) -> dict:
    d = {k: u.get(k) for k in ("id", "username", "role", "balance", "created_at")}
    d["is_owner"] = bool(u.get("is_owner"))
    d["rank"] = rank_of(u)
    return d


async def current_user(cred: Optional[HTTPAuthorizationCredentials] = Depends(bearer)) -> dict:
    if not cred:
        raise HTTPException(401, "กรุณาเข้าสู่ระบบ")
    try:
        uid = jwt.decode(cred.credentials, JWT_SECRET, algorithms=["HS256"])["sub"]
    except jwt.PyJWTError:
        raise HTTPException(401, "เซสชันหมดอายุ กรุณาเข้าสู่ระบบใหม่")
    u = await db.users.find_one({"id": uid}, {"_id": 0})
    if not u:
        raise HTTPException(401, "ไม่พบผู้ใช้")
    return u


async def admin_user(u: dict = Depends(current_user)) -> dict:
    if u.get("role") != "admin":
        raise HTTPException(403, "เฉพาะแอดมินเท่านั้น")
    return u


async def owner_user(u: dict = Depends(current_user)) -> dict:
    if not u.get("is_owner"):
        raise HTTPException(403, "เฉพาะเจ้าของระบบ (Owner) เท่านั้น")
    return u


# ---------- models
class RegisterIn(BaseModel):
    username: str
    password: str
    confirm_password: str


class LoginIn(BaseModel):
    username: str
    password: str


class ChangePwIn(BaseModel):
    current_password: str
    new_password: str


class ProductIn(BaseModel):
    name: str
    description: str = ""
    category: str
    price: float
    image: str = ""
    featured: bool = False
    active: bool = True


class StockIn(BaseModel):
    items: str


class OrderIn(BaseModel):
    product_id: str
    quantity: int = Field(1, ge=1, le=100)


class DecisionIn(BaseModel):
    note: str = ""
    amount: Optional[float] = None


class BalanceIn(BaseModel):
    amount: float


class TransferIn(BaseModel):
    target_user_id: str
    current_password: str


class RoleIn(BaseModel):
    role: str


class FaqItem(BaseModel):
    q: str
    a: str


class SettingsIn(BaseModel):
    faq: List[FaqItem]


# ---------- auth routes
@api.post("/auth/register")
async def register(body: RegisterIn):
    uname = body.username.strip().lower()
    if not re.fullmatch(r"[a-z0-9_.@\-]{3,40}", uname):
        raise HTTPException(400, "Username ต้องยาว 3-40 ตัว ใช้ได้เฉพาะ a-z 0-9 _ . - @")
    if len(body.password) < 6:
        raise HTTPException(400, "รหัสผ่านต้องยาวอย่างน้อย 6 ตัวอักษร")
    if body.password != body.confirm_password:
        raise HTTPException(400, "รหัสผ่านไม่ตรงกัน")
    if await db.users.find_one({"username": uname}):
        raise HTTPException(400, "Username นี้ถูกใช้งานแล้ว")
    u = {"id": new_id(), "username": uname, "password_hash": hash_pw(body.password), "role": "user", "is_owner": False,
         "balance": 0.0, "created_at": now()}
    try:
        await db.users.insert_one(u)
    except Exception:
        raise HTTPException(400, "Username นี้ถูกใช้งานแล้ว")
    return {"token": make_token(u["id"]), "user": public_user(u)}


@api.post("/auth/login")
async def login(body: LoginIn):
    u = await db.users.find_one({"username": body.username.strip().lower()}, {"_id": 0})
    if not u or not check_pw(body.password, u["password_hash"]):
        raise HTTPException(401, "Username หรือรหัสผ่านไม่ถูกต้อง")
    return {"token": make_token(u["id"]), "user": public_user(u)}


@api.get("/auth/me")
async def me(u: dict = Depends(current_user)):
    return public_user(u)


@api.post("/auth/change-password")
async def change_password(body: ChangePwIn, u: dict = Depends(current_user)):
    if not check_pw(body.current_password, u["password_hash"]):
        raise HTTPException(400, "รหัสผ่านปัจจุบันไม่ถูกต้อง")
    if len(body.new_password) < 6:
        raise HTTPException(400, "รหัสผ่านใหม่ต้องยาวอย่างน้อย 6 ตัวอักษร")
    await db.users.update_one({"id": u["id"]}, {"$set": {"password_hash": hash_pw(body.new_password)}})
    return {"ok": True}


# ---------- catalog
async def with_stock(products: list) -> list:
    if not products:
        return products
    ids = [p["id"] for p in products]
    counts = {d["_id"]: d["n"] async for d in db.stock.aggregate([
        {"$match": {"product_id": {"$in": ids}, "status": "available"}},
        {"$group": {"_id": "$product_id", "n": {"$sum": 1}}}])}
    for p in products:
        p["stock"] = counts.get(p["id"], 0)
    return products


@api.get("/categories")
async def categories():
    return CATEGORIES


@api.get("/products")
async def list_products(category: Optional[str] = None, q: Optional[str] = None):
    f = {"active": True}
    if category:
        f["category"] = category
    if q:
        f["name"] = {"$regex": re.escape(q.strip()), "$options": "i"}
    items = await db.products.find(f, {"_id": 0}).sort([("featured", -1), ("created_at", -1)]).to_list(500)
    return await with_stock(items)


@api.get("/products/{pid}")
async def get_product(pid: str):
    p = await db.products.find_one({"id": pid, "active": True}, {"_id": 0})
    if not p:
        raise HTTPException(404, "ไม่พบสินค้า")
    return (await with_stock([p]))[0]


def mask(name: str) -> str:
    return (name or "")[:2] + "***"


@api.get("/recent-orders")
async def recent_orders():
    items = await db.orders.aggregate([
        {"$sort": {"created_at": -1}}, {"$limit": 50},
        {"$lookup": {"from": "products", "localField": "product_id", "foreignField": "id", "as": "p"}},
        {"$match": {"p.active": True}}, {"$limit": 10},
        {"$project": {"_id": 0, "username": 1, "product_name": 1, "quantity": 1, "created_at": 1}}]).to_list(10)
    return [{"buyer": mask(o["username"]), "product_name": o["product_name"], "quantity": o["quantity"], "created_at": o["created_at"]} for o in items]


@api.get("/recent-restocks")
async def recent_restocks():
    items = await db.products.find({"active": True, "last_restock_at": {"$ne": None}}, {"_id": 0}).sort("last_restock_at", -1).to_list(8)
    return await with_stock(items)


async def get_settings_doc() -> dict:
    s = await db.settings.find_one({"id": "store"}, {"_id": 0})
    return s or {"id": "store", "faq": DEFAULT_FAQ, "qr_file_id": None}


@api.get("/settings")
async def public_settings():
    s = await get_settings_doc()
    return {"faq": s.get("faq", DEFAULT_FAQ),
            "promptpay_qr": f"/api/files/{s['qr_file_id']}" if s.get("qr_file_id") else None,
            "bank": {"name": "กรุงไทย", "number": "662-1-74656-3", "account_name": "ผกามาศ โท้จันทึก"}}


# ---------- files
async def save_image(f: UploadFile, owner: str, private: bool) -> dict:
    if not (f.content_type or "").startswith("image/"):
        raise HTTPException(400, "รองรับเฉพาะไฟล์รูปภาพเท่านั้น")
    data = await f.read()
    if not data or len(data) > MAX_IMAGE:
        raise HTTPException(400, "ไฟล์รูปต้องไม่ว่างและไม่เกิน 8MB")
    ext = (f.filename or "img").rsplit(".", 1)[-1].lower()[:5] if "." in (f.filename or "") else "img"
    path = f"{APP_NAME}/{'private' if private else 'public'}/{owner}/{uuid.uuid4()}.{ext}"
    try:
        res = await asyncio.to_thread(storage.put_object, path, data, f.content_type)
    except Exception as e:
        logger.error("upload failed: %s", e)
        raise HTTPException(502, "อัปโหลดไฟล์ไม่สำเร็จ กรุณาลองใหม่")
    doc = {"id": new_id(), "storage_path": res["path"], "content_type": f.content_type, "private": private,
           "owner": owner, "is_deleted": False, "created_at": now()}
    await db.files.insert_one(doc)
    doc.pop("_id", None)
    return doc


async def file_response(file_id: str) -> Response:
    rec = await db.files.find_one({"id": file_id, "is_deleted": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "ไม่พบไฟล์")
    data = await asyncio.to_thread(storage.get_object, rec["storage_path"])
    return Response(content=data, media_type=rec["content_type"])


@api.get("/files/{file_id}")
async def public_file(file_id: str):
    rec = await db.files.find_one({"id": file_id, "private": False}, {"_id": 0})
    if not rec:
        raise HTTPException(404, "ไม่พบไฟล์")
    return await file_response(file_id)


@api.post("/admin/upload")
async def admin_upload(file: UploadFile = File(...), a: dict = Depends(admin_user)):
    doc = await save_image(file, "admin", private=False)
    return {"id": doc["id"], "url": f"/api/files/{doc['id']}"}


# ---------- topups
def parse_amount(raw: Optional[str]) -> Optional[float]:
    if raw is None or str(raw).strip() == "":
        return None
    try:
        v = float(raw)
    except ValueError:
        raise HTTPException(400, "ยอดเงินไม่ถูกต้อง")
    if not math.isfinite(v) or v < 10 or v > 1_000_000:
        raise HTTPException(400, "ยอดเงินต้องเป็นตัวเลขตั้งแต่ 10 บาทขึ้นไป")
    return round(v, 2)


@api.post("/topups")
async def create_topup(amount: Optional[str] = Form(None), truemoney_link: Optional[str] = Form(None),
                       slip: Optional[UploadFile] = File(None), u: dict = Depends(current_user)):
    amt = parse_amount(amount)
    link = (truemoney_link or "").strip()
    has_slip = slip is not None and bool(slip.filename)
    if not has_slip and not link:
        raise HTTPException(400, "กรุณาแนบสลิปหรือวางลิงก์ซอง TrueMoney")
    if link and not re.match(r"^https://gift\.truemoney\.com/campaign/?\?v=[A-Za-z0-9]+", link):
        raise HTTPException(400, "ลิงก์ซอง TrueMoney ไม่ถูกต้อง")
    slip_id = (await save_image(slip, u["id"], private=True))["id"] if has_slip else None
    t = {"id": new_id(), "user_id": u["id"], "username": u["username"], "method": "slip" if has_slip else "truemoney",
         "amount": amt, "slip_file_id": slip_id, "truemoney_link": link or None, "status": "pending",
         "note": "", "created_at": now(), "decided_at": None}
    await db.topups.insert_one(t)
    t.pop("_id", None)
    return t


@api.get("/topups/me")
async def my_topups(u: dict = Depends(current_user)):
    return await db.topups.find({"user_id": u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(200)


@api.get("/topups/{tid}/slip")
async def topup_slip(tid: str, u: dict = Depends(current_user)):
    t = await db.topups.find_one({"id": tid}, {"_id": 0})
    if not t or (t["user_id"] != u["id"] and u.get("role") != "admin"):
        raise HTTPException(404, "ไม่พบสลิป")
    if not t.get("slip_file_id"):
        raise HTTPException(404, "รายการนี้ไม่มีสลิป")
    return await file_response(t["slip_file_id"])


@api.get("/admin/topups")
async def admin_topups(status: Optional[str] = None, a: dict = Depends(admin_user)):
    f = {"status": status} if status else {}
    return await db.topups.find(f, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.post("/admin/topups/{tid}/approve")
async def approve_topup(tid: str, body: DecisionIn, a: dict = Depends(admin_user)):
    t = await db.topups.find_one({"id": tid}, {"_id": 0})
    if not t:
        raise HTTPException(404, "ไม่พบรายการ")
    if t["status"] != "pending":
        raise HTTPException(400, "รายการนี้ถูกดำเนินการไปแล้ว")
    amt = body.amount if body.amount is not None else t.get("amount")
    if amt is None or not math.isfinite(amt) or amt <= 0:
        raise HTTPException(400, "กรุณาระบุยอดเงินที่จะเข้ากระเป๋า")
    amt = round(float(amt), 2)
    done = await db.topups.find_one_and_update(
        {"id": tid, "status": "pending"},
        {"$set": {"status": "approved", "amount": amt, "note": body.note, "decided_at": now(), "decided_by": a["username"]}},
        projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not done:
        raise HTTPException(400, "รายการนี้ถูกดำเนินการไปแล้ว")
    await db.users.update_one({"id": t["user_id"]}, {"$inc": {"balance": amt}})
    return done


@api.post("/admin/topups/{tid}/reject")
async def reject_topup(tid: str, body: DecisionIn, a: dict = Depends(admin_user)):
    done = await db.topups.find_one_and_update(
        {"id": tid, "status": "pending"},
        {"$set": {"status": "rejected", "note": body.note, "decided_at": now(), "decided_by": a["username"]}},
        projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not done:
        raise HTTPException(400, "ไม่พบรายการ หรือรายการถูกดำเนินการไปแล้ว")
    return done


# ---------- orders
@api.post("/orders")
async def create_order(body: OrderIn, u: dict = Depends(current_user)):
    p = await db.products.find_one({"id": body.product_id, "active": True}, {"_id": 0})
    if not p:
        raise HTTPException(404, "ไม่พบสินค้า")
    avail = await db.stock.count_documents({"product_id": p["id"], "status": "available"})
    if avail < body.quantity:
        raise HTTPException(400, f"สต็อกไม่เพียงพอ (เหลือ {avail} ชิ้น)")
    total = round(p["price"] * body.quantity, 2)
    paid = await db.users.find_one_and_update({"id": u["id"], "balance": {"$gte": total}}, {"$inc": {"balance": -total}},
                                              projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not paid:
        raise HTTPException(400, "ยอดเงินในกระเป๋าไม่เพียงพอ กรุณาเติมเงิน")
    order_id = new_id()
    claimed = []
    for _ in range(body.quantity):
        s = await db.stock.find_one_and_update(
            {"product_id": p["id"], "status": "available"},
            {"$set": {"status": "sold", "order_id": order_id, "sold_at": now()}},
            sort=[("created_at", 1), ("seq", 1)], projection={"_id": 0})
        if not s:
            break
        claimed.append(s)
    if len(claimed) < body.quantity:
        if claimed:
            await db.stock.update_many({"id": {"$in": [s["id"] for s in claimed]}},
                                       {"$set": {"status": "available", "order_id": None, "sold_at": None}})
        await db.users.update_one({"id": u["id"]}, {"$inc": {"balance": total}})
        raise HTTPException(400, "สต็อกไม่เพียงพอ กรุณาลองใหม่")
    order = {"id": order_id, "user_id": u["id"], "username": u["username"], "product_id": p["id"], "product_name": p["name"],
             "category": p["category"], "quantity": body.quantity, "unit_price": p["price"], "total": total,
             "items": [s["code"] for s in claimed], "created_at": now()}
    await db.orders.insert_one(order)
    order.pop("_id", None)
    return {"order": order, "balance": round(paid["balance"], 2)}


@api.get("/orders/me")
async def my_orders(u: dict = Depends(current_user)):
    return await db.orders.find({"user_id": u["id"]}, {"_id": 0}).sort("created_at", -1).to_list(500)


@api.get("/admin/orders")
async def admin_orders(a: dict = Depends(admin_user)):
    return await db.orders.find({}, {"_id": 0}).sort("created_at", -1).to_list(1000)


# ---------- admin products & stock
def validate_product(body: ProductIn) -> dict:
    if body.category not in CATEGORY_IDS:
        raise HTTPException(400, "หมวดหมู่ไม่ถูกต้อง")
    if not body.name.strip():
        raise HTTPException(400, "กรุณาระบุชื่อสินค้า")
    if not math.isfinite(body.price) or body.price < 0:
        raise HTTPException(400, "ราคาไม่ถูกต้อง")
    d = body.model_dump()
    d["name"] = d["name"].strip()
    return d


@api.get("/admin/products")
async def admin_products(a: dict = Depends(admin_user)):
    items = await db.products.find({"deleted": {"$ne": True}}, {"_id": 0}).sort("created_at", -1).to_list(1000)
    return await with_stock(items)


@api.post("/admin/products")
async def create_product(body: ProductIn, a: dict = Depends(admin_user)):
    p = {"id": new_id(), **validate_product(body), "created_at": now(), "last_restock_at": None}
    await db.products.insert_one(p)
    p.pop("_id", None)
    p["stock"] = 0
    return p


@api.put("/admin/products/{pid}")
async def update_product(pid: str, body: ProductIn, a: dict = Depends(admin_user)):
    p = await db.products.find_one_and_update({"id": pid, "deleted": {"$ne": True}}, {"$set": validate_product(body)},
                                              projection={"_id": 0}, return_document=ReturnDocument.AFTER)
    if not p:
        raise HTTPException(404, "ไม่พบสินค้า")
    return (await with_stock([p]))[0]


@api.delete("/admin/products/{pid}")
async def delete_product(pid: str, a: dict = Depends(admin_user)):
    r = await db.products.update_one({"id": pid, "deleted": {"$ne": True}}, {"$set": {"deleted": True, "active": False, "deleted_at": now()}})
    if not r.matched_count:
        raise HTTPException(404, "ไม่พบสินค้า")
    await db.stock.update_many({"product_id": pid, "status": "available"}, {"$set": {"status": "removed"}})
    return {"ok": True}


@api.get("/admin/products/{pid}/stock")
async def list_stock(pid: str, a: dict = Depends(admin_user)):
    return await db.stock.find({"product_id": pid}, {"_id": 0}).sort([("created_at", -1), ("seq", 1)]).to_list(5000)


@api.post("/admin/products/{pid}/stock")
async def add_stock(pid: str, body: StockIn, a: dict = Depends(admin_user)):
    if not await db.products.find_one({"id": pid, "deleted": {"$ne": True}}):
        raise HTTPException(404, "ไม่พบสินค้า")
    lines = [ln.strip() for ln in body.items.splitlines() if ln.strip()]
    if not lines:
        raise HTTPException(400, "กรุณาใส่สต็อกอย่างน้อย 1 รายการ")
    ts = now()
    await db.stock.insert_many([{"id": new_id(), "product_id": pid, "code": c, "status": "available", "seq": i,
                                 "order_id": None, "created_at": ts, "sold_at": None} for i, c in enumerate(lines)])
    await db.products.update_one({"id": pid}, {"$set": {"last_restock_at": ts}})
    return {"added": len(lines)}


@api.delete("/admin/stock/{sid}")
async def delete_stock(sid: str, a: dict = Depends(admin_user)):
    s = await db.stock.find_one({"id": sid}, {"_id": 0})
    if not s:
        raise HTTPException(404, "ไม่พบสต็อก")
    if s["status"] != "available":
        raise HTTPException(400, "ลบได้เฉพาะสต็อกที่ยังไม่ขาย")
    await db.stock.delete_one({"id": sid, "status": "available"})
    return {"ok": True}


# ---------- admin users
@api.get("/admin/users")
async def admin_users(a: dict = Depends(admin_user)):
    users = await db.users.find({}, {"_id": 0, "password_hash": 0}).sort("created_at", -1).to_list(5000)
    return [{**x, "is_owner": bool(x.get("is_owner")), "rank": rank_of(x)} for x in users]


@api.post("/admin/users/{uid}/balance")
async def adjust_balance(uid: str, body: BalanceIn, a: dict = Depends(admin_user)):
    if not math.isfinite(body.amount) or body.amount == 0:
        raise HTTPException(400, "ยอดเงินไม่ถูกต้อง")
    amt = round(body.amount, 2)
    if uid != a["id"] and not a.get("is_owner") and await db.users.find_one({"id": uid, "is_owner": True}):
        raise HTTPException(403, "แอดมินไม่สามารถแก้ไขบัญชีของ Owner ได้")
    f = {"id": uid}
    if amt < 0:
        f["balance"] = {"$gte": -amt}
    u = await db.users.find_one_and_update(f, {"$inc": {"balance": amt}}, projection={"_id": 0, "password_hash": 0},
                                           return_document=ReturnDocument.AFTER)
    if not u:
        raise HTTPException(400, "ไม่พบผู้ใช้ หรือยอดเงินจะติดลบ")
    u["balance"] = round(u["balance"], 2)
    return u


@api.post("/admin/users/{uid}/role")
async def set_role(uid: str, body: RoleIn, o: dict = Depends(owner_user)):
    if body.role == "owner":
        raise HTTPException(400, "ใช้เมนูโอนสิทธิ์ Owner เพื่อเปลี่ยนเจ้าของระบบ")
    if body.role not in ("user", "admin"):
        raise HTTPException(400, "สิทธิ์ไม่ถูกต้อง")
    if uid == o["id"]:
        raise HTTPException(400, "ไม่สามารถเปลี่ยนสิทธิ์ของตัวเองได้")
    u = await db.users.find_one_and_update({"id": uid, "is_owner": {"$ne": True}}, {"$set": {"role": body.role}},
                                           projection={"_id": 0, "password_hash": 0}, return_document=ReturnDocument.AFTER)
    if not u:
        raise HTTPException(400, "ไม่พบผู้ใช้ หรือไม่สามารถแก้ไขสิทธิ์ของ Owner ได้")
    return {**u, "is_owner": False, "rank": rank_of(u)}


@api.post("/owner/transfer")
async def transfer_owner(body: TransferIn, o: dict = Depends(owner_user)):
    if not check_pw(body.current_password, o["password_hash"]):
        raise HTTPException(400, "รหัสผ่านปัจจุบันไม่ถูกต้อง")
    if body.target_user_id == o["id"]:
        raise HTTPException(400, "คุณเป็น Owner อยู่แล้ว")
    target = await db.users.find_one_and_update({"id": body.target_user_id}, {"$set": {"is_owner": True, "role": "admin"}},
                                                projection={"_id": 0, "password_hash": 0}, return_document=ReturnDocument.AFTER)
    if not target:
        raise HTTPException(404, "ไม่พบผู้ใช้ที่จะรับสิทธิ์ Owner")
    await db.users.update_many({"is_owner": True, "id": {"$ne": target["id"]}}, {"$set": {"is_owner": False, "role": "admin"}})
    logger.info("Owner transferred from %s to %s", o["username"], target["username"])
    return {"ok": True, "new_owner": public_user(target)}


# ---------- admin stats & settings
@api.get("/admin/stats")
async def admin_stats(a: dict = Depends(admin_user)):
    async def total(coll, match, field):
        r = await db[coll].aggregate([{"$match": match}, {"$group": {"_id": None, "s": {"$sum": f"${field}"}}}]).to_list(1)
        return round(r[0]["s"], 2) if r else 0
    return {
        "revenue": await total("orders", {}, "total"),
        "topup_total": await total("topups", {"status": "approved"}, "amount"),
        "orders": await db.orders.count_documents({}),
        "users": await db.users.count_documents({}),
        "products": await db.products.count_documents({"deleted": {"$ne": True}}),
        "stock_available": await db.stock.count_documents({"status": "available"}),
        "pending_topups": await db.topups.count_documents({"status": "pending"}),
        "recent_orders": await db.orders.find({}, {"_id": 0, "items": 0}).sort("created_at", -1).to_list(8),
    }


@api.put("/admin/settings")
async def update_settings(body: SettingsIn, a: dict = Depends(admin_user)):
    await db.settings.update_one({"id": "store"}, {"$set": {"faq": [f.model_dump() for f in body.faq]}}, upsert=True)
    return await public_settings()


@api.post("/admin/settings/qr")
async def upload_qr(file: UploadFile = File(...), a: dict = Depends(admin_user)):
    doc = await save_image(file, "admin", private=False)
    old = (await get_settings_doc()).get("qr_file_id")
    if old:
        await db.files.update_one({"id": old}, {"$set": {"is_deleted": True}})
    await db.settings.update_one({"id": "store"}, {"$set": {"qr_file_id": doc["id"]}, "$setOnInsert": {"faq": DEFAULT_FAQ}}, upsert=True)
    return await public_settings()


@api.delete("/admin/settings/qr")
async def remove_qr(a: dict = Depends(admin_user)):
    old = (await get_settings_doc()).get("qr_file_id")
    if old:
        await db.files.update_one({"id": old}, {"$set": {"is_deleted": True}})
    await db.settings.update_one({"id": "store"}, {"$set": {"qr_file_id": None}})
    return await public_settings()


app.include_router(api)
app.add_middleware(CORSMiddleware, allow_credentials=True, allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
                   allow_methods=["*"], allow_headers=["*"])


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logger.error("ensure_indexes(%s.%s): %s", collection, model.document["name"], exc)


async def seed_admin() -> None:
    uname = os.environ["ADMIN_USERNAME"].strip().lower()
    if not await db.users.find_one({"username": uname}):
        await db.users.insert_one({"id": new_id(), "username": uname, "password_hash": hash_pw(os.environ["ADMIN_PASSWORD"]),
                                   "role": "admin", "is_owner": False, "balance": 0.0, "created_at": now()})
    if not await db.users.find_one({"is_owner": True}):
        await db.users.update_one({"username": uname}, {"$set": {"is_owner": True, "role": "admin"}})


@app.on_event("startup")
async def startup():
    await seed_admin()
    app.state.index_task = asyncio.create_task(ensure_indexes())
    try:
        await asyncio.to_thread(storage.init_storage)
    except Exception as e:
        logger.error("Storage init failed: %s", e)


@app.on_event("shutdown")
async def shutdown():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
