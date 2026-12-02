import { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { Crown, ShieldPlus, ShieldMinus, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { ChangePw } from "@/pages/Account";
import { AdminTitle } from "./AdminLayout";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

const Section = ({ icon: Ic, title, children, id }) => (
  <div className="panel p-5 flex flex-col gap-4" data-testid={id}>
    <h2 className="font-display font-bold flex items-center gap-2"><Ic size={18} className="text-crimson" /> {title}</h2>
    {children}
  </div>
);

const AdminsManager = ({ users, reload }) => {
  const [pick, setPick] = useState("");
  const admins = users.filter((u) => u.rank === "admin");
  const members = users.filter((u) => u.rank === "member");
  const setRole = async (uid, role) => {
    try { await api.post(`/admin/users/${uid}/role`, { role }); toast.success(role === "admin" ? "แต่งตั้งแอดมินแล้ว" : "ถอดสิทธิ์แอดมินแล้ว"); setPick(""); reload(); } catch (e) { toast.error(errMsg(e)); }
  };
  return (
    <Section icon={ShieldPlus} title={`จัดการแอดมิน (${admins.length})`} id="owner-admins-panel">
      <div className="flex gap-2">
        <select className="input-k flex-1" value={pick} onChange={(e) => setPick(e.target.value)} data-testid="owner-appoint-select">
          <option value="">— เลือกสมาชิกที่จะแต่งตั้งเป็นแอดมิน —</option>
          {members.map((u) => <option key={u.id} value={u.id}>{u.username}</option>)}
        </select>
        <button className="btn-crimson" disabled={!pick} onClick={() => setRole(pick, "admin")} data-testid="owner-appoint-btn">แต่งตั้ง</button>
      </div>
      <div className="flex flex-col gap-2">
        {admins.length === 0 && <p className="text-sm text-zinc-500">ยังไม่มีแอดมินคนอื่น</p>}
        {admins.map((u) => (
          <div key={u.id} className="code-row" data-testid={`owner-admin-row-${u.id}`}>
            <span className="flex-1 font-semibold">{u.username}</span>
            <button className="btn-outline-red text-xs" onClick={() => setRole(u.id, "user")} data-testid={`owner-revoke-${u.id}`}><ShieldMinus size={13} /> ถอดสิทธิ์</button>
          </div>
        ))}
      </div>
    </Section>
  );
};

const TransferOwner = ({ users, me }) => {
  const { refresh } = useAuth();
  const [target, setTarget] = useState("");
  const [pw, setPw] = useState("");
  const [confirm, setConfirm] = useState(false);
  const others = users.filter((u) => u.id !== me);
  const name = others.find((u) => u.id === target)?.username;
  const go = async () => {
    try {
      await api.post("/owner/transfer", { target_user_id: target, current_password: pw });
      toast.success(`โอนสิทธิ์ Owner ให้ ${name} แล้ว คุณยังคงเป็นแอดมิน`);
      await refresh();
    } catch (e) { toast.error(errMsg(e)); }
    setConfirm(false);
    setPw("");
  };
  return (
    <Section icon={Crown} title="โอนสิทธิ์ Owner" id="owner-transfer-panel">
      <p className="text-sm text-zinc-400">ระบบมี Owner ได้ 1 คน หลังโอน คุณจะกลายเป็นแอดมินธรรมดา และเข้าหน้านี้ไม่ได้อีก</p>
      <select className="input-k" value={target} onChange={(e) => setTarget(e.target.value)} data-testid="owner-transfer-select">
        <option value="">— เลือกบัญชีที่จะรับสิทธิ์ Owner —</option>
        {others.map((u) => <option key={u.id} value={u.id}>{u.username} ({u.rank === "admin" ? "แอดมิน" : "สมาชิก"})</option>)}
      </select>
      <input type="password" className="input-k" placeholder="ยืนยันรหัสผ่านปัจจุบันของคุณ" value={pw} onChange={(e) => setPw(e.target.value)} data-testid="owner-transfer-password" />
      <button className="btn-crimson justify-center" disabled={!target || !pw} onClick={() => setConfirm(true)} data-testid="owner-transfer-btn"><Crown size={15} /> โอนสิทธิ์ Owner</button>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent className="bg-[#0f0f14] border-white/10 text-white">
          <AlertDialogHeader>
            <AlertDialogTitle>ยืนยันการโอนสิทธิ์ Owner?</AlertDialogTitle>
            <AlertDialogDescription>ยืนยันการโอนสิทธิ์เจ้าของระบบให้ <b className="text-white">{name}</b> ใช่หรือไม่ จะดึงสิทธิ์กลับได้ก็ต่อเมื่อ Owner คนใหม่โอนคืนให้</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel data-testid="owner-transfer-cancel">ยกเลิก</AlertDialogCancel>
            <AlertDialogAction className="bg-[#e11d48] hover:bg-[#f43f5e]" onClick={go} data-testid="owner-transfer-confirm">ยืนยันโอนสิทธิ์</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </Section>
  );
};

export default function OwnerPage() {
  const { user } = useAuth();
  const [users, setUsers] = useState([]);
  const load = useCallback(() => api.get("/admin/users").then((r) => setUsers(r.data)), []);
  useEffect(() => { if (user?.is_owner) load(); }, [user, load]);
  if (!user?.is_owner) return <Navigate to="/admin" replace />;
  return (
    <div>
      <AdminTitle>เจ้าของระบบ (Owner)</AdminTitle>
      <div className="grid gap-6 xl:grid-cols-2">
        <AdminsManager users={users} reload={load} />
        <div className="flex flex-col gap-6">
          <TransferOwner users={users} me={user.id} />
          <Section icon={KeyRound} title="เปลี่ยนรหัสผ่าน Owner" id="owner-password-panel"><ChangePw /></Section>
        </div>
      </div>
    </div>
  );
}
