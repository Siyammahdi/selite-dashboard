"use client";

import { useRef } from "react";
import { CloseIcon, ImageUploadIcon } from "@/components/ui/icons";

const MAX_DIMENSION = 1280;
const JPEG_QUALITY = 0.82;

function readFileAsImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Could not read file"));
    };
    img.src = url;
  });
}

/** Downscales and re-encodes the picked image to a reasonable size before it's stored as a
 * data URL — an unresized phone photo can be several megabytes, well past the server action
 * body-size limit, which is what made uploads fail intermittently depending on photo size. */
export async function readFileAsDataUrl(file: File, maxDimension = MAX_DIMENSION): Promise<string> {
  const img = await readFileAsImage(file);
  const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
  const width = Math.max(1, Math.round(img.width * scale));
  const height = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Could not process image");
  ctx.drawImage(img, 0, 0, width, height);

  return canvas.toDataURL("image/jpeg", JPEG_QUALITY);
}

export function ImageTile({
  src,
  onPick,
  onRemove,
  label = "Upload Image",
  maxDimension = MAX_DIMENSION,
}: {
  src?: string;
  onPick: (dataUrl: string) => void;
  onRemove?: () => void;
  label?: string;
  maxDimension?: number;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    onPick(await readFileAsDataUrl(file, maxDimension));
  }

  if (src) {
    return (
      <div className="group relative aspect-[105/86] overflow-hidden rounded-lg border border-stone bg-stone">
        {/* eslint-disable-next-line @next/next/no-img-element -- locally uploaded data: URLs, not optimizable assets */}
        <img src={src} alt="" className="size-full object-cover" />
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          aria-label="Replace image"
          className="absolute inset-0 flex items-center justify-center bg-ink/0 text-white opacity-0 transition group-hover:bg-ink/30 group-hover:opacity-100"
        >
          <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
          <span className="text-xs font-medium">Replace</span>
        </button>
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label="Remove image"
            className="absolute top-1 right-1 flex size-5 items-center justify-center rounded-full bg-ink/70 text-white opacity-0 transition group-hover:opacity-100"
          >
            <CloseIcon className="size-2.5" />
          </button>
        ) : null}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => inputRef.current?.click()}
      className="flex aspect-[105/86] flex-col items-center justify-center gap-1 rounded-lg border border-dashed border-stone bg-white text-ink/60 transition hover:border-forest hover:text-forest"
    >
      <input ref={inputRef} type="file" accept="image/*" className="hidden" onChange={handleFile} />
      <ImageUploadIcon className="size-5" />
      <span className="text-xs">{label}</span>
    </button>
  );
}
