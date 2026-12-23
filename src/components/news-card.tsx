"use client";

import Link from "next/link";
import { ChevronRight, Share } from "lucide-react";
import { useEffect, useState } from "react";
import type { NewsItem } from "@/lib/news";
import { useTeam } from "./team-context";

export function NewsMeta({ item }: { item: NewsItem }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timer);
  }, [copied]);

  async function share() {
    const url = new URL("/noticias/" + encodeURIComponent(item.slug), location.origin).href;
    if (navigator.share) {
      try {
        await navigator.share({ title: item.title, text: item.title, url });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      window.prompt("Copia el enlace de la noticia", url);
    }
  }

  return <div className="news-meta">
    <time dateTime={item.date}>{new Date(item.date + "T12:00:00").toLocaleDateString("es-ES", {
      day: "2-digit", month: "short", year: "numeric"
    }).toUpperCase()}</time>
    {item.published && <button type="button" onClick={share} aria-label={"Compartir " + item.title}>
      <Share size={17} strokeWidth={1.8} aria-hidden />
      <span role="status">{copied ? "Copiado" : "Compartir"}</span>
    </button>}
  </div>;
}

export function NewsCard({ item, preview = false }: {
  item: NewsItem; preview?: boolean;
}) {
  const { players } = useTeam();
  const image = item.image || players.find(player => player.photo &&
    item.title.toLowerCase().startsWith(player.name.toLowerCase() + " "))?.photo;
  return <article data-unread={item.unread || undefined} aria-label={item.unread ? "Noticia sin leer" : undefined} className={`news-card ${item.accent}`}>
    <div className="news-image">{image ? <img src={image} alt="" /> :
      <span>{item.accent === "gold" ? "AG" : item.accent === "dark" ? "✦" : "G"}</span>}</div>
    <div className="news-info">
      <span className="tag">{item.tag}</span>
      <h3><Link href={"/noticias/" + encodeURIComponent(item.slug)}>{item.title}</Link></h3>
      {!preview && <p>{item.excerpt}</p>}
      <NewsMeta item={item} />
    </div>
    <ChevronRight className="news-arrow" size={20} strokeWidth={1.5} aria-hidden />
  </article>;
}
