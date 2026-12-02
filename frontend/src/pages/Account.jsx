import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Wallet, Plus, ChevronDown } from "lucide-react";
import { toast } from "sonner";
import { api, baht, errMsg, fmtDate } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/StatusBadge";
import { CodeList } from "@/components/CodeList";

const OrderRow = ({ o }) => {
  const [open, setOpen] = useState(false);
  return (
    <div className="panel" data-testid={`my-order-${o.id}`}>
      <button className="w-full flex items-center justify-between gap-3 p-4 text-left" onClick={() => setOpen(!open)} data-testid={`my-order-toggle-${o.id}`}>
        <div className="min-w-0">
          <p className="font-semibold truncate">{o.product_name} ×{o.quantity}</p>
          <p className="text-xs text-zinc-500 font-mono">{fmtDate(o.created_at)} · #{o.id.slice(0, 8)}</p>
        </div>
        <span className="flex items-center gap-2 shrink-0"><span className="font-mono">{baht(o.total)}</span><ChevronDown size={16} className={`transition-transform ${open ? "rotate-180" : ""}`} /></span>
      </button>
      {open && <div className="px-4 pb-4"><CodeList items={o.items} prefix={`my-order-code-${o.id.slice(0, 8)}`} /></div>}
    </div>
  );
};

export const ChangePw = () => {
  const [f, setF] = useState({ current_password: "", new_password: "", confirm: "" });
  const submit = async (e) => {
    e.preventDefault();
    if (f.new_password !== f.confirm) return toast.error("รหัสผ่านใหม่ไม่ตรงกัน");
    try {
      await api.post("/auth/change-password", { current_password: f.current_password, new_password: f.new_password });
      toast.success("เปลี่ยนรหัสผ่านแล้ว");
      setF({ current_password: "", new_password: "", confirm: "" });
    } catch (e2) { toast.error(errMsg(e2)); }
  };
  const inp = (k, ph) => <input type="password" required className="input-k" placeholder={ph} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} data-testid={`change-pw-${k}`} />;
  return (
    <form onSubmit={submit} className="flex flex-col gap-3 max-w-md">
      {inp("current_password", "รหัสผ่านปัจจุบัน")}
      {inp("new_password", "รหัสผ่านใหม่ (อย่างน้อย 6 ตัว)")}
      {inp("confirm", "ยืนยันรหัสผ่านใหม่")}
      <button className="btn-crimson justify-center" data-testid="change-pw-submit">บันทึก</button>
    </form>
  );
};

export default function Account() {
  const { user, refresh } = useAuth();
  const { t } = useLang();
  const [topups, setTopups] = useState([]);
  const [orders, setOrders] = useState([]);
  useEffect(() => {
    refresh();
    api.get("/topups/me").then((r) => setTopups(r.data));
    api.get("/orders/me").then((r) => setOrders(r.data));
  }, [refresh]);

  return (
    <div className="container-k py-10">
      <div className="panel-glass p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5 wallet-hero">
        <div>
          <p className="text-sm text-zinc-400" data-testid="account-username">{user?.username}{user?.rank !== "member" && <span className="ml-2 text-xs font-semibold text-crimson uppercase">{user?.rank}</span>}</p>
          <p className="mt-1 flex items-center gap-2 text-sm text-zinc-400"><Wallet size={16} className="text-rasengan" /> {t("wallet")}</p>
          <p className="font-mono text-4xl font-bold mt-1" data-testid="account-balance">{baht(user?.balance)}</p>
        </div>
        <Link to="/topup" className="btn-crimson self-start sm:self-auto" data-testid="account-topup-btn"><Plus size={16} /> {t("topup")}</Link>
      </div>
      <Tabs defaultValue="orders" className="mt-8">
        <TabsList className="bg-[#0f0f14] border border-white/10">
          <TabsTrigger value="orders" data-testid="tab-orders">{t("orderHistory")}</TabsTrigger>
          <TabsTrigger value="topups" data-testid="tab-topups">{t("topupHistory")}</TabsTrigger>
          <TabsTrigger value="password" data-testid="tab-password">{t("changePw")}</TabsTrigger>
        </TabsList>
        <TabsContent value="orders" className="mt-4 flex flex-col gap-3">
          {orders.length === 0 && <p className="text-zinc-500 text-sm" data-testid="no-orders">{t("noneYet")}</p>}
          {orders.map((o) => <OrderRow key={o.id} o={o} />)}
        </TabsContent>
        <TabsContent value="topups" className="mt-4 flex flex-col gap-3">
          {topups.length === 0 && <p className="text-zinc-500 text-sm" data-testid="no-topups">{t("noneYet")}</p>}
          {topups.map((x) => (
            <div key={x.id} className="panel p-4 flex items-center justify-between gap-3" data-testid={`my-topup-${x.id}`}>
              <div className="min-w-0">
                <p className="font-semibold">{x.method === "slip" ? t("bankTransfer") : t("truemoney")}</p>
                <p className="text-xs text-zinc-500 font-mono">{fmtDate(x.created_at)}{x.note ? ` · ${x.note}` : ""}</p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono">{x.amount != null ? baht(x.amount) : "-"}</span>
                <StatusBadge status={x.status} testid={`my-topup-status-${x.id}`} />
              </div>
            </div>
          ))}
        </TabsContent>
        <TabsContent value="password" className="mt-4 panel p-5"><ChangePw /></TabsContent>
      </Tabs>
    </div>
  );
}
