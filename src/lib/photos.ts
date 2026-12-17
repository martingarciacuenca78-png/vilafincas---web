// Imágenes de ambiente. Las fichas publicadas usan exclusivamente las fotos de cada vivienda.
const u = (id: string) => `/fotos/${id}.webp`;

export const PHOTOS = {
  hero: { src: u("1729286285600-3cf0158abfb0"), alt: "Balcón con persianas verdes y plantas en un edificio de viviendas" },
  salon: { src: "/barrio/salon.webp", alt: "Ilustración de un salón familiar con salida al balcón" },
  calle: { src: "/barrio/paseo.webp", alt: "Ilustración de una calle peatonal con comercios y viviendas" },
  entrega: { src: u("1741156386380-0236c72eb6f9"), alt: "Entrega de las llaves de un piso" },
  firma: { src: u("1763729805496-b5dbf7f00c79"), alt: "Revisión de la documentación de la vivienda" },
  terraza: { src: u("1621550174911-5f090dda1313"), alt: "Terraza con vistas al barrio" },
  interior: { src: u("1502672260266-1c1ef2d93688"), alt: "Salón de una vivienda con luz natural" },
} as const;
