import { Link, NavLink, useNavigate } from "react-router-dom";
import { Wallet, Plus, User, Shield, LogOut, Languages, Menu, X } from "lucide-react";
import { useState } from "react";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/lib/i18n";
import { baht } from "@/lib/api";

export const Logo = () => (
  <Link to="/" data-testid="nav-logo" className="flex items-center gap-2 shrink-0">
    <span className="logo-mark" aria-hidden />
    <span className="font-display text-xl font-black tracking-wider">KORAMA<span className="text-crimson">.</span></span>
  </Link>
);

export const Navbar = () => {
  const { user, logout } = useAuth();
  const { t, lang, toggle } = useLang();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const link = ({ isActive }) => `nav-link ${isActive ? "nav-link-active" : ""}`;

  return (
    <header className="sticky top-0 z-40 glass-bar">
      <div className="container-k flex h-16 items-center gap-4">
        <Logo />
        <nav className="hidden md:flex items-center gap-1 ml-6">
          <NavLink to="/" end className={link} data-testid="nav-home">{t("home")}</NavLink>
          <NavLink to="/topup" className={link} data-testid="nav-topup-link">{t("topup")}</NavLink>
          {user && <NavLink to="/account" className={link} data-testid="nav-account-link">{t("account")}</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin" className={link} data-testid="nav-admin-btn"><Shield size={14} className="inline mr-1" />{t("admin")}</NavLink>}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <button onClick={toggle} data-testid="lang-toggle-btn" className="chip-btn" aria-label="language">
            <Languages size={14} /> {lang === "th" ? "TH" : "EN"}
          </button>
          {user ? (
            <>
              <Link to="/topup" data-testid="nav-wallet-balance" className="wallet-pill">
                <Wallet size={15} className="text-rasengan" />
                <span className="font-mono text-sm">{baht(user.balance)}</span>
                <span className="wallet-plus" data-testid="nav-topup-btn"><Plus size={12} /></span>
              </Link>
              <span className="hidden md:inline-flex">
                <button onClick={() => { logout(); nav("/"); }} className="chip-btn" data-testid="nav-logout-btn"><LogOut size={14} /></button>
              </span>
            </>
          ) : (
            <Link to="/login" className="btn-crimson text-sm py-2 px-3 sm:px-4 whitespace-nowrap" data-testid="nav-login-btn"><User size={14} /> <span className="hidden sm:inline">{t("login")}</span></Link>
          )}
          <span className="md:hidden"><button className="chip-btn" onClick={() => setOpen(!open)} data-testid="nav-mobile-menu-btn">{open ? <X size={16} /> : <Menu size={16} />}</button></span>
        </div>
      </div>
      {open && (
        <div className="md:hidden border-t border-white/10 bg-[#0b0b10] px-4 py-3 flex flex-col gap-1" onClick={() => setOpen(false)} data-testid="nav-mobile-menu">
          <NavLink to="/" end className={link}>{t("home")}</NavLink>
          <NavLink to="/topup" className={link}>{t("topup")}</NavLink>
          {user && <NavLink to="/account" className={link} data-testid="nav-account-btn">{t("account")}</NavLink>}
          {user?.role === "admin" && <NavLink to="/admin" className={link} data-testid="nav-admin-mobile">{t("admin")}</NavLink>}
          {user && <button className="nav-link text-left" onClick={() => { logout(); nav("/"); }} data-testid="nav-logout-mobile">{t("logout")}</button>}
        </div>
      )}
    </header>
  );
};
