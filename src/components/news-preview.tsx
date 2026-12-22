"use client";

import { NewsCard } from "@/components/news-card";
import { useNews } from "@/components/news-context";

import { useTeam } from "@/components/team-context";

export default function NewsPreview() {
  const { players } = useTeam();
  const { news, loading } = useNews();
  if (loading) return <div className="news-grid"><p className="muted">Cargando noticias…</p></div>;
  return <div className="news-grid">{news.slice(0, 3).map((item) => {
    const subject = players.find(p => p.photo && item.title.toLowerCase().startsWith(p.name.toLowerCase() + " "));
    const image = item.image || subject?.photo;
    return <NewsCard key={item.id} item={item} image={image} preview />;
  })}</div>;
}
