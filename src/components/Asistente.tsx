"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import s from "./Asistente.module.css";
import type { ChatMsg, DatosAsistente } from "@/lib/asistente";

type Fase = "chat" | "consentimiento" | "guardando" | "guardado";

const SALUDO = "¡Hola! Soy el asistente virtual de VILAFINCAS. ¿Estás pensando en vender tu vivienda? Cuéntame en qué zona está y te ayudo a dar el primer paso.";
const SUGERENCIAS = ["Quiero vender mi piso", "¿Cuánto vale mi casa?", "¿Cuánto tarda en venderse?"];

/** Chat de IA 24/7 para propietarios. Se monta en toda la web salvo en el panel. */
export default function Asistente() {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const [teaser, setTeaser] = useState(false);
  const [msgs, setMsgs] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);
  const [datos, setDatos] = useState<DatosAsistente | null>(null);
  const [fase, setFase] = useState<Fase>("chat");
  const [acepto, setAcepto] = useState(false);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const oculto = path?.startsWith("/panel") || path?.startsWith("/dossier");

  const abrir = useCallback(() => {
    setOpen(true);
    setTeaser(false);
    sessionStorage.setItem("vf-asistente-visto", "1");
    setTimeout(() => inputRef.current?.focus(), 50);
  }, []);

  // Abrir desde cualquier enlace a #asistente.
  useEffect(() => {
    const check = () => { if (location.hash === "#asistente") { abrir(); history.replaceState(null, "", location.pathname + location.search); } };
    check();
    window.addEventListener("hashchange", check);
    return () => window.removeEventListener("hashchange", check);
  }, [abrir]);

  // En /vender, invitación discreta a los pocos segundos.
  useEffect(() => {
    if (!path?.startsWith("/vender") || sessionStorage.getItem("vf-asistente-visto")) return;
    const t = setTimeout(() => setTeaser(true), 7000);
    return () => clearTimeout(t);
  }, [path]);


  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" }); }, [msgs, fase, aviso]);

  const enviar = useCallback(async (texto: string) => {
    const t = texto.trim();
    if (!t || busy) return;
    setAviso(null);
    setInput("");
    const historial: ChatMsg[] = [...msgs, { role: "user", content: t.slice(0, 1500) }];
    setMsgs([...historial, { role: "assistant", content: "" }]);
    setBusy(true);
    let respuesta = "";
    let hayContacto = false;
    try {
      // El saludo inicial es solo visual: la conversación con la IA empieza en el primer mensaje del usuario.
      const res = await fetch("/api/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: historial }),
      });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        throw new Error(j.error || "Ahora mismo no puedo responder.");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += dec.decode(value, { stream: true });
        let i;
        while ((i = buf.indexOf("\n")) >= 0) {
          const raw = buf.slice(0, i); buf = buf.slice(i + 1);
          if (!raw) continue;
          const ev = JSON.parse(raw);
          if (ev.t === "text") {
            respuesta += ev.v;
            setMsgs([...historial, { role: "assistant", content: respuesta }]);
          } else if (ev.t === "contacto") {
            hayContacto = true; setDatos(ev.datos); setFase("consentimiento"); setAcepto(false);
          } else if (ev.t === "error") {
            setAviso(ev.v);
          }
        }
      }
    } catch (e) {
      setAviso(e instanceof Error ? e.message : "Ahora mismo no puedo responder.");
    } finally {
      // Sin texto: si hay resumen de datos, una frase de enlace; si no, quitamos la burbuja vacía.
      if (respuesta.trim()) setMsgs([...historial, { role: "assistant", content: respuesta }]);
      else if (hayContacto) setMsgs([...historial, { role: "assistant", content: "Revisa tus datos y, si están bien, confirma abajo." }]);
      else setMsgs(historial);
      setBusy(false);
    }
  }, [busy, msgs]);

  const confirmar = async () => {
    if (!datos || !acepto) return;
    setFase("guardando");
    setAviso(null);
    try {
      const res = await fetch("/api/asistente/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ datos, consentimiento: true }),
      });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || "No hemos podido guardar tus datos.");
      setFase("guardado");
      setMsgs((m) => [...m, { role: "assistant", content: `¡Perfecto, ${datos.nombre.split(" ")[0]}! Ya tenemos tu solicitud de valoración gratuita. Un agente de VILAFINCAS te llamará muy pronto. Si tienes cualquier otra duda, pregúntame.` }]);
    } catch (e) {
      setFase("consentimiento");
      setAviso(e instanceof Error ? e.message : "No hemos podido guardar tus datos.");
    }
  };

  const rechazar = () => {
    setFase("chat");
    setDatos(null);
    setMsgs((m) => [...m, { role: "assistant", content: "Sin problema, no he guardado tus datos. Si cambias de idea o tienes otra pregunta, aquí estoy." }]);
  };

  if (oculto) return null;

  return (
    <div className={s.root}>
      {teaser && !open && (
        <button className={s.teaser} onClick={abrir}>
          <b>¿Cuánto vale tu vivienda?</b> Pregúntame, te respondo al momento.
          <span className={s.teaserX} role="button" aria-label="Cerrar" onClick={(e) => { e.stopPropagation(); setTeaser(false); sessionStorage.setItem("vf-asistente-visto", "1"); }}>×</span>
        </button>
      )}
      {!open && (
        <button className={s.launch} onClick={abrir} aria-label="Abrir el asistente virtual">
          <span className={s.dot} aria-hidden />
          <svg viewBox="0 0 24 24" width="26" height="26" aria-hidden><path fill="currentColor" d="M12 3C6.5 3 2 6.9 2 11.7c0 2.4 1.1 4.6 3 6.2L4.3 21.5l4.2-2.1c1.1.3 2.3.5 3.5.5 5.5 0 10-3.9 10-8.7S17.5 3 12 3Zm-4 9.9a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm4 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Zm4 0a1.3 1.3 0 1 1 0-2.6 1.3 1.3 0 0 1 0 2.6Z"/></svg>
        </button>
      )}
      {open && (
        <section className={s.panel} role="dialog" aria-label="Asistente virtual de VILAFINCAS">
          <header className={s.head}>
            <div className={s.avatar} aria-hidden>V</div>
            <div className={s.title}>
              <b>Asistente VILAFINCAS</b>
              <span><i className={s.online} /> Disponible 24 h · respuesta con IA</span>
            </div>
            <button className={s.close} onClick={() => setOpen(false)} aria-label="Cerrar el chat">×</button>
          </header>

          <div className={s.list} ref={listRef} aria-live="polite">
            <p className={s.legal}>
              Este chat lo atiende una inteligencia artificial (Claude, de Anthropic). No escribas datos sensibles.
              Tus datos de contacto solo se guardan si das tu consentimiento. <Link href="/privacidad" target="_blank">Privacidad</Link>
            </p>
            <div className={`${s.msg} ${s.bot}`}>{SALUDO}</div>
            {msgs.map((m, i) => (
              <div key={i} className={`${s.msg} ${m.role === "user" ? s.user : s.bot}`}>
                {m.content || <span className={s.typing}><i /><i /><i /></span>}
              </div>
            ))}
            {msgs.length === 0 && (
              <div className={s.chips}>
                {SUGERENCIAS.map((q) => <button key={q} onClick={() => enviar(q)}>{q}</button>)}
              </div>
            )}

            {datos && (fase === "consentimiento" || fase === "guardando") && (
              <div className={s.card}>
                <b>Solicitud de valoración gratuita</b>
                <dl>
                  <dt>Nombre</dt><dd>{datos.nombre}</dd>
                  <dt>Teléfono</dt><dd>{datos.telefono}</dd>
                  {datos.email && (<><dt>Email</dt><dd>{datos.email}</dd></>)}
                  <dt>Vivienda</dt><dd>{datos.tipo}{datos.metros ? `, ${datos.metros} m²` : ""}</dd>
                  <dt>Zona</dt><dd>{datos.municipio}{datos.cp ? ` (${datos.cp})` : ""}</dd>
                  <dt>Plazo</dt><dd>{datos.plazo}</dd>
                </dl>
                <p className={s.rgpd}>
                  Responsable: VILAFINCAS. Finalidad: contactarte para valorar tu vivienda y ayudarte a venderla.
                  Base legal: tu consentimiento. Conservamos los datos mientras dure la gestión o hasta que pidas borrarlos.
                  Puedes ejercer tus derechos de acceso, rectificación, supresión y otros escribiéndonos. <Link href="/privacidad" target="_blank">Más información</Link>
                </p>
                <label className={s.check}>
                  <input type="checkbox" checked={acepto} onChange={(e) => setAcepto(e.target.checked)} />
                  <span>Acepto la política de privacidad y que VILAFINCAS me contacte por teléfono, WhatsApp o email sobre la valoración.</span>
                </label>
                <div className={s.cardBtns}>
                  <button className={s.primary} disabled={!acepto || fase === "guardando"} onClick={confirmar}>
                    {fase === "guardando" ? "Enviando…" : "Enviar y que me llamen"}
                  </button>
                  <button className={s.ghost} disabled={fase === "guardando"} onClick={rechazar}>No, gracias</button>
                </div>
              </div>
            )}
            {aviso && <p className={s.error}>{aviso}</p>}
          </div>

          <form className={s.form} onSubmit={(e) => { e.preventDefault(); enviar(input); }}>
            <textarea
              ref={inputRef}
              value={input}
              rows={1}
              maxLength={1500}
              placeholder={busy ? "Escribiendo…" : "Escribe tu mensaje"}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); enviar(input); } }}
              disabled={fase === "consentimiento" || fase === "guardando"}
              aria-label="Tu mensaje"
            />
            <button type="submit" disabled={busy || !input.trim()} aria-label="Enviar">
              <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden><path fill="currentColor" d="M3.4 20.4 21 12 3.4 3.6 3.4 10l12.6 2-12.6 2z"/></svg>
            </button>
          </form>
        </section>
      )}
    </div>
  );
}
