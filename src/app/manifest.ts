import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aldapan Gora", short_name: "Aldapan", lang: "es", start_url: "/", scope: "/",
    display: "standalone", theme_color: "#0b0c0f", background_color: "#0b0c0f",
    icons: [192, 512].map(size => ({ src: "/aldapan-" + size + ".png?v=2", sizes: size + "x" + size, type: "image/png", purpose: "any" })),
  };
}
