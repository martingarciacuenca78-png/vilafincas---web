import { TIPOS_PISO } from "@/lib/pisos";

const PRECIOS = [150000, 200000, 250000, 300000, 400000, 500000];
const eur = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

export type Filtros = { municipio?: string; tipo?: string; hab?: string; max?: string; orden?: string };

/** Buscador de viviendas (envía a /pisos con los filtros en la dirección). */
export default function SearchBar({ municipios, f = {}, full = false }: { municipios: string[]; f?: Filtros; full?: boolean }) {
  return (
    <form action="/pisos" className={`search glass${full ? " full" : ""}`} role="search">
      <label>
        <span>Zona</span>
        <select name="municipio" defaultValue={f.municipio ?? ""}>
          <option value="">Todas</option>
          {municipios.map((m) => <option key={m}>{m}</option>)}
        </select>
      </label>
      <label>
        <span>Tipo</span>
        <select name="tipo" defaultValue={f.tipo ?? ""}>
          <option value="">Todos</option>
          {TIPOS_PISO.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      {full && (
        <label>
          <span>Habitaciones</span>
          <select name="hab" defaultValue={f.hab ?? ""}>
            <option value="">Cualquiera</option>
            {[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n} o más</option>)}
          </select>
        </label>
      )}
      <label>
        <span>Precio máximo</span>
        <select name="max" defaultValue={f.max ?? ""}>
          <option value="">Sin límite</option>
          {PRECIOS.map((p) => <option key={p} value={p}>{eur.format(p)} €</option>)}
        </select>
      </label>
      {full && (
        <label>
          <span>Ordenar</span>
          <select name="orden" defaultValue={f.orden ?? ""}>
            <option value="">Destacados</option>
            <option value="precio-asc">Precio más bajo</option>
            <option value="precio-desc">Precio más alto</option>
            <option value="m2-desc">Más metros</option>
          </select>
        </label>
      )}
      <button className="btn" type="submit">Buscar</button>
    </form>
  );
}
