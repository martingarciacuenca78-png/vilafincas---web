/**
 * Noticias del mercado inmobiliario que se muestran en /noticias (y las 3 primeras en la portada).
 *
 * CÓMO CAMBIARLAS CADA MES
 * 1. Cambia EDICION (mes y año) y ACTUALIZADO (fecha del cambio).
 * 2. Sustituye la lista NOTICIAS por las 10 nuevas, de la más importante a la menos.
 *    Cada una lleva una foto (Unsplash con licencia gratuita o propia) y un id único,
 *    que es la dirección de su página: /noticias/<id>.
 * 3. Escribe titular y resumen con palabras propias (no copiar el texto de la noticia original)
 *    y enlaza siempre la fuente. Prioriza Catalunya, Barcelona y el Baix Llobregat.
 */

export type CategoriaNoticia = "Precios" | "Compraventas" | "Hipotecas" | "Alquiler" | "Normativa" | "Previsiones" | "Viladecans" | "Ayudas";

export type Noticia = {
  id: string;
  categoria: CategoriaNoticia;
  /** Foto de portada de la noticia (Unsplash, licencia gratuita, o propia). */
  foto: { src: string; alt: string };
  /** Fecha de la noticia original, AAAA-MM-DD. */
  fecha: string;
  titulo: string;
  resumen: string;
  /** Datos clave, en frases cortas. */
  claves: string[];
  /** Qué significa para quien compra o vende, en una o dos frases. */
  paraTi: string;
  fuente: string;
  url: string;
};

const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80`;

export const EDICION = "Diciembre 2026";
export const ACTUALIZADO = "2026-12-16";

export const NOTICIAS: Noticia[] = [
  {
    id: "precio-catalunya-t3-2026",
    foto: { src: u("1719574235175-5c08886d24fc"), alt: "Vista aérea del Eixample de Barcelona" },
    categoria: "Precios",
    fecha: "2026-12-01",
    titulo: "La vivienda en Catalunya, en su precio más alto desde 2008",
    resumen: "Según el informe trimestral de los Agentes de la Propiedad Inmobiliaria (API) de Catalunya, el precio medio subió un 8,7 % en un año en el tercer trimestre y llegó a 2.902 €/m².",
    claves: [
      "Provincia de Barcelona: 3.290 €/m² (+7,9 %).",
      "Vivienda nueva: 3.041 €/m², máximo histórico.",
      "Se vendieron 26.875 viviendas, un 3,1 % menos que hace un año.",
    ],
    paraTi: "Si tienes pensado vender, los precios siguen en máximos. Si compras, conviene llevar la financiación preparada porque hay poca oferta.",
    fuente: "API Catalunya, vía Navarra Información",
    url: "https://www.navarrainformacion.es/2026/12/01/el-precio-de-la-vivienda-subio-un-87-en-cataluna-en-el-tercer-trimestre-maximos-desde-2008/",
  },
  {
    id: "notarios-octubre-2026",
    foto: { src: u("1763729805496-b5dbf7f00c79"), alt: "Firma de una escritura en papel" },
    categoria: "Precios",
    fecha: "2026-11-26",
    titulo: "Los notarios sitúan a Catalunya como la comunidad donde más sube el precio",
    resumen: "Con datos de octubre, el Observatorio Notarial de la Vivienda calcula que el metro cuadrado en Catalunya está en 3.140 euros, un 20 % más que un año antes, la mayor subida de España.",
    claves: [
      "Media de España: 2.582 €/m² (+15,6 %).",
      "Las compraventas bajan un 19,2 % en Catalunya.",
      "Las hipotecas caen solo un 2,6 % en Catalunya, frente al 12,6 % en España.",
    ],
    paraTi: "Se venden menos pisos, pero más caros. Un precio de salida bien ajustado marca la diferencia para vender rápido.",
    fuente: "Observatorio Notarial, vía Qué!",
    url: "https://www.que.es/2026/11/26/precio-vivienda-barcelona-3140-euros/",
  },
  {
    id: "registradores-octubre-2026",
    foto: { src: u("1741156386380-0236c72eb6f9"), alt: "Entrega de las llaves de una vivienda" },
    categoria: "Compraventas",
    fecha: "2026-12-04",
    titulo: "Los registradores confirman el frenazo de las compraventas en octubre",
    resumen: "Los Registradores contabilizan en octubre 8.866 compraventas de vivienda en Catalunya, un 18,1 % menos que un año antes. Aun así, la caída es de las más suaves de España.",
    claves: [
      "España: 52.200 compraventas (−22,7 %).",
      "Hipotecas sobre vivienda en Catalunya: 7.756 (−10,6 %).",
      "Catalunya es la segunda comunidad con más operaciones, tras Andalucía.",
    ],
    paraTi: "Hay menos operaciones, así que el comprador compara más. Las viviendas bien presentadas y con buen precio son las que se venden.",
    fuente: "Colegio de Registradores, vía idealista/news",
    url: "https://www.idealista.com/news/inmobiliario/vivienda/2026/12/04/927808-los-registradores-confirman-el-cambio-de-tendencia-las-compraventas-y-las-hipotecas",
  },
  {
    id: "euribor-diciembre-2026",
    foto: { src: u("1626178793926-22b28830aa30"), alt: "Maqueta de una casa y una calculadora sobre una mesa" },
    categoria: "Hipotecas",
    fecha: "2026-12-14",
    titulo: "El Euríbor se mantiene en el 3,3 % y encarece las hipotecas variables",
    resumen: "El Euríbor a 12 meses ronda el 3,31 % de media en diciembre, igual que en noviembre y un punto más que hace un año. El Banco Central Europeo se reúne el 17 de diciembre.",
    claves: [
      "Diciembre de 2025: 2,27 %. Mínimo de 2026: 2,22 % en febrero.",
      "Ejemplo: 150.000 € a 25 años, revisión anual: unos 86 € más al mes.",
      "La decisión del BCE marcará el Euríbor de los primeros meses de 2027.",
    ],
    paraTi: "Si vas a comprar, compara hipoteca fija y variable antes de firmar. Te ayudamos a calcular la cuota real.",
    fuente: "Merca2",
    url: "https://www.merca2.es/2026/12/14/euribor-diciembre-2026-cuota-hipoteca-2576289/",
  },
  {
    id: "rdl-29-2026-alquiler",
    foto: { src: u("1450101499163-c8848c66ca85"), alt: "Persona firmando un contrato" },
    categoria: "Normativa",
    fecha: "2026-11-13",
    titulo: "Nuevas reglas del alquiler: lo que cambia para los propietarios",
    resumen: "El Real Decreto-ley 29/2026, en vigor desde el 8 de octubre y convalidado en noviembre, modifica la Ley de Arrendamientos Urbanos para reforzar la protección del inquilino.",
    claves: [
      "Hasta finales de 2027, sin acuerdo, la renta solo puede subir un 2 % al año.",
      "El inquilino puede pedir hasta dos años más de prórroga en ciertos contratos.",
      "Si se vende la vivienda alquilada, el inquilino tiene 30 días de derecho de tanteo.",
    ],
    paraTi: "Si tienes un piso alquilado y piensas venderlo, revisa el contrato antes: estas reglas afectan al precio y a los plazos.",
    fuente: "Area Real Estate",
    url: "https://areagestio.com/real-decreto-ley-29-2026-cambios-alquiler-cataluna/",
  },
  {
    id: "alquiler-barcelona-topes",
    foto: { src: u("1684677874461-e2b4bb4b1898"), alt: "Fachada de un edificio de viviendas con balcones" },
    categoria: "Alquiler",
    fecha: "2026-11-05",
    titulo: "Barcelona: el alquiler baja con los topes, pero hay menos pisos",
    resumen: "El alquiler medio de los contratos nuevos en Barcelona es de 1.140 € al mes, un 4,4 % menos que cuando entraron en vigor los topes en marzo de 2024. A la vez, la oferta de pisos se ha reducido.",
    claves: [
      "Anuncios de alquiler en la provincia: −22 % en casi dos años.",
      "Rentas: +0,7 % en zonas reguladas y +11 % fuera de ellas.",
      "Más de 850.000 contratos de alquiler activos en Catalunya.",
    ],
    paraTi: "Muchos propietarios que antes alquilaban ahora prefieren vender. Si es tu caso, te explicamos qué opción te deja más.",
    fuente: "Qué!, con datos de Incasòl y Fedea",
    url: "https://www.que.es/2026/11/05/precio-alquiler-barcelona-oferta-cae/",
  },
  {
    id: "previsiones-catalunya-2027",
    foto: { src: u("1578091436046-ecd3f4fe6992"), alt: "Bote con monedas ahorradas para comprar casa" },
    categoria: "Previsiones",
    fecha: "2026-11-05",
    titulo: "2027: los expertos esperan que los precios suban, pero más despacio",
    resumen: "Los profesionales consultados por idealista no prevén una bajada general del precio de la vivienda en Catalunya en 2027, sino una moderación de las subidas, con diferencias entre zonas.",
    claves: [
      "Forcadell y la Universitat de Barcelona prevén un 8 % menos de compraventas en España en 2027.",
      "Esperan que la subida de precios baje por debajo del 5 % a finales de 2027.",
      "El alquiler podría subir hasta un 4 % al año.",
    ],
    paraTi: "No se espera que el precio caiga. Esperar a vender no garantiza un precio mejor, y comprar más tarde puede salir más caro.",
    fuente: "idealista/news",
    url: "https://www.idealista.com/news/inmobiliario/vivienda/2026/11/05/918234-el-precio-de-la-vivienda-en-cataluna-perdera-velocidad-en-2027-las-previsiones-del",
  },
  {
    id: "ibi-pisos-turisticos-barcelona",
    foto: { src: u("1508939546992-1252a12b4299"), alt: "Calle estrecha con edificios de viviendas antiguos" },
    categoria: "Normativa",
    fecha: "2026-10-09",
    titulo: "Barcelona sube hasta un 150 % el IBI de los pisos turísticos",
    resumen: "El Ayuntamiento de Barcelona aprueba un recargo del IBI para las viviendas de uso turístico, que crece según cuántos pisos tenga el propietario. La ciudad mantiene su plan de acabar con estas licencias en noviembre de 2028.",
    claves: [
      "Un piso turístico: +50 %. Dos o tres: +100 %. Cuatro o más: +150 %.",
      "Hay unos 10.600 pisos turísticos en la ciudad.",
      "El Ayuntamiento prevé recaudar entre 7 y 8 millones al año.",
    ],
    paraTi: "Si tienes un piso turístico en Barcelona, conviene pensar ya qué harás con él antes de 2028.",
    fuente: "Ara",
    url: "https://es.ara.cat/sociedad/barcelona/barcelona-aprovecha-decretos-sanchez-sube-150-ibi-pisos-turisticos_1_5874334.html",
  },
  {
    id: "viladecans-llevant",
    foto: { src: u("1759044814280-e2b98b9609a6"), alt: "Grúa junto a un edificio de viviendas en construcción" },
    categoria: "Viladecans",
    fecha: "2026-07-07",
    titulo: "Viladecans: arranca la construcción de 146 pisos de alquiler asequible en Llevant",
    resumen: "El Incasòl ha empezado a construir 146 viviendas de alquiler asequible en el nuevo barrio de Llevant, que prevé más de 2.800 viviendas en total, 562 de ellas de alquiler protegido.",
    claves: [
      "Inversión de 19,4 millones de euros, con fondos europeos Next Generation.",
      "Pisos de dos y tres habitaciones, de 46 a 70 m².",
      "Llevant es uno de los mayores desarrollos de vivienda del Baix Llobregat.",
    ],
    paraTi: "Viladecans crece y atrae a nuevas familias. Es una buena señal para el valor de las viviendas de la zona.",
    fuente: "Llobregat Notícies",
    url: "https://llobregatnoticies.com/lincasol-inicia-la-construccio-de-146-habitatges-de-lloguer-assequible-al-sector-llevant/",
  },
  {
    id: "ayudas-jovenes-compra-catalunya",
    foto: { src: u("1758523671285-9ff3f4e0ff38"), alt: "Pareja joven entrando en su nueva casa con cajas de mudanza" },
    categoria: "Ayudas",
    fecha: "2026-12-09",
    titulo: "Comprar tu primera casa en Catalunya: impuestos y ayudas vigentes",
    resumen: "Al comprar vivienda de segunda mano en Catalunya se paga el Impuesto de Transmisiones (ITP), del 10 % en general. Los menores de 35 años y otros colectivos pueden pagar solo un 5 %, y hay ayudas para cubrir la entrada.",
    claves: [
      "ITP: 10 % hasta 600.000 €, y sube por tramos a partir de ahí.",
      "5 % para menores de 35 años con base imponible de hasta 36.000 €.",
      "Aval ICO del 20 % para jóvenes y familias con hijos, con requisitos de ingresos.",
    ],
    paraTi: "Antes de buscar piso, comprueba a qué tipo y ayudas tienes derecho. Te lo miramos sin compromiso.",
    fuente: "Rankia",
    url: "https://www.rankia.com/blog/mejores-hipotecas/7380436-itp-cataluna",
  },
];

export function fechaNoticia(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("es-ES", { day: "numeric", month: "long", year: "numeric" });
}

export function getNoticia(id: string): Noticia | undefined {
  return NOTICIAS.find((n) => n.id === id);
}
