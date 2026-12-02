import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Search, Gamepad2, Swords, Sparkles, Zap, Gift, LayoutGrid, PackageOpen, ShoppingBag, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { api, fmtDate, HERO_IMG } from "@/lib/api";
import { useLang } from "@/lib/i18n";
import { ProductCard } from "@/components/ProductCard";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

const ICONS = { game_id: Gamepad2, game_items: Swords, premium_app: Sparkles, game_topup: Zap, gift_card: Gift };

const Hero = () => {
  const { t } = useLang();
  return (
    <section className="hero" data-testid="hero-banner">
      <img src={HERO_IMG} alt="" className="hero-img" />
      <div className="hero-shade" />
      <div className="container-k relative z-10 py-16 sm:py-24 lg:py-32">
        <span className="cut-badge fade-up">{t("heroTag")}</span>
        <h1 className="font-display mt-5 text-4xl sm:text-5xl lg:text-6xl font-black leading-[1.05] fade-up" style={{ animationDelay: "80ms" }}>
          <span className="text-glow-red">{t("heroTitle1")}</span><br />
          <span className="text-white">{t("heroTitle2")}</span>
        </h1>
        <p className="mt-5 max-w-xl text-sm sm:text-base text-zinc-300 fade-up" style={{ animationDelay: "160ms" }}>{t("heroSub")}</p>
        <div className="mt-8 flex flex-wrap gap-3 fade-up" style={{ animationDelay: "240ms" }}>
          <a href="#shop" className="btn-crimson" data-testid="hero-shop-btn"><ShoppingBag size={16} /> {t("shopNow")}</a>
          <Link to="/topup" className="btn-ghost-blue" data-testid="hero-topup-btn"><Zap size={16} /> {t("topupNow")}</Link>
        </div>
      </div>
    </section>
  );
};

const Feeds = ({ restocks, orders }) => {
  const { t } = useLang();
  return (
    <section className="container-k grid gap-6 lg:grid-cols-2 mt-16">
      <div className="panel p-5" data-testid="restock-feed">
        <h2 className="section-h"><RefreshCw size={18} className="text-rasengan" /> {t("restock")}</h2>
        <div className="mt-4 flex flex-col divide-y divide-white/5">
          {restocks.length === 0 && <p className="text-sm text-zinc-500 py-3">{t("noneYet")}</p>}
          {restocks.map((p) => (
            <Link key={p.id} to={`/product/${p.id}`} className="flex items-center justify-between py-3 text-sm hover:text-rasengan transition-colors" data-testid={`restock-item-${p.id}`}>
              <span className="truncate">{p.name}</span>
              <span className="shrink-0 font-mono text-xs text-zinc-400">{p.stock} {t("pcs")} · {fmtDate(p.last_restock_at)}</span>
            </Link>
          ))}
        </div>
      </div>
      <div className="panel p-5" data-testid="recent-orders-feed">
        <h2 className="section-h"><ShoppingBag size={18} className="text-chidori" /> {t("recentOrders")}</h2>
        <div className="mt-4 flex flex-col divide-y divide-white/5">
          {orders.length === 0 && <p className="text-sm text-zinc-500 py-3">{t("noneYet")}</p>}
          {orders.map((o, i) => (
            <div key={i} className="flex items-center justify-between gap-3 py-3 text-sm">
              <span className="truncate"><b className="font-mono text-chidori">{o.buyer}</b> {t("bought2")} {o.product_name} ×{o.quantity}</span>
              <span className="shrink-0 font-mono text-xs text-zinc-400">{fmtDate(o.created_at)}</span>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

const Faq = ({ faq }) => {
  const { t } = useLang();
  return (
    <section className="container-k mt-16 mb-20" data-testid="faq-section">
      <h2 className="section-h">{t("faq")}</h2>
      <Accordion type="single" collapsible className="mt-4 panel px-5">
        {faq.map((f, i) => (
          <AccordionItem key={i} value={`f${i}`} className="border-white/10">
            <AccordionTrigger data-testid={`faq-item-${i}`} className="text-left hover:no-underline hover:text-crimson">{f.q}</AccordionTrigger>
            <AccordionContent className="text-zinc-400">{f.a}</AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </section>
  );
};

export default function Home() {
  const { t, lang } = useLang();
  const [cats, setCats] = useState([]);
  const [cat, setCat] = useState("");
  const [q, setQ] = useState("");
  const [products, setProducts] = useState(null);
  const [feeds, setFeeds] = useState({ restocks: [], orders: [], faq: [] });

  useEffect(() => {
    Promise.all([api.get("/categories"), api.get("/recent-restocks"), api.get("/recent-orders"), api.get("/settings")]).then(([c, r, o, s]) => {
      setCats(c.data);
      setFeeds({ restocks: r.data, orders: o.data, faq: s.data.faq });
    }).catch(() => toast.error("โหลดข้อมูลร้านไม่สำเร็จ กรุณารีเฟรช"));
  }, []);

  useEffect(() => {
    const h = setTimeout(() => {
      api.get("/products", { params: { category: cat || undefined, q: q || undefined } }).then((r) => setProducts(r.data));
    }, 250);
    return () => clearTimeout(h);
  }, [cat, q]);

  return (
    <div>
      <Hero />
      <section id="shop" className="container-k mt-12 scroll-mt-20">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
          <h2 className="section-h">{t("categories")}</h2>
          <label className="search-box md:w-80">
            <Search size={16} className="text-zinc-500" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} data-testid="product-search-input" className="bg-transparent outline-none flex-1 text-sm" />
          </label>
        </div>
        <div className="cat-scroll mt-4" data-testid="category-bar">
          <button onClick={() => setCat("")} className={`cat-pill ${cat === "" ? "cat-pill-active" : ""}`} data-testid="category-tab-all"><LayoutGrid size={15} /> {t("all")}</button>
          {cats.map((c) => {
            const Ic = ICONS[c.id] || Gift;
            return (
              <button key={c.id} onClick={() => setCat(c.id)} className={`cat-pill ${cat === c.id ? "cat-pill-active" : ""}`} data-testid={`category-tab-${c.id}`}>
                <Ic size={15} /> {lang === "th" ? c.name_th : c.name_en}
              </button>
            );
          })}
        </div>
        <div className="mt-6">
          {products && products.length === 0 ? (
            <div className="panel py-16 text-center" data-testid="no-products-message">
              <PackageOpen size={40} className="mx-auto text-crimson" />
              <p className="mt-4 font-display text-lg font-bold">{t("noProducts")}</p>
              <p className="mt-1 text-sm text-zinc-500">{t("noProductsSub")}</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5" data-testid="product-grid">
              {(products || []).map((p, i) => <ProductCard key={p.id} p={p} cats={cats} i={i} />)}
            </div>
          )}
        </div>
      </section>
      <Feeds restocks={feeds.restocks} orders={feeds.orders} />
      <Faq faq={feeds.faq} />
    </div>
  );
}
