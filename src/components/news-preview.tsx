"use client";

import { NewsCard } from "@/components/news-card";
import { useNews } from "@/components/news-context";

export default function NewsPreview() {
  const { news, loading } = useNews();
  if (loading) return <div className="news-grid"><p className="muted">Cargando noticias…</p></div>;
  return <div className="news-grid">{news.filter(item => item.published).slice(0, 3).map(item =>
    <NewsCard key={item.id} item={item} preview />
  )}</div>;
}
