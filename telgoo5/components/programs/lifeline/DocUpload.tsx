"use client";
import { useEffect, useId, useState, type DragEvent } from "react";
import { Icon, IconButton } from "@/components/ui";
import { DrawGroup, DrawPath } from "@/components/viz";
import { uid } from "@/lib/format";
import { ACCEPT, fileError, fileSize, type DocMeta } from "@/lib/programs/lifeline";
import s from "./lifeline.module.css";

/** Turns real (or fake) File objects into storable metadata. Only names and sizes are kept. */
export function filesToMeta(files: File[]): { ok: DocMeta[]; errors: string[] } {
  const ok: DocMeta[] = [];
  const errors: string[] = [];
  for (const f of files) {
    const err = fileError(f);
    if (err) errors.push(err);
    else ok.push({ id: uid(), name: f.name, size: f.size, type: f.type || "application/octet-stream" });
  }
  return { ok, errors };
}

/** Builds fake File entries for the "Attach sample documents" test value. */
export function sampleFiles(kind: "proof" | "id", qualifyBy: "program" | "income"): File[] {
  const make = (name: string, bytes: number, type: string) => new File([new Uint8Array(bytes)], name, { type });
  if (kind === "id") return [make("drivers-license-front.jpg", 1_284_000, "image/jpeg")];
  return qualifyBy === "program"
    ? [make("snap-benefit-letter.pdf", 188_000, "application/pdf")]
    : [make("2025-tax-return.pdf", 412_000, "application/pdf"), make("pay-stub-november.jpg", 640_000, "image/jpeg")];
}

export function DocUpload({
  title,
  hint,
  examples,
  files,
  onAdd,
  onRemove,
  error,
}: {
  title: string;
  hint: string;
  examples: string[];
  files: DocMeta[];
  onAdd: (files: File[]) => string[];
  onRemove: (id: string) => void;
  error?: string;
}) {
  const id = useId();
  const [rejects, setRejects] = useState<string[]>([]);
  const [over, setOver] = useState(false);

  const take = (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setRejects(onAdd(Array.from(list)));
  };

  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setOver(false);
    take(e.dataTransfer.files);
  };

  return (
    <div className={s.upload}>
      <div className={s.uploadHead}>
        <h4 className={s.uploadTitle} id={`${id}-title`}>
          {title}
        </h4>
        <p className={s.uploadHint}>{hint}</p>
        <ul className={s.examples} aria-label="Examples">
          {examples.map((x) => (
            <li key={x}>{x}</li>
          ))}
        </ul>
      </div>

      <label
        className={s.drop}
        data-over={over || undefined}
        data-invalid={error ? true : undefined}
        onDragOver={(e) => {
          e.preventDefault();
          setOver(true);
        }}
        onDragLeave={() => setOver(false)}
        onDrop={onDrop}
      >
        <input
          id={id}
          type="file"
          accept={ACCEPT}
          multiple
          className="visually-hidden"
          aria-labelledby={`${id}-title ${id}-cta`}
          aria-describedby={error ? `${id}-err` : `${id}-types`}
          onChange={(e) => {
            take(e.target.files);
            e.target.value = "";
          }}
        />
        <span className={s.dropIcon} aria-hidden>
          <Icon name="doc" size={20} />
        </span>
        <span className={s.dropText}>
          <span className={s.dropCta} id={`${id}-cta`}>
            Choose files
          </span>
          <span className={s.dropTypes} id={`${id}-types`}>
            Photo or PDF · up to 10 MB each
          </span>
        </span>
      </label>

      {files.length ? (
        <ul className={s.fileList} aria-label={`${title}: attached files`}>
          {files.map((f) => (
            <li key={f.id} className={s.fileRow}>
              <DrawCheck />
              <span className={s.fileName}>
                <span className={s.fileNameText}>{f.name}</span>
                <span className={s.fileMeta}>
                  {f.type === "application/pdf" ? "PDF" : "Photo"} · <span className="tnum">{fileSize(f.size)}</span> · attached
                </span>
              </span>
              <IconButton icon="x" label={`Remove ${f.name}`} onClick={() => onRemove(f.id)} />
            </li>
          ))}
        </ul>
      ) : null}

      {rejects.length ? (
        <div className={s.fileError} role="alert">
          {rejects.map((r) => (
            <p key={r}>
              <Icon name="alert" size={16} /> {r}
            </p>
          ))}
        </div>
      ) : null}
      {error ? (
        <p className={s.fieldError} id={`${id}-err`} role="alert">
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** A check that draws itself in once, the moment a file is attached. */
export function DrawCheck({ size = 32 }: { size?: number }) {
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSeen(true), 40);
    return () => window.clearTimeout(t);
  }, []);
  return (
    <span className={s.drawCheck} style={{ width: size, height: size }} aria-hidden>
      <svg viewBox="0 0 32 32" width={size} height={size}>
        <DrawGroup seen={seen}>
          <DrawPath d="M16 3a13 13 0 1 1 0 26a13 13 0 1 1 0-26" duration={0.7} width={1.75} />
          <DrawPath d="M10 16.5l4.2 4.2L22.5 12" delay={0.45} duration={0.45} accent width={2.75} />
        </DrawGroup>
      </svg>
    </span>
  );
}
