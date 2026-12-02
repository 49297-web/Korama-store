import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Copy, Upload, Gift, Landmark, ClipboardPaste } from "lucide-react";
import { toast } from "sonner";
import { api, errMsg, imgUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/lib/i18n";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

const BankCard = ({ s }) => {
  const { t } = useLang();
  const copy = () => { navigator.clipboard.writeText(s.bank.number.replace(/-/g, "")); toast.success("คัดลอกเลขบัญชีแล้ว"); };
  return (
    <div className="flex flex-col gap-4">
      <div className="bank-card p-5" data-testid="bank-card">
        <p className="text-xs uppercase tracking-widest text-sky-200/80">Krungthai Bank · ธนาคาร{s.bank.name}</p>
        <div className="mt-3 flex items-center justify-between gap-3">
          <span className="font-mono text-2xl sm:text-3xl font-bold tracking-wider" data-testid="bank-account-number">{s.bank.number}</span>
          <button onClick={copy} className="chip-btn bg-black/30" data-testid="topup-copy-acc-btn"><Copy size={14} /> {t("copy")}</button>
        </div>
        <p className="mt-2 text-sm" data-testid="bank-account-name">{s.bank.account_name}</p>
      </div>
      {s.promptpay_qr && (
        <div className="panel p-4 flex flex-col items-center gap-2" data-testid="promptpay-qr">
          <p className="text-sm text-zinc-400">PromptPay QR</p>
          <img src={imgUrl(s.promptpay_qr)} alt="PromptPay QR" className="w-56 rounded-lg bg-white p-2" />
        </div>
      )}
    </div>
  );
};

const SlipForm = ({ onDone }) => {
  const { t } = useLang();
  const [file, setFile] = useState(null);
  const [amount, setAmount] = useState("");
  const [busy, setBusy] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);
  const pick = (e) => {
    const f = e.target.files?.[0];
    if (f && !f.type.startsWith("image/")) { toast.error("รองรับเฉพาะไฟล์รูปภาพเท่านั้น"); e.target.value = ""; return; }
    setFile(f || null);
  };
  const submit = async (e) => {
    e.preventDefault();
    if (!file) return toast.error("กรุณาแนบสลิป");
    if (amount && !(Number(amount) >= 10)) return toast.error("ยอดเงินต้องเป็นตัวเลขตั้งแต่ 10 บาทขึ้นไป");
    const fd = new FormData();
    fd.append("slip", file);
    if (amount) fd.append("amount", amount);
    setBusy(true);
    try { await api.post("/topups", fd); onDone(); } catch (e2) { toast.error(errMsg(e2)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <label className="upload-drop" data-testid="topup-slip-dropzone">
        {preview ? <img src={preview} alt="slip" className="max-h-56 rounded-md" /> : <><Upload className="text-crimson" /><span className="text-sm text-zinc-400">{t("attachSlip")}</span></>}
        <input type="file" accept="image/*" onChange={pick} className="hidden" data-testid="topup-slip-upload-input" />
      </label>
      <input className="input-k" inputMode="decimal" placeholder={t("amountOpt")} value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.]/g, ""))} data-testid="topup-amount-input" />
      <button className="btn-crimson justify-center" disabled={busy} data-testid="topup-submit-btn">{busy ? "..." : t("submitTopup")}</button>
    </form>
  );
};

const TrueMoneyForm = ({ onDone }) => {
  const { t } = useLang();
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const paste = async () => { try { setLink((await navigator.clipboard.readText()).trim()); } catch { toast.error("วางอัตโนมัติไม่ได้ กรุณาวางเอง"); } };
  const submit = async (e) => {
    e.preventDefault();
    const fd = new FormData();
    fd.append("truemoney_link", link);
    setBusy(true);
    try { await api.post("/topups", fd); onDone(); } catch (e2) { toast.error(errMsg(e2)); }
    setBusy(false);
  };
  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <ol className="flex flex-col gap-2" data-testid="truemoney-steps">
        {t("tmSteps").map((s, i) => (
          <li key={i} className="flex gap-3 text-sm text-zinc-300"><span className="step-num">{i + 1}</span>{s}</li>
        ))}
      </ol>
      <div className="flex gap-2">
        <input className="input-k flex-1" required placeholder="https://gift.truemoney.com/campaign/?v=..." value={link} onChange={(e) => setLink(e.target.value)} data-testid="topup-truemoney-input" />
        <button type="button" onClick={paste} className="chip-btn px-3" data-testid="topup-truemoney-paste-btn"><ClipboardPaste size={14} /> {t("pasteLink")}</button>
      </div>
      <button className="btn-tm justify-center" disabled={busy} data-testid="topup-truemoney-submit-btn">{busy ? "..." : t("submitTopup")}</button>
    </form>
  );
};

export default function Topup() {
  const { user } = useAuth();
  const { t } = useLang();
  const nav = useNavigate();
  const [s, setS] = useState(null);
  useEffect(() => { api.get("/settings").then((r) => setS(r.data)); }, []);
  const done = () => { toast.success("ส่งคำขอแล้ว รอแอดมินตรวจสอบ"); nav("/account"); };

  return (
    <div className="container-k py-10 max-w-3xl">
      <h1 className="font-display text-4xl sm:text-5xl font-black">{t("topup")}</h1>
      <p className="mt-2 text-sm text-zinc-400">{t("topupNote")}</p>
      {!user && <div className="panel p-4 mt-6 text-sm" data-testid="topup-login-required">กรุณา <Link to="/login" className="text-crimson">{t("login")}</Link> ก่อนส่งคำขอเติมเงิน</div>}
      {s && (
        <Tabs defaultValue="bank" className="mt-6">
          <TabsList className="bg-[#0f0f14] border border-white/10 w-full grid grid-cols-2">
            <TabsTrigger value="bank" data-testid="topup-tab-krungthai"><Landmark size={14} className="mr-1.5" /> {t("bankTransfer")}</TabsTrigger>
            <TabsTrigger value="tm" data-testid="topup-tab-truemoney"><Gift size={14} className="mr-1.5" /> TrueMoney</TabsTrigger>
          </TabsList>
          <TabsContent value="bank" className="mt-5 grid gap-6">
            <BankCard s={s} />
            {user && <div className="panel p-5"><SlipForm onDone={done} /></div>}
          </TabsContent>
          <TabsContent value="tm" className="mt-5">
            <div className="panel p-5">{user ? <TrueMoneyForm onDone={done} /> : <p className="text-sm text-zinc-400">{t("loginToBuy")}</p>}</div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
