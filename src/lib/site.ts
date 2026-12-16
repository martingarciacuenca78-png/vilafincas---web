// Datos de contacto de la agencia. Rellena lo que falte y se mostrará en toda la web.
export const SITE = {
  nombre: "Vilafincas",
  ciudad: "Viladecans (Barcelona)",
  direccion: "Carrer de la Mare de Déu de Montserrat, 125, 08840 Viladecans" as string | null,
  telefono: "936 37 57 77" as string | null,
  whatsapp: null as string | null, // p. ej. "34600000000" (sin + ni espacios)
  email: null as string | null,
  horario: null as string | null, // p. ej. "Lunes a viernes, 9:30 a 13:30 y 16:30 a 20:00"
  // Enlace del tour 3D de la oficina (Matterport, Kuula, CloudPano… o foto 360). Mientras sea null se ve un tour de ejemplo.
  tourOficina: null as string | null,
};

export const ZONAS = ["Viladecans", "Gavà", "Castelldefels", "Sant Boi", "El Prat", "Cornellà", "L'Hospitalet", "Barcelona", "Sitges", "Begues"];
