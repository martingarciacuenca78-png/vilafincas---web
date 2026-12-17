import { EXTRAS, TIPOS_PISO } from "@/lib/pisos";
import Icon from "./Icon";

const PRECIOS = [150000, 200000, 250000, 300000, 400000, 500000, 750000, 1000000];
const eur = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 0 });

export type Filtros = { municipio?: string; tipo?: string; hab?: string; max?: string; orden?: string; extra?: string };

export default function SearchBar({ municipios, f = {}, full = false }: { municipios: string[]; f?: Filtros; full?: boolean }) {
  const fields = [
    { name: "municipio", label: "Ubicación", icon: "pin", all: "Todas las zonas", options: municipios.map(m => [m, m]) },
    { name: "tipo", label: "Tipo de vivienda", icon: "home", all: "Todos los tipos", options: TIPOS_PISO.map(t => [t, t]) },
    { name: "hab", label: "Habitaciones", icon: "bed", all: "Cualquiera", options: [1, 2, 3, 4].map(n => [String(n), n + " o más"]) },
    { name: "max", label: "Precio máximo", icon: "euro", all: "Sin límite", options: PRECIOS.map(p => [String(p), eur.format(p) + " €"]) },
    { name: "extra", label: "Equipamiento", icon: "check", all: "Cualquiera", options: EXTRAS },
    { name: "orden", label: "Ordenar por", icon: "down", all: "Destacados", options: [["precio-asc", "Precio más bajo"], ["precio-desc", "Precio más alto"], ["m2-desc", "Más metros"]] },
  ] as const;

  return (
    <form action="/pisos" className={full ? "search glass full" : "vf-search"} role="search">
      {fields.filter(field => full || (field.name !== "orden" && field.name !== "extra")).map(field => (
        <label key={field.name}>
          {!full && <Icon name={field.icon} size={22} />}
          <span>{field.label}</span>
          <select name={field.name} defaultValue={f[field.name] ?? ""}>
            <option value="">{field.all}</option>
            {field.options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
          </select>
          {!full && <Icon name="down" size={16} />}
        </label>
      ))}
      <button className="btn" type="submit"><Icon name="search" /> Buscar</button>
    </form>
  );
}
