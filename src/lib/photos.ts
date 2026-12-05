// Fotos provisionales de Unsplash (licencia gratuita). Sustituir por fotos reales de VILAFINCAS.
const u = (id: string) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&q=80`;

export const PHOTOS = {
  hero: { src: u("1729286285600-3cf0158abfb0"), alt: "Balcón con persianas verdes y plantas en un edificio de viviendas" },
  salon: { src: u("1583847268964-b28dc8f51f92"), alt: "Salón luminoso con grandes ventanales" },
  villa: { src: u("1512917774080-9991f1c4c750"), alt: "Vivienda moderna con piscina" },
  barcelona: { src: u("1583422409516-2895a77efded"), alt: "Vista aérea del Eixample de Barcelona" },
  sagrada: { src: u("1759941030423-728417b4bd41"), alt: "Barcelona con la Sagrada Familia al fondo" },
  playa: { src: u("1695402594600-6501fbcd6d98"), alt: "Vista aérea de una playa mediterránea" },
  interior: { src: u("1618221195710-dd6b41faaea6"), alt: "Salón con sofá blanco y madera" },
  casa: { src: u("1600596542815-ffad4c1539a9"), alt: "Casa blanca moderna bajo el cielo azul" },
  terraza: { src: u("1621550174911-5f090dda1313"), alt: "Terraza con mesa y sillas" },
} as const;
