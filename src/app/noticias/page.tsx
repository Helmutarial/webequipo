"use client";
import {useEntryState} from "@/components/return-link";

import { ChevronDown, Funnel } from "lucide-react";

import { NewsCard } from "@/components/news-card";
import { useNews } from "@/components/news-context";

const tagKey = (tag: string) => tag.trim().toLocaleLowerCase("es");

export default function NewsPage() {
  const { news, loading } = useNews();
  const [filter, setFilter] = useEntryState("filter","");
  const published = news.filter(item => item.published);
  const tags = [...new Set(["club","cumpleaños","jugadores","partidos",...published.map(item => tagKey(item.tag)).filter(Boolean)])]
    .sort((a, b) => a.localeCompare(b, "es"));
  const selected = tags.includes(filter) ? filter : "";
  const articles = selected ? published.filter(item => tagKey(item.tag) === selected) : published;

  return <main className="content-page shell news-list">
    <span className="section-label">DESDE EL VESTUARIO</span>
    <h1>Noticias<span>.</span></h1>
    <p className="news-intro">Lo que pasa dentro y fuera del campo. Crónicas, goles y alguna que otra batallita. Porque no todo acaba con el pitido final.</p>
    <label className="news-filter">
      <Funnel size={17} aria-hidden /> Filtrar por etiqueta
      <strong aria-hidden>{selected ? selected[0].toLocaleUpperCase("es")+selected.slice(1) : "Todas"}</strong>
      <ChevronDown size={17} aria-hidden />
      <select value={selected} onChange={event => setFilter(event.target.value)} disabled={loading}>
        <option value="">Todas</option>
        {tags.map(tag => <option key={tag} value={tag}>{tag[0].toLocaleUpperCase("es") + tag.slice(1)}</option>)}
      </select>
    </label>
    <p role="status" className={articles.length && !loading ? "sr-only" : "muted"}>
      {loading ? "Cargando noticias…" : articles.length ? `${articles.length} noticias` : selected ? "Todavía no hay noticias con esta etiqueta." : "Todavía no hay noticias publicadas."}
    </p>
    {!loading && <div className="news-grid news-page-grid">
      {articles.map(item => <NewsCard key={item.id} item={item} />)}
    </div>}
  </main>;
}
