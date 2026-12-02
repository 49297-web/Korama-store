import { useCallback, useEffect, useState } from "react";
import { Check, X, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { api, baht, errMsg, fmtDate } from "@/lib/api";
import { StatusBadge } from "@/components/StatusBadge";
import { SlipImage } from "@/components/SlipImage";
import { AdminTitle } from "./AdminLayout";

const TopupCard = ({ t, onChange }) => {
  const [amount, setAmount] = useState(t.amount ?? "");
  const [note, setNote] = useState("");
  const act = async (kind) => {
    try {
      const body = { note };
      if (kind === "approve" && amount !== "") body.amount = Number(amount);
      await api.post(`/admin/topups/${t.id}/${kind}`, body);
      toast.success(kind === "approve" ? "อนุมัติแล้ว" : "ปฏิเสธแล้ว");
      onChange();
    } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <div className="panel p-4 grid gap-4 sm:grid-cols-[160px_1fr]" data-testid={`admin-topup-${t.id}`}>
      {t.slip_file_id ? <SlipImage topupId={t.id} className="h-48 w-full sm:w-40 rounded-md" /> : (
        <a href={t.truemoney_link} target="_blank" rel="noreferrer" className="h-24 sm:h-48 rounded-md grid place-items-center bg-orange-950/40 border border-orange-500/30 text-orange-300 text-sm text-center p-2" data-testid={`admin-topup-link-${t.id}`}>
          <span><ExternalLink size={18} className="mx-auto mb-1" />เปิดซอง TrueMoney</span>
        </a>
      )}
      <div className="flex flex-col gap-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-semibold">{t.username}</p>
            <p className="text-xs font-mono text-zinc-500">{fmtDate(t.created_at)} · {t.method === "slip" ? "สลิปโอน" : "TrueMoney"}</p>
          </div>
          <StatusBadge status={t.status} testid={`admin-topup-status-${t.id}`} />
        </div>
        {t.truemoney_link && <p className="text-xs font-mono break-all text-orange-300">{t.truemoney_link}</p>}
        {t.status === "pending" ? (
          <>
            <div className="grid gap-2 sm:grid-cols-2">
              <input className="input-k" inputMode="decimal" placeholder="ยอดเงินที่จะเข้ากระเป๋า (บาท)" value={amount} onChange={(e) => setAmount(e.target.value)} data-testid={`admin-topup-amount-${t.id}`} />
              <input className="input-k" placeholder="หมายเหตุ" value={note} onChange={(e) => setNote(e.target.value)} data-testid={`admin-topup-note-${t.id}`} />
            </div>
            <div className="flex gap-2">
              <button className="btn-green" onClick={() => act("approve")} data-testid={`admin-topup-approve-${t.id}`}><Check size={15} /> อนุมัติ</button>
              <button className="btn-outline-red" onClick={() => act("reject")} data-testid={`admin-topup-reject-${t.id}`}><X size={15} /> ปฏิเสธ</button>
            </div>
          </>
        ) : (
          <p className="text-sm text-zinc-400">ยอด <span className="font-mono text-white">{t.amount != null ? baht(t.amount) : "-"}</span>{t.note ? ` · ${t.note}` : ""} · โดย {t.decided_by || "-"}</p>
        )}
      </div>
    </div>
  );
};

export default function AdminTopups() {
  const [status, setStatus] = useState("pending");
  const [items, setItems] = useState([]);
  const load = useCallback(() => api.get("/admin/topups", { params: { status: status || undefined } }).then((r) => setItems(r.data)), [status]);
  useEffect(() => { load(); }, [load]);
  return (
    <div>
      <AdminTitle right={
        <select className="input-k w-44" value={status} onChange={(e) => setStatus(e.target.value)} data-testid="admin-topup-filter">
          <option value="pending">รอตรวจสอบ</option><option value="approved">อนุมัติแล้ว</option><option value="rejected">ปฏิเสธ</option><option value="">ทั้งหมด</option>
        </select>
      }>คำขอเติมเงิน</AdminTitle>
      <div className="flex flex-col gap-3">
        {items.length === 0 && <p className="text-zinc-500 text-sm" data-testid="admin-topups-empty">ไม่มีรายการ</p>}
        {items.map((t) => <TopupCard key={t.id} t={t} onChange={load} />)}
      </div>
    </div>
  );
}
