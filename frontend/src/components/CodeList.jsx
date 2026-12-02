import { Copy } from "lucide-react";
import { toast } from "sonner";
import { useLang } from "@/lib/i18n";

export const CodeList = ({ items, prefix = "code" }) => {
  const { t } = useLang();
  const copy = (s) => { navigator.clipboard.writeText(s); toast.success(t("copied")); };
  return (
    <div className="flex flex-col gap-2">
      {items.map((c, i) => (
        <div key={i} className="code-row" data-testid={`${prefix}-${i}`}>
          <code className="font-mono text-sm break-all whitespace-pre-wrap flex-1">{c}</code>
          <button onClick={() => copy(c)} className="chip-btn shrink-0" data-testid={`${prefix}-copy-${i}`}><Copy size={13} /></button>
        </div>
      ))}
    </div>
  );
};
