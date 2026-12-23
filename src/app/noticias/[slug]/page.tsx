"use client";
import {ReturnLink} from "@/components/return-link";

import { useEffect } from "react";
import { useParams } from "next/navigation";
import { useNews } from "@/components/news-context";
import { NewsMeta } from "@/components/news-card";

export default function NewsDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { news, loading, markRead } = useNews();
  const item = news.find((entry) => entry.slug === slug);

  useEffect(()=>{
    if (item?.unread && !loading) void markRead(item.id);
  },[item?.id,item?.unread,loading,markRead]);

  if (loading) return <main className="content-page shell"><p className="muted">Cargando…</p></main>;
  if (!item) return <main className="content-page shell"><h1>Noticia no encontrada<span>.</span></h1><ReturnLink fallback="/noticias" caption="Volver a noticias"/></main>;

  return <main className="content-page shell news-detail">
    <div className="news-detail-top">
      <ReturnLink fallback="/noticias" caption="Volver a noticias"/>
      <span className="section-label">{item.tag}</span>
    </div>
    <h1>{item.title}{!/[.!?…]$/.test(item.title.trim()) && <span>.</span>}</h1>
    <NewsMeta key={item.id} item={item} />
    {item.excerpt && <p className="news-lead">{item.excerpt}</p>}
    {item.image && <figure className="news-detail-image"><img src={item.image} alt={item.title} /></figure>}
    <div className="news-content">{item.content.split("\n").filter(p => p.trim()).map((paragraph, index) => <p key={index}>{paragraph}</p>)}</div>
  </main>;
}
