import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft, Minus, Plus, Zap, ImageOff, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { api, baht, errMsg, imgUrl } from "@/lib/api";
import { useAuth } from "@/context/AuthContext";
import { useLang } from "@/lib/i18n";
import { CatLabel } from "@/components/ProductCard";
import { CodeList } from "@/components/CodeList";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export default function ProductDetail() {
  const { id } = useParams();
  const { user, setUser } = useAuth();
  const { t } = useLang();
  const [p, setP] = useState(null);
  const [cats, setCats] = useState([]);
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null);
  const [missing, setMissing] = useState(false);

  const load = () => api.get(`/products/${id}`).then((r) => { setP(r.data); setQty((q) => Math.max(1, Math.min(q, r.data.stock))); }).catch(() => setMissing(true));
  useEffect(() => { load(); api.get("/categories").then((r) => setCats(r.data)); }, [id]); // eslint-disable-line

  const buy = async () => {
    setBusy(true);
    try {
      const { data } = await api.post("/orders", { product_id: id, quantity: qty });
      setResult(data.order);
      setUser({ ...user, balance: data.balance });
      load();
    } catch (e) {
      toast.error(errMsg(e));
    }
    setBusy(false);
  };

  if (missing) return <div className="container-k py-24 text-center text-zinc-400" data-testid="product-not-found">ไม่พบสินค้า · <Link to="/" className="text-crimson">{t("back")}</Link></div>;
  if (!p) return <div className="container-k py-24"><div className="h-80 panel animate-pulse" /></div>;
  const out = p.stock <= 0;
  const total = p.price * qty;

  return (
    <div className="container-k py-8 sm:py-12">
      <Link to="/" className="inline-flex items-center gap-1 text-sm text-zinc-400 hover:text-white" data-testid="product-back-link"><ArrowLeft size={14} /> {t("back")}</Link>
      <div className="mt-6 grid gap-8 lg:grid-cols-[1.1fr_1fr]">
        <div className="panel overflow-hidden aspect-[16/10]">
          {p.image ? <img src={imgUrl(p.image)} alt={p.name} className="h-full w-full object-cover" /> : <div className="h-full grid place-items-center text-zinc-600 placeholder-ninja"><ImageOff size={40} /></div>}
        </div>
        <div className="flex flex-col gap-5">
          <span className="cut-badge self-start"><CatLabel cats={cats} id={p.category} /></span>
          <h1 className="font-display text-3xl sm:text-4xl font-black leading-tight" data-testid="product-name">{p.name}</h1>
          <div className="flex items-center gap-4">
            <span className="font-mono text-3xl font-bold text-crimson" data-testid="product-price">{baht(p.price)}</span>
            <span className={`text-sm ${out ? "text-zinc-500" : "text-emerald-400"}`} data-testid="product-stock">{out ? t("outOfStock") : `${t("stock")} ${p.stock} ${t("pcs")}`}</span>
          </div>
          {p.description && <p className="text-sm sm:text-base text-zinc-300 whitespace-pre-line leading-relaxed" data-testid="product-description">{p.description}</p>}
          <div className="panel p-5 flex flex-col gap-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-400">{t("quantity")}</span>
              <div className="flex items-center gap-2">
                <button className="chip-btn" disabled={qty <= 1} onClick={() => setQty(qty - 1)} data-testid="qty-minus-btn"><Minus size={14} /></button>
                <span className="w-10 text-center font-mono" data-testid="qty-value">{qty}</span>
                <button className="chip-btn" disabled={qty >= p.stock} onClick={() => setQty(qty + 1)} data-testid="qty-plus-btn"><Plus size={14} /></button>
              </div>
            </div>
            <div className="flex items-center justify-between border-t border-white/10 pt-4">
              <span className="text-sm text-zinc-400">{t("total")}</span>
              <span className="font-mono text-xl font-bold" data-testid="order-total">{baht(total)}</span>
            </div>
            {user && <div className="flex justify-between text-xs text-zinc-500"><span>{t("balance")}</span><span className="font-mono">{baht(user.balance)}</span></div>}
            {user ? (
              <button className="btn-crimson justify-center" disabled={out || busy} onClick={buy} data-testid="order-confirm-btn">
                <Zap size={16} /> {busy ? "..." : out ? t("outOfStock") : t("confirmBuy")}
              </button>
            ) : (
              <Link to="/login" className="btn-crimson justify-center" data-testid="login-to-buy-btn">{t("loginToBuy")}</Link>
            )}
          </div>
        </div>
      </div>
      <Dialog open={!!result} onOpenChange={() => setResult(null)}>
        <DialogContent className="bg-[#0f0f14] border-white/10 text-white" data-testid="order-success-dialog">
          <DialogHeader><DialogTitle className="font-display flex items-center gap-2"><CheckCircle2 className="text-emerald-400" /> {t("bought")}</DialogTitle></DialogHeader>
          {result && <CodeList items={result.items} prefix="order-code" />}
        </DialogContent>
      </Dialog>
    </div>
  );
}
