"use client";

import { useState, type Dispatch, type SetStateAction } from "react";
import { ArrowLeft, ArrowRight, ImagesSquare, X } from "@phosphor-icons/react";

const MAX_PHOTOS = 10;
const MAX_SIDE = 1600;

/** Shrinks a photo in the browser. Redrawing it also drops its location data. */
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Couldn't read photo"))), "image/jpeg", 0.82)
  );
}

export default function PhotoPicker({
  emailId,
  baseUrl,
  photos,
  uploading,
  setUploading,
  onAdd,
  onReorder,
  onRemove,
}: {
  emailId: string;
  baseUrl: string;
  photos: string[];
  uploading: number;
  setUploading: Dispatch<SetStateAction<number>>;
  onAdd: (path: string) => void;
  onReorder: (photos: string[]) => void;
  onRemove: (path: string) => void;
}) {
  const [problem, setProblem] = useState("");

  async function add(files: File[]) {
    setProblem("");
    const room = MAX_PHOTOS - photos.length;
    if (files.length > room) setProblem(`Only ${MAX_PHOTOS} photos fit in one email.`);
    const chosen = files.slice(0, room);
    setUploading(chosen.length);
    for (const file of chosen) {
      try {
        const response = await fetch(`/admin/photos?email=${emailId}`, {
          method: "POST",
          headers: { "Content-Type": "image/jpeg" },
          body: await shrink(file),
        });
        const result = await response.json();
        if (!response.ok) throw new Error(result.error);
        onAdd(result.path);
      } catch (err) {
        console.error(err);
        setProblem("One of the photos didn't upload. Try adding it again.");
      }
      setUploading((n) => n - 1);
    }
  }

  function move(index: number, by: number) {
    const next = [...photos];
    [next[index], next[index + by]] = [next[index + by], next[index]];
    onReorder(next);
  }

  const small =
    "grid size-11 cursor-pointer place-items-center rounded-full hover:bg-white/15 disabled:opacity-30";

  return (
    <div>
      {(photos.length > 0 || uploading > 0) && (
        <ul className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((path, i) => (
            <li key={path} className="glass-row overflow-hidden rounded-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={baseUrl + path} alt={`Photo ${i + 1}`} className="aspect-4/3 w-full object-cover" />
              <div className="flex justify-between">
                <button type="button" className={small} disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move photo ${i + 1} earlier`}>
                  <ArrowLeft size={18} weight="bold" />
                </button>
                <button type="button" className={small} onClick={() => onRemove(path)} aria-label={`Remove photo ${i + 1}`}>
                  <X size={18} weight="bold" />
                </button>
                <button type="button" className={small} disabled={i === photos.length - 1} onClick={() => move(i, 1)} aria-label={`Move photo ${i + 1} later`}>
                  <ArrowRight size={18} weight="bold" />
                </button>
              </div>
            </li>
          ))}
          {Array.from({ length: uploading }, (_, i) => (
            <li key={i} className="skeleton aspect-4/3 rounded-2xl" />
          ))}
        </ul>
      )}
      <label className="chip focus-within:outline-2 focus-within:outline-offset-3 focus-within:outline-sun">
        <ImagesSquare size={20} aria-hidden="true" />
        {uploading > 0 ? "Uploading..." : "Add photos"}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={uploading > 0 || photos.length >= MAX_PHOTOS}
          onChange={(e) => {
            const files = [...(e.target.files ?? [])];
            e.target.value = "";
            void add(files);
          }}
        />
      </label>
      <p className="mt-3 text-sm text-chalk/75">Group photos only, and only kids whose parents are happy with photos.</p>
      {problem && <p role="alert" className="mt-2 text-sm font-semibold text-flare">{problem}</p>}
    </div>
  );
}
