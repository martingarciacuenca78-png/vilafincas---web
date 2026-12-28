import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/email";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/panel", "/api/", "/baja", "/para-ti/", "/cita/"] },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
