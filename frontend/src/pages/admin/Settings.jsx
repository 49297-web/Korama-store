import { useEffect, useState } from "react";
import { Upload, Trash2, Plus } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, imgUrl } from "@/lib/api";
import { AdminTitle } from "./AdminLayout";

export default function AdminSettings() {
  const [s, setS] = useState(null);
  const [faq, setFaq] = useState([]);
  useEffect(() => { api.get("/settings").then((r) => { setS(r.data); setFaq(r.data.faq); }); }, []);

  const uploadQr = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try { const { data } = await api.post("/admin/settings/qr", fd); setS(data); toast.success("อัปโหลด QR แล้ว"); } catch (e2) { toast.error(errMsg(e2)); }
  };
  const removeQr = async () => { const { data } = await api.delete("/admin/settings/qr"); setS(data); };
  const saveFaq = async () => {
    try { const { data } = await api.put("/admin/settings", { faq: faq.filter((f) => f.q.trim()) }); setFaq(data.faq); toast.success("บันทึก FAQ แล้ว"); } catch (e) { toast.error(errMsg(e)); }
  };
  const upd = (i, k, v) => setFaq(faq.map((f, j) => (j === i ? { ...f, [k]: v } : f)));
  if (!s) return null;

  return (
    <div>
      <AdminTitle>ตั้งค่าร้าน</AdminTitle>
      <div className="grid gap-6 xl:grid-cols-[320px_1fr]">
        <div className="panel p-5 flex flex-col gap-3" data-testid="settings-qr-panel">
          <h2 className="font-display font-bold">PromptPay QR</h2>
          {s.promptpay_qr ? <img src={imgUrl(s.promptpay_qr)} alt="QR" className="w-full rounded-md bg-white p-2" data-testid="settings-qr-image" /> : <p className="text-sm text-zinc-500">ยังไม่ได้อัปโหลด (หน้าเติมเงินจะไม่แสดง QR)</p>}
          <label className="btn-crimson justify-center cursor-pointer"><Upload size={15} /> อัปโหลดรูป QR<input type="file" accept="image/*" className="hidden" onChange={uploadQr} data-testid="settings-qr-upload" /></label>
          {s.promptpay_qr && <button className="btn-outline-red justify-center" onClick={removeQr} data-testid="settings-qr-remove"><Trash2 size={14} /> ลบ QR</button>}
        </div>
        <div className="panel p-5 flex flex-col gap-3" data-testid="settings-faq-panel">
          <h2 className="font-display font-bold">FAQ</h2>
          {faq.map((f, i) => (
            <div key={i} className="flex gap-2 items-start border-b border-white/5 pb-3">
              <div className="flex-1 flex flex-col gap-2">
                <input className="input-k" placeholder="คำถาม" value={f.q} onChange={(e) => upd(i, "q", e.target.value)} data-testid={`faq-q-${i}`} />
                <textarea className="input-k min-h-16" placeholder="คำตอบ" value={f.a} onChange={(e) => upd(i, "a", e.target.value)} data-testid={`faq-a-${i}`} />
              </div>
              <button className="chip-btn text-red-400" onClick={() => setFaq(faq.filter((_, j) => j !== i))} data-testid={`faq-remove-${i}`}><Trash2 size={13} /></button>
            </div>
          ))}
          <div className="flex gap-2">
            <button className="chip-btn px-3" onClick={() => setFaq([...faq, { q: "", a: "" }])} data-testid="faq-add-btn"><Plus size={14} /> เพิ่มคำถาม</button>
            <button className="btn-crimson ml-auto" onClick={saveFaq} data-testid="faq-save-btn">บันทึก FAQ</button>
          </div>
        </div>
      </div>
    </div>
  );
}
