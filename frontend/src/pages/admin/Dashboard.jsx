import { useEffect, useState } from "react";
import { api, baht, fmtDate } from "@/lib/api";
import { AdminTitle } from "./AdminLayout";

const Stat = ({ label, value, tone = "text-white", id }) => (
  <div className="panel p-4" data-testid={`stat-${id}`}>
    <p className="text-xs text-zinc-500">{label}</p>
    <p className={`mt-1 font-mono text-2xl font-bold ${tone}`}>{value}</p>
  </div>
);

export const OrdersTable = ({ orders, prefix = "order-row" }) => (
  <div className="panel overflow-x-auto">
    <table className="table-k">
      <thead><tr><th>เวลา</th><th>ผู้ซื้อ</th><th>สินค้า</th><th>จำนวน</th><th>ยอด</th></tr></thead>
      <tbody>
        {orders.length === 0 && <tr><td colSpan={5} className="text-center text-zinc-500">ยังไม่มีออเดอร์</td></tr>}
        {orders.map((o) => (
          <tr key={o.id} data-testid={`${prefix}-${o.id}`}>
            <td className="font-mono text-xs">{fmtDate(o.created_at)}</td><td>{o.username}</td><td>{o.product_name}</td>
            <td>{o.quantity}</td><td className="font-mono">{baht(o.total)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  </div>
);

export default function Dashboard() {
  const [s, setS] = useState(null);
  useEffect(() => { api.get("/admin/stats").then((r) => setS(r.data)); }, []);
  if (!s) return <div className="h-64 panel animate-pulse" />;
  return (
    <div>
      <AdminTitle>แดชบอร์ด</AdminTitle>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Stat id="revenue" label="ยอดขาย" value={baht(s.revenue)} tone="text-crimson" />
        <Stat id="topup-total" label="ยอดเติมเงินรวม" value={baht(s.topup_total)} tone="text-rasengan" />
        <Stat id="orders" label="ออเดอร์" value={s.orders} />
        <Stat id="pending" label="รอตรวจสอบ" value={s.pending_topups} tone="text-amber-400" />
        <Stat id="users" label="ผู้ใช้" value={s.users} />
        <Stat id="products" label="สินค้า" value={s.products} />
        <Stat id="stock" label="สต็อกคงเหลือ" value={s.stock_available} tone="text-emerald-400" />
      </div>
      <h2 className="font-display text-lg font-bold mt-8 mb-3">ออเดอร์ล่าสุด</h2>
      <OrdersTable orders={s.recent_orders} prefix="dash-order" />
    </div>
  );
}
