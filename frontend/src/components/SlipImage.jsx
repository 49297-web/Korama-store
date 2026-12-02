import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export const SlipImage = ({ topupId, className = "" }) => {
  const [src, setSrc] = useState(null);
  useEffect(() => {
    let url;
    api.get(`/topups/${topupId}/slip`, { responseType: "blob" }).then((r) => {
      url = URL.createObjectURL(r.data);
      setSrc(url);
    }).catch(() => setSrc(""));
    return () => url && URL.revokeObjectURL(url);
  }, [topupId]);
  if (src === null) return <div className={`animate-pulse bg-white/5 ${className}`} />;
  if (!src) return <div className={`grid place-items-center text-xs text-zinc-500 ${className}`}>โหลดสลิปไม่ได้</div>;
  return <a href={src} target="_blank" rel="noreferrer"><img src={src} alt="slip" className={`object-contain bg-black ${className}`} data-testid={`slip-image-${topupId}`} /></a>;
};
