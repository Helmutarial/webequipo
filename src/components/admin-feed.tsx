"use client";

import { Cake, Clock, Search, Shield, Users } from "lucide-react";
import { useState } from "react";
import type { NewsItem } from "@/lib/news";

export const fold=(value:string)=>value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();

function Ball(){
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden>
    <circle cx="12" cy="12" r="10"/><path d="M12 7l5 4-2 5H9l-2-5zM12 7V4l-3-2m3 2 3-2M7 11 4 10 3 7m1 3-2 3m15-2 3-1 1-3m-1 3 2 3M9 16l-2 3-3-1m3 1 2 3m6-6 2 3 3-1m-3 1-2 3"/>
  </svg>;
}
const icons:Record<string,typeof Ball|typeof Shield>={Partidos:Ball,Club:Shield,Cumpleaños:Cake,Jugadores:Users,Junta:Shield,Pendientes:Clock};

export function FeedTools({subject,filters,query,search,filter,select,create}:{
  subject:string;filters:string[];query:string;search:(value:string)=>void;filter:string;select:(value:string)=>void;create?:()=>void;
}){
  return <>
    <div className="roster-tools">
      <label><Search size={18}/><input type="search" aria-label={"Buscar "+subject} placeholder={"Buscar "+subject+"…"} value={query} onChange={e=>search(e.target.value)}/></label>
      {create && <button className="save-button" onClick={create}>+ {subject==="noticia"?"Nueva noticia":"Nuevo equipo"}</button>}
    </div>
    <div className="feed-filters" aria-label={"Filtrar por "+subject}>
      {filters.map(label=>{
        const Icon=icons[label];
        return <button key={label} aria-pressed={filter===label} onClick={()=>select(label)}>{Icon && <Icon/>}{label}</button>;
      })}
    </div>
  </>;
}

const newsDate=new Intl.DateTimeFormat("es-ES",{day:"2-digit",month:"short",year:"numeric",timeZone:"UTC"});
const categories=["Todas","Partidos","Club","Cumpleaños","Jugadores"];
function category(tag:string){
  const key=fold(tag);
  return key.startsWith("jugador")?"Jugadores":key.startsWith("partido")?"Partidos":key.startsWith("cumple")?"Cumpleaños":"Club";
}

export function NewsFeed({news,edit}:{news:NewsItem[];edit:(item?:NewsItem)=>void}){
  const [query,search]=useState("");
  const [filter,select]=useState("Todas");
  const rows=news.filter(n=>(filter==="Todas" || category(n.tag)===filter) && fold(n.title+" "+n.tag+" "+n.excerpt).includes(fold(query)));
  return <div className="admin-feed">
    <FeedTools subject="noticia" filters={categories} {...{query,search,filter,select}} create={()=>edit()}/>
    <div className="feed-list articles-feed">
      {rows.map(item=>{
        const Icon=icons[category(item.tag)];
        const date=new Date(item.date);
        return <button className="feed-row" key={item.id} onClick={()=>edit(item)}>
          <span className="feed-picture"><Icon/></span>
          <span className="feed-copy"><span className="feed-tag">{item.tag}</span>
            <strong>{item.title}</strong>
            <small><i data-active={item.published}/>{item.published?"Publicada":"Borrador"} · {Number.isFinite(date.getTime())?newsDate.format(date).toUpperCase():item.date}</small>
          </span>
          <b>Editar →</b>
        </button>;
      })}
      {!rows.length && <p>Sin noticias para esta selección.</p>}
    </div>
  </div>;
}
