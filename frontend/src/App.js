import "@/App.css";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { LangProvider } from "@/lib/i18n";
import { Navbar } from "@/components/Navbar";
import Home from "@/pages/Home";
import ProductDetail from "@/pages/ProductDetail";
import AuthPage from "@/pages/AuthPage";
import Account from "@/pages/Account";
import Topup from "@/pages/Topup";
import AdminLayout from "@/pages/admin/AdminLayout";
import Dashboard from "@/pages/admin/Dashboard";
import AdminTopups from "@/pages/admin/Topups";
import AdminProducts from "@/pages/admin/Products";
import AdminStock from "@/pages/admin/Stock";
import AdminOrders from "@/pages/admin/Orders";
import AdminUsers from "@/pages/admin/Users";
import AdminSettings from "@/pages/admin/Settings";
import OwnerPage from "@/pages/admin/Owner";

const Private = ({ children }) => {
  const { user, loading } = useAuth();
  if (loading) return null;
  return user ? children : <Navigate to="/login" replace />;
};

const Footer = () => (
  <footer className="border-t border-white/5 py-8 text-center text-xs text-zinc-500" data-testid="footer">
    © {new Date().getFullYear()} KORAMA STORE · ไอดีเกม ไอเทม และแอปพรีเมียม
  </footer>
);

function App() {
  return (
    <LangProvider>
      <AuthProvider>
        <BrowserRouter>
          <div className="app-shell">
            <Navbar />
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/product/:id" element={<ProductDetail />} />
              <Route path="/login" element={<AuthPage mode="login" />} />
              <Route path="/register" element={<AuthPage mode="register" />} />
              <Route path="/topup" element={<Topup />} />
              <Route path="/account" element={<Private><Account /></Private>} />
              <Route path="/admin" element={<AdminLayout />}>
                <Route index element={<Dashboard />} />
                <Route path="topups" element={<AdminTopups />} />
                <Route path="products" element={<AdminProducts />} />
                <Route path="stock" element={<AdminStock />} />
                <Route path="orders" element={<AdminOrders />} />
                <Route path="users" element={<AdminUsers />} />
                <Route path="settings" element={<AdminSettings />} />
                <Route path="owner" element={<OwnerPage />} />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
            <Footer />
          </div>
          <Toaster theme="dark" position="top-center" richColors />
        </BrowserRouter>
      </AuthProvider>
    </LangProvider>
  );
}

export default App;
