// Ficha de Google Maps de la oficina de Viladecans, consultada el 16/12/2026.
const maps = "https://www.google.com/maps/search/?api=1&query=Vilafincas+Viladecans&query_place_id=ChIJDdDkdOmcpBIRGAcq-RqGzTI";

export default function Reviews() {
  return (
    <a className="vf-reviews" href={maps} target="_blank" rel="noopener noreferrer"
      title="Ver la ficha en Google Maps. Valoración consultada el 16 de diciembre de 2026.">
      <span className="vf-stars" aria-hidden="true">★★★★★</span>
      <strong>4,7/5</strong>
      <span>159 reseñas en Google</span>
    </a>
  );
}
