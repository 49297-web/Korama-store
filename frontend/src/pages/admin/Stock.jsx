import { useCallback, useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Trash2 } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, fmtDate } from "@/lib/api";
import { AdminTitle } from "./AdminLayout";

export default function AdminStock() {
  const [params, setParams] = useSearchParams();
  const pid = params.get("product") || "";
  const [products, setProducts] = useState([]);
  const [stock, setStock] = useState([]);
  const [text, setText] = useState("");
  const [view, setView] = useState("available");

  const load = useCallback(() => {
    api.get("/admin/products").then((r) => setProducts(r.data));
    if (pid) api.get(`/admin/products/${pid}/stock`).then((r) => setStock(r.data)); else setStock([]);
  }, [pid]);
  useEffect(() => { load(); }, [load]);

  const add = async () => {
    try {
      const { data } = await api.post(`/admin/products/${pid}/stock`, { items: text });
      toast.success(`เพิ่มสต็อก ${data.added} รายการ`);
      setText("");
      load();
    } catch (e) { toast.error(errMsg(e)); }
  };
  const del = async (s) => {
    try { await api.delete(`/admin/stock/${s.id}`); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const lines = text.split("\n").filter((l) => l.trim()).length;
  const avail = stock.filter((s) => s.status === "available");
  const sold = stock.filter((s) => s.status === "sold");
  const shown = view === "available" ? avail : sold;

  return (
    <div>
      <AdminTitle>สต็อกโค้ด / บัญชี</AdminTitle>
      <select className="input-k max-w-md" value={pid} onChange={(e) => setParams(e.target.value ? { product: e.target.value } : {})} data-testid="stock-product-select">
        <option value="">— เลือกสินค้า —</option>
        {products.map((p) => <option key={p.id} value={p.id}>{p.name} (เหลือ {p.stock})</option>)}
      </select>
      {pid && (
        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          <div className="panel p-5 flex flex-col gap-3">
            <p className="text-sm text-zinc-400">วางโค้ดบรรทัดละ 1 รายการ (บรรทัดว่างจะถูกข้าม)</p>
            <textarea className="input-k min-h-56 font-mono text-sm" value={text} onChange={(e) => setText(e.target.value)} placeholder={"CODE-AAAA-1111\nuser@mail.com:password"} data-testid="stock-textarea" />
            <button className="btn-crimson justify-center" disabled={!lines} onClick={add} data-testid="stock-add-btn">เพิ่ม {lines} รายการ</button>
          </div>
          <div className="panel p-5">
            <div className="flex gap-2 mb-4">
              <button className={`cat-pill ${view === "available" ? "cat-pill-active" : ""}`} onClick={() => setView("available")} data-testid="stock-view-available">พร้อมขาย ({avail.length})</button>
              <button className={`cat-pill ${view === "sold" ? "cat-pill-active" : ""}`} onClick={() => setView("sold")} data-testid="stock-view-sold">ขายแล้ว ({sold.length})</button>
            </div>
            <div className="flex flex-col gap-2 max-h-[28rem] overflow-y-auto">
              {shown.length === 0 && <p className="text-sm text-zinc-500">ไม่มีรายการ</p>}
              {shown.map((s) => (
                <div key={s.id} className="code-row" data-testid={`stock-item-${s.id}`}>
                  <code className="font-mono text-sm break-all flex-1">{s.code}</code>
                  <span className="text-xs text-zinc-500 font-mono shrink-0">{fmtDate(s.sold_at || s.created_at)}</span>
                  {s.status === "available" && <button className="chip-btn text-red-400" onClick={() => del(s)} data-testid={`stock-delete-${s.id}`}><Trash2 size={13} /></button>}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
