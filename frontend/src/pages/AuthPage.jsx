import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { toast } from "sonner";
import { api, errMsg, HERO_IMG } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/lib/i18n";

const Field = ({ label, ...p }) => (
  <label className="flex flex-col gap-1.5 text-sm">
    <span className="text-zinc-400">{label}</span>
    <input className="input-k" {...p} />
  </label>
);

export default function AuthPage({ mode }) {
  const isReg = mode === "register";
  const { signIn } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [f, setF] = useState({ username: "", password: "", confirm_password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setErr("");
    if (isReg && f.password !== f.confirm_password) return setErr("รหัสผ่านไม่ตรงกัน");
    setBusy(true);
    try {
      const body = isReg ? f : { username: f.username, password: f.password };
      const { data } = await api.post(isReg ? "/auth/register" : "/auth/login", body);
      signIn(data.token, data.user);
      toast.success(isReg ? "สมัครสมาชิกสำเร็จ" : "เข้าสู่ระบบสำเร็จ");
      nav(data.user.role === "admin" ? "/admin" : "/");
    } catch (e2) {
      setErr(errMsg(e2));
    }
    setBusy(false);
  };

  return (
    <div className="relative min-h-[calc(100vh-4rem)] grid place-items-center px-4 py-12 overflow-hidden">
      <img src={HERO_IMG} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20 blur-sm" />
      <form onSubmit={submit} className="relative z-10 w-full max-w-md panel-glass p-7 sm:p-9 flex flex-col gap-4 fade-up" data-testid={`${mode}-form`}>
        <h1 className="font-display text-3xl font-black">{isReg ? t("register") : t("login")}</h1>
        <Field label={t("username")} value={f.username} onChange={set("username")} required autoComplete="username" data-testid="auth-username-input" />
        <Field label={t("password")} type="password" value={f.password} onChange={set("password")} required minLength={isReg ? 6 : undefined} autoComplete={isReg ? "new-password" : "current-password"} data-testid="auth-password-input" />
        {isReg && <Field label={t("confirmPw")} type="password" value={f.confirm_password} onChange={set("confirm_password")} required data-testid="auth-confirm-password-input" />}
        {isReg && <p className="text-xs text-zinc-500">รหัสผ่านอย่างน้อย 6 ตัวอักษร</p>}
        {err && <p className="text-sm text-red-400" data-testid="auth-error">{err}</p>}
        <button className="btn-crimson justify-center mt-2" disabled={busy} data-testid="auth-submit-btn">{busy ? "..." : isReg ? t("register") : t("login")}</button>
        <p className="text-sm text-zinc-400 text-center">
          {isReg ? t("haveAccount") : t("noAccount")}{" "}
          <Link to={isReg ? "/login" : "/register"} className="text-crimson hover:underline" data-testid="auth-switch-link">{isReg ? t("login") : t("register")}</Link>
        </p>
      </form>
    </div>
  );
}
