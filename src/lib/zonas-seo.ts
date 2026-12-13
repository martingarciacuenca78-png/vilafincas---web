/** Municipios con página propia "Vender piso en …" para aparecer en Google en búsquedas locales. */
export type ZonaSeo = { slug: string; nombre: string; nota: string };

export const ZONAS_SEO: ZonaSeo[] = [
  { slug: "viladecans", nombre: "Viladecans", nota: "Tenemos la oficina en Viladecans: conocemos sus barrios calle a calle." },
  { slug: "gava", nombre: "Gavà", nota: "Trabajamos tanto en el centro de Gavà como en Gavà Mar, dos mercados muy distintos con compradores distintos." },
  { slug: "castelldefels", nombre: "Castelldefels", nota: "En Castelldefels conviven pisos junto a la playa y casas unifamiliares: cada una necesita su propio precio y su propio comprador." },
  { slug: "sant-boi-de-llobregat", nombre: "Sant Boi de Llobregat", nota: "Sant Boi tiene mucha demanda de familias que buscan su primera vivienda bien comunicada con Barcelona." },
  { slug: "el-prat-de-llobregat", nombre: "El Prat de Llobregat", nota: "En El Prat valoramos cada vivienda según su barrio, su comunicación y los servicios que tiene cerca." },
  { slug: "cornella-de-llobregat", nombre: "Cornellà de Llobregat", nota: "Cornellà atrae a compradores que quieren estar a pocos minutos de Barcelona en metro o tranvía." },
  { slug: "hospitalet-de-llobregat", nombre: "L'Hospitalet de Llobregat", nota: "En L'Hospitalet los precios cambian mucho de un barrio a otro: por eso estudiamos las ventas de tu misma calle." },
  { slug: "barcelona", nombre: "Barcelona", nota: "Desde Viladecans también vendemos viviendas en Barcelona ciudad, con el mismo método y el mismo trato cercano." },
  { slug: "sitges", nombre: "Sitges", nota: "En Sitges hay compradores de primera y de segunda residencia: preparamos la venta pensando en ambos." },
  { slug: "begues", nombre: "Begues", nota: "En Begues predominan las casas con jardín: las fotos, el vídeo y el precio de salida marcan la diferencia." },
];

export const zonaSeo = (slug: string) => ZONAS_SEO.find((z) => z.slug === slug) ?? null;
