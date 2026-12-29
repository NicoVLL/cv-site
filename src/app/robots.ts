import type { MetadataRoute } from "next";
import { sitemapAddress } from "@/addresses";

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: "*", allow: "/" }, sitemap: sitemapAddress };
}
