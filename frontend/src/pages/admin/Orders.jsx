import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import { AdminTitle } from "./AdminLayout";
import { OrdersTable } from "./Dashboard";

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  useEffect(() => { api.get("/admin/orders").then((r) => setOrders(r.data)); }, []);
  return (
    <div>
      <AdminTitle>ออเดอร์ทั้งหมด ({orders.length})</AdminTitle>
      <OrdersTable orders={orders} />
    </div>
  );
}
