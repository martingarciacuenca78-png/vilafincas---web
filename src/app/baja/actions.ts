"use server";

import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/admin";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function darDeBaja(form: FormData) {
  const t = String(form.get("t") ?? "");
  if (!UUID.test(t)) redirect("/baja?estado=error");
  const { error } = await supabaseAdmin().from("leads").update({ seguimiento_baja: true }).eq("baja_token", t);
  if (error) {
    console.error("[baja] error", error.code, error.message);
    redirect(`/baja?t=${t}&estado=error`);
  }
  redirect("/baja?estado=ok");
}
