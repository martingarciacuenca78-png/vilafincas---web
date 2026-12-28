"use server";

import { revalidatePath } from "next/cache";
import { supabaseAdmin } from "@/lib/db";
import { UUID } from "@/lib/busquedas";

/** Activa los avisos: solo con la clave que viaja en el email, para no escribir a quien no lo ha pedido. */
export async function activarAvisos(token: string, clave: string): Promise<boolean> {
  if (!UUID.test(token) || !UUID.test(clave)) return false;
  const { data } = await supabaseAdmin().from("busquedas").update({ confirmada_at: new Date().toISOString(), baja_at: null }).eq("token", token).eq("clave", clave).select("id");
  revalidatePath(`/para-ti/${token}`);
  return !!data?.length;
}

export async function pararAvisos(token: string): Promise<boolean> {
  if (!UUID.test(token)) return false;
  const { data } = await supabaseAdmin().from("busquedas").update({ baja_at: new Date().toISOString() }).eq("token", token).select("id");
  revalidatePath(`/para-ti/${token}`);
  return !!data?.length;
}
