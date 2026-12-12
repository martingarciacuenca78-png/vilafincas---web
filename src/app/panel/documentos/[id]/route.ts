import { getSession, supabaseAdmin } from "@/lib/admin";

/** Abre un documento privado: comprueba la sesión y redirige a un enlace temporal (1 minuto). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  if (!(await getSession())) return new Response("No autorizado", { status: 401 });
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) return new Response("No encontrado", { status: 404 });
  const db = supabaseAdmin();
  const { data } = await db.from("documentos").select("path,nombre").eq("id", id).maybeSingle();
  if (!data) return new Response("No encontrado", { status: 404 });
  const { data: s, error } = await db.storage.from("documentos").createSignedUrl(data.path, 60, { download: false });
  if (error || !s) return new Response("No se ha podido abrir el documento", { status: 500 });
  return Response.redirect(s.signedUrl, 302);
}
