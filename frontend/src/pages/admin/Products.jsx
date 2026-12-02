import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Plus, Pencil, Trash2, KeySquare, Upload, Star } from "lucide-react";
import { toast } from "sonner";
import { api, baht, errMsg, imgUrl } from "@/lib/api";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { AdminTitle } from "./AdminLayout";

const EMPTY = { name: "", description: "", category: "game_id", price: "", image: "", featured: false, active: true };

const ProductForm = ({ initial, cats, onSaved }) => {
  const [f, setF] = useState(initial);
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  const upload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try { const { data } = await api.post("/admin/upload", fd); setF((x) => ({ ...x, image: data.url })); } catch (e2) { toast.error(errMsg(e2)); }
  };
  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body = { ...f, price: Number(f.price) };
      delete body.id; delete body.stock; delete body.created_at; delete body.last_restock_at;
      if (initial.id) await api.put(`/admin/products/${initial.id}`, body); else await api.post("/admin/products", body);
      toast.success("บันทึกแล้ว");
      onSaved();
    } catch (e2) { toast.error(errMsg(e2)); }
    setBusy(false);
  };
  return (
    <form onSubmit={save} className="flex flex-col gap-3">
      <input className="input-k" required placeholder="ชื่อสินค้า" value={f.name} onChange={set("name")} data-testid="product-form-name" />
      <textarea className="input-k min-h-24" placeholder="รายละเอียด" value={f.description} onChange={set("description")} data-testid="product-form-description" />
      <div className="grid grid-cols-2 gap-3">
        <select className="input-k" value={f.category} onChange={set("category")} data-testid="product-form-category">
          {cats.map((c) => <option key={c.id} value={c.id}>{c.name_th}</option>)}
        </select>
        <input className="input-k" required inputMode="decimal" placeholder="ราคา (บาท)" value={f.price} onChange={set("price")} data-testid="product-form-price" />
      </div>
      <div className="flex gap-2 items-center">
        <input className="input-k flex-1" placeholder="ลิงก์รูปภาพ หรืออัปโหลด" value={f.image} onChange={set("image")} data-testid="product-form-image" />
        <label className="chip-btn px-3 cursor-pointer"><Upload size={14} /><input type="file" accept="image/*" className="hidden" onChange={upload} data-testid="product-form-image-upload" /></label>
      </div>
      {f.image && <img src={imgUrl(f.image)} alt="" className="h-28 w-full object-cover rounded-md" />}
      <div className="flex gap-6 text-sm">
        <label className="flex items-center gap-2"><Switch checked={f.featured} onCheckedChange={(v) => setF({ ...f, featured: v })} data-testid="product-form-featured" /> สินค้าแนะนำ</label>
        <label className="flex items-center gap-2"><Switch checked={f.active} onCheckedChange={(v) => setF({ ...f, active: v })} data-testid="product-form-active" /> เปิดขาย</label>
      </div>
      <button className="btn-crimson justify-center" disabled={busy} data-testid="product-form-submit">{busy ? "..." : "บันทึก"}</button>
    </form>
  );
};

export default function AdminProducts() {
  const [items, setItems] = useState([]);
  const [cats, setCats] = useState([]);
  const [edit, setEdit] = useState(null);
  const load = useCallback(() => api.get("/admin/products").then((r) => setItems(r.data)), []);
  useEffect(() => { load(); api.get("/categories").then((r) => setCats(r.data)); }, [load]);
  const del = async (p) => {
    if (!window.confirm(`ลบสินค้า "${p.name}"?`)) return;
    try { await api.delete(`/admin/products/${p.id}`); toast.success("ลบแล้ว"); load(); } catch (e) { toast.error(errMsg(e)); }
  };
  const catName = (id) => cats.find((c) => c.id === id)?.name_th || id;
  return (
    <div>
      <AdminTitle right={<button className="btn-crimson" onClick={() => setEdit(EMPTY)} data-testid="admin-add-product-btn"><Plus size={15} /> เพิ่มสินค้า</button>}>สินค้า</AdminTitle>
      <div className="panel overflow-x-auto">
        <table className="table-k">
          <thead><tr><th>สินค้า</th><th>หมวด</th><th>ราคา</th><th>สต็อก</th><th>สถานะ</th><th /></tr></thead>
          <tbody>
            {items.length === 0 && <tr><td colSpan={6} className="text-center text-zinc-500" data-testid="admin-products-empty">ยังไม่มีสินค้า กด "เพิ่มสินค้า" เพื่อเริ่มต้น</td></tr>}
            {items.map((p) => (
              <tr key={p.id} data-testid={`admin-product-row-${p.id}`}>
                <td className="font-semibold">{p.featured && <Star size={12} className="inline text-amber-400 mr-1" fill="currentColor" />}{p.name}</td>
                <td>{catName(p.category)}</td><td className="font-mono">{baht(p.price)}</td><td className="font-mono">{p.stock}</td>
                <td>{p.active ? <span className="text-emerald-400 text-xs">เปิดขาย</span> : <span className="text-zinc-500 text-xs">ปิด</span>}</td>
                <td className="whitespace-nowrap text-right">
                  <Link to={`/admin/stock?product=${p.id}`} className="chip-btn mr-1" data-testid={`admin-product-stock-${p.id}`}><KeySquare size={13} /></Link>
                  <button className="chip-btn mr-1" onClick={() => setEdit({ ...p, price: String(p.price) })} data-testid={`admin-product-edit-${p.id}`}><Pencil size={13} /></button>
                  <button className="chip-btn text-red-400" onClick={() => del(p)} data-testid={`admin-product-delete-${p.id}`}><Trash2 size={13} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Dialog open={!!edit} onOpenChange={(o) => !o && setEdit(null)}>
        <DialogContent className="bg-[#0f0f14] border-white/10 text-white max-h-[90vh] overflow-y-auto" data-testid="product-form-dialog">
          <DialogHeader><DialogTitle className="font-display">{edit?.id ? "แก้ไขสินค้า" : "เพิ่มสินค้า"}</DialogTitle></DialogHeader>
          {edit && <ProductForm initial={edit} cats={cats} onSaved={() => { setEdit(null); load(); }} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
