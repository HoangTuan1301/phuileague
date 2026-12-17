"use client";

import { MAX_VENUE_IMAGES } from "@sanbong/shared";
import { ImagePlus, Loader2, Star, X } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { uploadImage } from "@/lib/api";
import { imgUrl } from "@/lib/image";
import { cn } from "@/lib/utils";
import { useT } from "@/lib/i18n/client";

/** Chọn nhiều ảnh → nén trên trình duyệt → tải lên Media Service. Ảnh đầu tiên là ảnh đại diện. */
export function ImageUploader({
  images, onChange, min = 3, max = MAX_VENUE_IMAGES, error,
}: { images: string[]; onChange: (imgs: string[]) => void; min?: number; max?: number; error?: string }) {
  const tr = useT();
  const input = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);

  async function pick(files: FileList | null) {
    if (!files?.length) return;
    const list = [...files].slice(0, max - images.length);
    if (files.length > list.length) toast.info(tr("Tối đa {0} ảnh", max));
    setUploading(list.length);
    const urls: string[] = [];
    for (const f of list) {
      try { urls.push(await uploadImage(f, "venues")); } catch (e) { toast.error(`${f.name}: ${(e as Error).message}`); }
      setUploading((n) => n - 1);
    }
    onChange([...images, ...urls]);
    if (input.current) input.current.value = "";
  }

  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {images.map((src, i) => (
          <div key={src} className={cn("group relative aspect-[4/3] overflow-hidden rounded-xl ring-2", i === 0 ? "ring-volt" : "ring-transparent")}>
            <img src={imgUrl(src, 400, 300)} alt={tr("Ảnh {0}", i + 1)} className="h-full w-full object-cover" />
            {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-volt px-2 py-0.5 text-[11px] font-bold text-ink-950">{tr("Ảnh đại diện")}</span>}
            <div className="absolute inset-x-0 bottom-0 flex justify-end gap-1 bg-gradient-to-t from-black/60 p-2 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100">
              {i > 0 && (
                <button type="button" title={tr("Đặt làm ảnh đại diện")} onClick={() => onChange([src, ...images.filter((x) => x !== src)])}
                  className="grid size-8 place-items-center rounded-full bg-white/90 text-ink-900 hover:bg-white"><Star className="size-4" /></button>
              )}
              <button type="button" title={tr("Xóa ảnh")} onClick={() => onChange(images.filter((x) => x !== src))}
                className="grid size-8 place-items-center rounded-full bg-white/90 text-red-600 hover:bg-white"><X className="size-4" /></button>
            </div>
          </div>
        ))}
        {Array.from({ length: uploading }, (_, i) => (
          <div key={`u${i}`} className="grid aspect-[4/3] place-items-center rounded-xl bg-ink-100"><Loader2 className="size-6 animate-spin text-ink-400" /></div>
        ))}
        {images.length + uploading < max && (
          <button type="button" onClick={() => input.current?.click()}
            className={cn("flex aspect-[4/3] flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed text-sm font-semibold transition",
              error ? "border-red-300 text-red-600" : "border-ink-200 text-ink-500 hover:border-brand-400 hover:text-brand-700")}>
            <ImagePlus className="size-7" /> {tr("Thêm ảnh")}
          </button>
        )}
      </div>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden onChange={(e) => pick(e.target.files)} />
      <p className={cn("mt-2 text-xs", error ? "font-medium text-red-600" : "text-ink-500")}>
        {error ?? tr("Tối thiểu {0} ảnh ({1}/{2}). Ảnh tự được nén trước khi tải lên. Ảnh có viền xanh là ảnh đại diện.", min, images.length, max)}
      </p>
    </div>
  );
}
