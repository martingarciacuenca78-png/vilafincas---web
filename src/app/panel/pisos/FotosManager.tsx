"use client";

import { useRef, useState, useTransition } from "react";
import { updateFotos, uploadFoto } from "./actions";

/** Reduce la foto en el navegador (máx. 2000 px, WebP) para que suba rápido. */
async function shrink(file: File): Promise<File> {
  try {
    const bmp = await createImageBitmap(file);
    const scale = Math.min(1, 2000 / Math.max(bmp.width, bmp.height));
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * scale);
    c.height = Math.round(bmp.height * scale);
    c.getContext("2d")!.drawImage(bmp, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob | null>((r) => c.toBlob(r, "image/webp", 0.84));
    if (!blob) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
  } catch {
    return file;
  }
}

export default function FotosManager({ id, fotos: initial }: { id: string; fotos: string[] }) {
  const [fotos, setFotos] = useState(initial);
  const [msg, setMsg] = useState("");
  const [busy, setBusy] = useState(false);
  const [pending, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    let ok = 0;
    const list = [...files];
    for (let k = 0; k < list.length; k++) {
      setMsg(`Subiendo foto ${k + 1} de ${list.length}…`);
      const fd = new FormData();
      fd.set("id", id);
      fd.set("file", await shrink(list[k]));
      const r = await uploadFoto(fd);
      if (r.url) { ok++; setFotos((f) => [...f, r.url!]); }
      else { setMsg(r.error ?? "Error al subir."); setBusy(false); return; }
    }
    setMsg(`${ok} ${ok === 1 ? "foto subida" : "fotos subidas"} ✓`);
    setBusy(false);
    if (input.current) input.current.value = "";
  }

  function save(next: string[]) {
    const prev = fotos;
    setFotos(next);
    start(async () => {
      const r = await updateFotos(id, next);
      if (r.error) { setFotos(prev); setMsg(r.error); } else setMsg("Guardado ✓");
    });
  }
  const move = (i: number, d: number) => {
    const j = i + d;
    if (j < 0 || j >= fotos.length) return;
    const n = [...fotos];
    [n[i], n[j]] = [n[j], n[i]];
    save(n);
  };

  return (
    <section className="fotos-mgr">
      <div className="fm-head">
        <h2>Fotos <small>({fotos.length})</small></h2>
        <label className={`btn${busy ? " disabled" : ""}`}>
          {busy ? "Subiendo…" : "+ Añadir fotos"}
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple hidden disabled={busy} onChange={(e) => onFiles(e.target.files)} />
        </label>
      </div>
      <p className="muted">La primera foto es la portada del piso. Usa las flechas para cambiar el orden.</p>
      {msg && <p className="fm-msg" role="status">{msg}</p>}
      {fotos.length === 0 ? (
        <p className="panel-empty">Todavía no hay fotos. Pulsa «Añadir fotos» y elige varias a la vez desde el ordenador o el móvil.</p>
      ) : (
        <ol className="fm-grid">
          {fotos.map((f, i) => (
            <li key={f} className={i === 0 ? "cover" : ""}>
              {/* eslint-disable-next-line @next/next/no-img-element -- miniatura del panel */}
              <img src={f} alt={`Foto ${i + 1}`} loading="lazy" />
              {i === 0 && <span className="fm-cover">Portada</span>}
              <div className="fm-actions">
                <button type="button" onClick={() => move(i, -1)} disabled={i === 0 || pending} aria-label="Mover a la izquierda">←</button>
                {i > 0 && <button type="button" onClick={() => save([f, ...fotos.filter((x) => x !== f)])} disabled={pending}>Portada</button>}
                <button type="button" onClick={() => move(i, 1)} disabled={i === fotos.length - 1 || pending} aria-label="Mover a la derecha">→</button>
                <button type="button" className="del" disabled={pending} onClick={() => { if (confirm("¿Borrar esta foto?")) save(fotos.filter((x) => x !== f)); }} aria-label="Borrar foto">🗑</button>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
