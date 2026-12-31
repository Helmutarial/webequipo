import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Aldapan Gora", short_name: "Aldapan", lang: "es", start_url: "/", scope: "/",
    display: "standalone", theme_color: "#0b0c0f", background_color: "#0b0c0f",
    icons: [{src:"/club-crest.png?v=3",sizes:"512x512",type:"image/png",purpose:"any"}],
  };
}
