"use client";

import { NewsCard } from "@/components/news-card";
import { useNews } from "@/components/news-context";

export default function NewsPage() { const { news, loading } = useNews(); return <main className="content-page shell"><span className="section-label">DESDE EL VESTUARIO</span><h1>Noticias<span>.</span></h1><p className="page-intro">Todo lo que pasa alrededor del Aldapan Gora.</p>{loading ? <p className="muted">Cargando noticias…</p> : <div className="news-grid news-page-grid">{news.map((item) => <NewsCard key={item.id} item={item} />)}</div>}</main>; }
