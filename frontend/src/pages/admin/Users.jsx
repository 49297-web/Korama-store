import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { api, baht, errMsg, fmtDate } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { AdminTitle } from "./AdminLayout";

const RANK = { owner: ["OWNER", "text-amber-400"], admin: ["ADMIN", "text-crimson"], member: ["MEMBER", "text-zinc-500"] };

const UserRow = ({ u, me, isOwner, onChange }) => {
  const [amt, setAmt] = useState("");
  const adjust = async (sign) => {
    const n = Number(amt);
    if (!n || n <= 0) return toast.error("กรุณาใส่จำนวนเงิน");
    try { await api.post(`/admin/users/${u.id}/balance`, { amount: sign * n }); setAmt(""); toast.success("ปรับยอดแล้ว"); onChange(); } catch (e) { toast.error(errMsg(e)); }
  };
  const role = async () => {
    try { await api.post(`/admin/users/${u.id}/role`, { role: u.role === "admin" ? "user" : "admin" }); toast.success("เปลี่ยนสิทธิ์แล้ว"); onChange(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <tr data-testid={`admin-user-row-${u.id}`}>
      <td className="font-semibold">{u.username}<span className={`ml-2 text-xs ${RANK[u.rank][1]}`} data-testid={`admin-user-rank-${u.id}`}>{RANK[u.rank][0]}</span></td>
      <td className="font-mono" data-testid={`admin-user-balance-${u.id}`}>{baht(u.balance)}</td>
      <td className="font-mono text-xs">{fmtDate(u.created_at)}</td>
      <td>
        {u.rank === "owner" && !isOwner ? <span className="text-xs text-zinc-500">—</span> : <div className="flex items-center gap-1">
          <input className="input-k w-24 py-1.5" inputMode="decimal" placeholder="บาท" value={amt} onChange={(e) => setAmt(e.target.value)} data-testid={`admin-user-amount-${u.id}`} />
          <button className="chip-btn text-emerald-400" onClick={() => adjust(1)} data-testid={`admin-user-add-${u.id}`}>+</button>
          <button className="chip-btn text-red-400" onClick={() => adjust(-1)} data-testid={`admin-user-sub-${u.id}`}>−</button>
        </div>}
      </td>
      <td>
        {isOwner && u.rank !== "owner" && u.id !== me ? (
          <button className="chip-btn text-xs" onClick={role} data-testid={`admin-user-role-${u.id}`}>
            {u.role === "admin" ? "ถอดแอดมิน" : "ตั้งเป็นแอดมิน"}
          </button>
        ) : <span className="text-xs text-zinc-500">{u.rank === "owner" ? "เจ้าของระบบ" : "เฉพาะ Owner"}</span>}
      </td>
    </tr>
  );
};

export default function AdminUsers() {
  const { user, refresh } = useAuth();
  const [users, setUsers] = useState([]);
  const [q, setQ] = useState("");
  const load = useCallback(() => { api.get("/admin/users").then((r) => setUsers(r.data)); refresh(); }, [refresh]);
  useEffect(() => { load(); }, [load]);
  const shown = users.filter((u) => u.username.includes(q.toLowerCase()));
  return (
    <div>
      <AdminTitle right={<input className="input-k w-56" placeholder="ค้นหา username" value={q} onChange={(e) => setQ(e.target.value)} data-testid="admin-user-search" />}>ผู้ใช้ ({users.length})</AdminTitle>
      <div className="panel overflow-x-auto">
        <table className="table-k">
          <thead><tr><th>Username</th><th>ยอดเงิน</th><th>สมัครเมื่อ</th><th>ปรับยอด</th><th>สิทธิ์</th></tr></thead>
          <tbody>{shown.map((u) => <UserRow key={u.id} u={u} me={user?.id} isOwner={!!user?.is_owner} onChange={load} />)}</tbody>
        </table>
      </div>
    </div>
  );
}
