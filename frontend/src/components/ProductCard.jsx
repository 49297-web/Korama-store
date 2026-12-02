import { Link } from "react-router-dom";
import { Zap, Star, ImageOff } from "lucide-react";
import { baht, imgUrl } from "@/lib/api";
import { useLang } from "@/lib/i18n";

export const CatLabel = ({ cats, id }) => {
  const { lang } = useLang();
  const c = cats.find((x) => x.id === id);
  return <>{c ? (lang === "th" ? c.name_th : c.name_en) : id}</>;
};

export const ProductCard = ({ p, cats, i = 0 }) => {
  const { t } = useLang();
  const out = p.stock <= 0;
  return (
    <Link to={`/product/${p.id}`} data-testid={`product-card-${p.id}`} className="product-card group fade-up" style={{ animationDelay: `${i * 50}ms` }}>
      <div className="relative aspect-[16/10] overflow-hidden bg-[#121219]">
        {p.image ? (
          <img src={imgUrl(p.image)} alt={p.name} className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105" />
        ) : (
          <div className="h-full w-full grid place-items-center text-zinc-600 placeholder-ninja"><ImageOff size={28} /></div>
        )}
        <span className="cut-badge absolute left-2 top-2"><CatLabel cats={cats} id={p.category} /></span>
        {p.featured && <span className="absolute right-2 top-2 rounded-full bg-black/70 p-1.5 text-amber-400"><Star size={12} fill="currentColor" /></span>}
      </div>
      <div className="p-4 flex flex-col gap-3 flex-1">
        <h3 className="font-display font-bold leading-snug line-clamp-2 min-h-[2.6em]">{p.name}</h3>
        <div className="flex items-center justify-between text-xs">
          <span className={`flex items-center gap-1.5 ${out ? "text-zinc-500" : p.stock < 5 ? "text-amber-400" : "text-emerald-400"}`} data-testid={`product-stock-${p.id}`}>
            <span className={`h-1.5 w-1.5 rounded-full ${out ? "bg-zinc-600" : "bg-current pulse-dot"}`} />
            {out ? t("outOfStock") : `${t("stock")} ${p.stock} ${t("pcs")}`}
          </span>
          <span className="flex items-center gap-1 text-rasengan"><Zap size={12} /> Auto</span>
        </div>
        <div className="mt-auto flex items-center justify-between">
          <span className="font-mono text-lg font-bold text-white">{baht(p.price)}</span>
          <span className="buy-chip" data-testid={`product-buy-btn-${p.id}`}>{out ? t("details") : t("buy")}</span>
        </div>
      </div>
    </Link>
  );
};
