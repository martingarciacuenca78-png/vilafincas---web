import { SITE, ZONAS } from "@/lib/site";
import { PHOTOS } from "@/lib/photos";
import { SERVICIOS, eurosD, type DossierDatos } from "@/lib/dossier";
import s from "./Dossier.module.css";
import Logo from "@/components/Logo";

type Props = {
  d: DossierDatos;
  propietario: string;
  compradores: { zona: number; encajan: number };
  fecha: Date;
};

const fechaLarga = new Intl.DateTimeFormat("es-ES", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Madrid" });

function Marca({ claro = false }: { claro?: boolean }) {
  return <p className={`${s.marca} ${claro ? s.marcaClara : ""}`}><Logo /></p>;
}

function Pie({ n, total }: { n: number; total: number }) {
  return (
    <footer className={s.pie}>
      <span>Vilafincas · {SITE.direccion ?? SITE.ciudad}{SITE.telefono ? ` · ${SITE.telefono}` : ""}</span>
      <span>{n} / {total}</span>
    </footer>
  );
}

/** Presentación de captación: 7 páginas A4 apaisadas. Se ve igual en pantalla, en tablet y al imprimir o guardar en PDF. */
export default function Dossier({ d, propietario, compradores, fecha }: Props) {
  const total = 7;
  const nombre = propietario.split(" ")[0];
  const esPiso = d.tipo === "Piso";
  const eurM2Viv = d.precio_salida && d.m2 ? Math.round(d.precio_salida / d.m2) : null;
  const difZona = eurM2Viv && d.eur_m2_zona ? Math.round(((eurM2Viv - d.eur_m2_zona) / d.eur_m2_zona) * 100) : null;
  const rango = d.precio_min && d.precio_max && d.precio_max > d.precio_min ? { min: d.precio_min, max: d.precio_max } : null;
  const posSalida = rango && d.precio_salida
    ? Math.min(100, Math.max(0, ((d.precio_salida - rango.min) / (rango.max - rango.min)) * 100)) : null;
  const testigos = d.testigos.filter((t) => t.texto.trim());
  const servicios = d.servicios.filter((k) => k in SERVICIOS);
  const datosViv = [
    d.m2 && ["Superficie", `${d.m2} m²`],
    d.habitaciones != null && ["Habitaciones", String(d.habitaciones)],
    d.banos != null && ["Baños", String(d.banos)],
    d.planta && ["Planta", `${d.planta}${d.ascensor === true ? " con ascensor" : d.ascensor === false ? " sin ascensor" : ""}`],
    d.estado && ["Estado", d.estado],
  ].filter(Boolean) as [string, string][];

  return (
    <div className={s.dossier}>
      {/* 1. Portada */}
      <section className={`${s.page} ${s.portada}`}>
        <div className={s.portadaTxt}>
          <Marca claro />
          <p className={s.kicker}>Plan de venta</p>
          <h1>{esPiso ? "Su piso" : "Su vivienda"} en {d.municipio}: <em>cómo {esPiso ? "lo" : "la"} vamos a vender</em></h1>
          <p className={s.para}>Preparado para <b>{propietario}</b></p>
          {d.direccion && <p className={s.dir}>{d.direccion}</p>}
          <p className={s.fecha}>{fechaLarga.format(fecha)}{d.agente_nombre ? ` · ${d.agente_nombre}` : ""}</p>
        </div>
        <div className={s.portadaFoto}>
          {/* eslint-disable-next-line @next/next/no-img-element -- foto de la vivienda o, si aún no hay, una de ambiente */}
          <img src={d.foto ?? PHOTOS.hero.src} alt="" />
        </div>
      </section>

      {/* 2. Quiénes somos */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Quiénes somos</p></header>
        <h2>Una inmobiliaria <em>de aquí</em>, que conoce su barrio.</h2>
        <div className={s.cols2}>
          <div>
            <p className={s.lead}>Somos Vilafincas, con oficina a pie de calle en Viladecans. Vendemos viviendas en el Baix Llobregat y en toda el área de Barcelona, con método, datos reales del mercado y trato cercano.</p>
            {d.experiencia && <p className={s.txt}>{d.experiencia}</p>}
            <div className={s.chips}>{ZONAS.map((z) => <span key={z}>{z}</span>)}</div>
            {/* eslint-disable-next-line @next/next/no-img-element -- foto de ambiente */}
            <img className={s.ambiente} src={PHOTOS.hero.src} alt="" />
          </div>
          <ul className={s.hechos}>
            {d.google && <li><b>★ {d.google.split("·")[0].trim()}</b><span>{d.google.split("·").slice(1).join("·").trim() || "Opiniones de clientes"}</span></li>}
            {SITE.direccion && <li><b>Oficina</b><span>{SITE.direccion}</span></li>}
            {SITE.telefono && <li><b>Teléfono</b><span>{SITE.telefono}</span></li>}
            <li><b>Claridad</b><span>Cada paso explicado y por escrito. Sin letra pequeña.</span></li>
          </ul>
        </div>
        <Pie n={2} total={total} />
      </section>

      {/* 3. Su vivienda */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Su vivienda</p></header>
        <h2>Lo que vamos a <em>poner en valor</em></h2>
        <div className={d.foto ? s.cols2 : s.fichaSola}>
          <dl className={s.ficha}>
            <div><dt>Tipo</dt><dd>{d.tipo}</dd></div>
            <div><dt>Zona</dt><dd>{d.municipio}</dd></div>
            {datosViv.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}
            {d.extras.length > 0 && <div className={s.full}><dt>Extras</dt><dd>{d.extras.join(" · ")}</dd></div>}
          </dl>
          {d.foto && (
            <div className={s.vivFoto}>
              {/* eslint-disable-next-line @next/next/no-img-element -- foto subida por la agencia */}
              <img src={d.foto} alt="" />
            </div>
          )}
        </div>
        <Pie n={3} total={total} />
      </section>

      {/* 4. Valoración */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Valoración</p></header>
        <div className={s.valTop}>
          <div>
            <h2>¿Cuánto vale <em>su casa</em>?</h2>
            {d.precio_salida
              ? <p className={s.precio}><small>Precio de salida recomendado</small>{eurosD(d.precio_salida)}</p>
              : <p className={s.hueco}>Precio de salida: lo fijamos juntos en la reunión.</p>}
          </div>
          <ul className={s.kpis}>
            {rango && <li><b>{eurosD(rango.min)} – {eurosD(rango.max)}</b><span>Horquilla de mercado</span></li>}
            {eurM2Viv && <li><b>{eurosD(eurM2Viv)}/m²</b><span>Su vivienda a ese precio</span></li>}
            {d.eur_m2_zona && <li><b>{eurosD(d.eur_m2_zona)}/m²</b><span>Media de oferta en {d.municipio}{difZona != null ? ` (${difZona > 0 ? "+" : ""}${difZona} %)` : ""}</span></li>}
          </ul>
        </div>
        {rango && posSalida != null && (
          <div className={s.barra} aria-hidden>
            <div className={s.barraIn}><span className={s.marcador} style={{ left: `${posSalida}%` }} /></div>
            <div className={s.barraLbl}><span>{eurosD(rango.min)}<br /><small>venta rápida</small></span><span>{eurosD(rango.max)}<br /><small>precio alto, más tiempo</small></span></div>
          </div>
        )}
        {testigos.length > 0 && (
          <table className={s.testigos}>
            <thead><tr><th>Viviendas comparables en la zona</th><th>m²</th><th>Precio</th><th>€/m²</th><th>Situación</th></tr></thead>
            <tbody>
              {testigos.map((t, i) => (
                <tr key={i}>
                  <td>{t.texto}</td><td>{t.m2 ?? "—"}</td><td>{t.precio ? eurosD(t.precio) : "—"}</td>
                  <td>{t.precio && t.m2 ? eurosD(Math.round(t.precio / t.m2)) : "—"}</td><td>{t.situacion || "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <p className={s.nota}>Valoración orientativa a partir de precios de oferta de la zona y de viviendas comparables. No es una tasación oficial. Un precio de salida bien ajustado atrae más visitas las primeras semanas, que es cuando un anuncio tiene más fuerza.</p>
        <Pie n={4} total={total} />
      </section>

      {/* 5. Plan de marketing */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Plan de marketing</p></header>
        <h2>Lo que haremos para <em>venderla</em></h2>
        <ul className={s.servicios}>
          {servicios.map((k, i) => (
            <li key={k}><span className={s.num}>{i + 1}</span><div><b>{SERVICIOS[k].t}</b><p>{SERVICIOS[k].p}</p></div></li>
          ))}
        </ul>
        {compradores.zona > 0 && (
          <p className={s.banner}>
            Hoy tenemos <b>{compradores.zona} {compradores.zona === 1 ? "comprador" : "compradores"}</b> en nuestra base buscando en {d.municipio}
            {compradores.encajan > 0 ? <>, y <b>{compradores.encajan}</b> {compradores.encajan === 1 ? "encaja" : "encajan"} con su vivienda y su precio.</> : "."}
          </p>
        )}
        <Pie n={5} total={total} />
      </section>

      {/* 6. Calendario */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Paso a paso</p></header>
        <h2>Cómo será la venta, <em>semana a semana</em></h2>
        <ol className={s.timeline}>
          <li><b>Semana 1</b><p>Firmamos el encargo, revisamos la documentación (nota simple, certificado energético, IBI) y preparamos fotos{servicios.includes("tour") ? " y tour 3D" : ""}.</p></li>
          <li><b>Semana 1–2</b><p>Publicamos el anuncio y avisamos a los compradores de nuestra base que encajan.{servicios.includes("redes") ? " Arranca la campaña en redes." : ""}</p></li>
          <li><b>Cada semana</b><p>{servicios.includes("informe") ? "Le enviamos el informe con visitas al anuncio, contactos, visitas y opiniones." : "Le contamos cómo va: visitas, contactos y opiniones de los compradores."}</p></li>
          <li><b>Semana 4–6</b><p>Revisamos juntos los datos. Si hace falta ajustar algo (precio, fotos, texto) lo decidimos con números en la mano.</p></li>
          <li><b>Oferta y arras</b><p>Negociamos por usted, comprobamos la financiación del comprador y preparamos el contrato de arras.</p></li>
          <li><b>Notaría</b><p>Le acompañamos hasta la firma y la entrega de llaves.</p></li>
        </ol>
        <Pie n={6} total={total} />
      </section>

      {/* 7. Exclusiva y próximos pasos */}
      <section className={s.page}>
        <header className={s.head}><Marca /><p className={s.kicker}>Nuestra propuesta</p></header>
        <h2>Por qué <em>en exclusiva</em></h2>
        <div className={s.cols2}>
          <div>
          <ul className={s.porque}>
            <li><b>Un solo interlocutor.</b> Una persona responsable de su venta, que le informa y responde.</li>
            <li><b>Un solo precio en todas partes.</b> Su casa no aparece a precios distintos en cada portal, algo que hace dudar al comprador.</li>
            <li><b>Más inversión en su venta.</b> Fotos, tour, anuncios y tiempo de nuestro equipo dedicados a su vivienda.</li>
            <li><b>Compradores filtrados.</b> Menos visitas en balde y más seguridad en la operación.</li>
          </ul>
          <p className={s.pasosT}>Próximos pasos</p>
          <ol className={s.pasos}>
            <li>Firmamos el encargo de venta.</li>
            <li>Preparamos {esPiso ? "el piso" : "la vivienda"} y hacemos el reportaje.</li>
            <li>Publicamos y avisamos a nuestros compradores.</li>
          </ol>
          </div>
          <div className={s.propuesta}>
            <dl>
              <div><dt>Precio de salida</dt><dd>{d.precio_salida ? eurosD(d.precio_salida) : "A fijar juntos"}</dd></div>
              <div><dt>Honorarios</dt><dd>{d.honorarios ?? "Se acuerdan en la reunión"}</dd></div>
              {d.exclusiva_meses && <div><dt>Duración del encargo</dt><dd>{d.exclusiva_meses} {d.exclusiva_meses === 1 ? "mes" : "meses"}</dd></div>}
            </dl>
            {d.nota && <p className={s.notaPersonal}>{d.nota}</p>}
            <p className={s.contacto}>
              <b>{nombre}, ¿empezamos?</b><br />
              {d.agente_nombre ?? "El equipo de Vilafincas"}{d.agente_tel || SITE.telefono ? ` · ${d.agente_tel ?? SITE.telefono}` : ""}
            </p>
          </div>
        </div>
        <Pie n={7} total={total} />
      </section>
    </div>
  );
}
