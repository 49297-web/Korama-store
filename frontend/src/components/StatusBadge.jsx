import { useLang } from "@/lib/i18n";

const STYLES = {
  pending: "text-amber-300 border-amber-500/40 bg-amber-950/40",
  approved: "text-emerald-300 border-emerald-500/40 bg-emerald-950/40",
  rejected: "text-red-300 border-red-500/40 bg-red-950/40",
};

export const StatusBadge = ({ status, testid }) => {
  const { t } = useLang();
  return <span data-testid={testid} className={`inline-block rounded-md border px-2 py-0.5 text-xs font-semibold ${STYLES[status] || ""}`}>{t(status)}</span>;
};
