import { NavLink, Navigate, Outlet } from "react-router-dom";
import { LayoutDashboard, Receipt, Package, KeySquare, ShoppingCart, Users, Settings, Crown } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const ITEMS = [
  ["", "แดชบอร์ด", LayoutDashboard, "dashboard"],
  ["topups", "เติมเงิน", Receipt, "topups"],
  ["products", "สินค้า", Package, "products"],
  ["stock", "สต็อก", KeySquare, "stock"],
  ["orders", "ออเดอร์", ShoppingCart, "orders"],
  ["users", "ผู้ใช้", Users, "users"],
  ["settings", "ตั้งค่า", Settings, "settings"],
];

export default function AdminLayout() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (user.role !== "admin") return <Navigate to="/" replace />;
  return (
    <div className="container-k py-6 lg:py-10 grid gap-6 lg:grid-cols-[220px_1fr]" data-testid="admin-panel">
      <aside className="admin-side">
        <p className="hidden lg:block px-3 pb-3 text-xs uppercase tracking-widest text-zinc-500" data-testid="admin-rank-label">KORAMA {user.is_owner ? "Owner" : "Admin"}</p>
        {[...ITEMS, ...(user.is_owner ? [["owner", "เจ้าของระบบ", Crown, "owner"]] : [])].map(([to, label, Ic, id]) => (
          <NavLink key={id} to={`/admin/${to}`} end={to === ""} data-testid={`admin-nav-${id}`}
            className={({ isActive }) => `admin-link ${isActive ? "admin-link-active" : ""}`}>
            <Ic size={16} /> <span>{label}</span>
          </NavLink>
        ))}
      </aside>
      <main className="min-w-0"><Outlet /></main>
    </div>
  );
}

export const AdminTitle = ({ children, right }) => (
  <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
    <h1 className="font-display text-2xl sm:text-3xl font-black">{children}</h1>
    {right}
  </div>
);
