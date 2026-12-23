"use client";

import { useAuth } from "./auth-context";
import { createContext, useCallback, useRef, useContext, useEffect, useState } from "react";
import { NewsItem } from "@/lib/news";

type NewsContextValue = { markRead:(id:string)=>Promise<void>; news: NewsItem[]; loading: boolean; refresh: (includeDrafts?: boolean) => Promise<void>; saveNews: (item: NewsItem) => Promise<void>; createNews: (item: Omit<NewsItem, "id" | "slug"> & { slug?: string }) => Promise<void>; deleteNews: (id: string) => Promise<void> };
const NewsContext = createContext<NewsContextValue | null>(null);

export function NewsProvider({ children }: { children: React.ReactNode }) {
  const [news, setNews] = useState<NewsItem[]>([]); const [loading, setLoading] = useState(true);
  const { session } = useAuth();
  const generation = useRef(0);
  const refresh = useCallback(async (includeDrafts = false) => {
    const current = ++generation.current;
    try {
      const response = await fetch(includeDrafts ? "/api/news?all=1" : "/api/news", {cache:"no-store"});
      if (!response.ok) return;
      const rows = await response.json();
      if (current === generation.current) setNews(rows);
    } catch { /* Retain the last feed when offline. */ }
    finally { if (current === generation.current) setLoading(false); }
  }, []);
  useEffect(() => {
    function reload() {
      if (!document.hidden) void refresh(window.location.pathname.startsWith("/admin"));
    }
    reload();
    document.addEventListener("visibilitychange",reload);
    return () => document.removeEventListener("visibilitychange",reload);
  }, [session,refresh]);
  const markRead = useCallback(async (id:string) => {
    try {
      const response = await fetch("/api/news",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id}),keepalive:true});
      if (response.ok) setNews(rows=>rows.map(row=>row.id===id ? {...row,unread:false} : row));
    } catch { /* Retry on the next visit. */ }
  }, []);
  const saveNews = async (item: NewsItem) => { const response = await fetch("/api/news", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) }); if (!response.ok) throw new Error("No se pudo guardar la noticia"); await refresh(true); };
  const createNews = async (item: Omit<NewsItem, "id" | "slug"> & { slug?: string }) => { const response = await fetch("/api/news", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(item) }); if (!response.ok) throw new Error("No se pudo crear la noticia"); await refresh(true); };
  const deleteNews = async (id: string) => { const response = await fetch(`/api/news?id=${encodeURIComponent(id)}`, { method: "DELETE" }); if (!response.ok) throw new Error("No se pudo borrar la noticia"); await refresh(true); };
  return <NewsContext.Provider value={{ markRead, news, loading, refresh, saveNews, createNews, deleteNews }}>{children}</NewsContext.Provider>;
}

export function useNews() { const value = useContext(NewsContext); if (!value) throw new Error("useNews debe usarse dentro de NewsProvider"); return value; }
