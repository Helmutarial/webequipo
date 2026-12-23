"use client";

import { Bell, ChevronRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useAuth } from "./auth-context";

type Item={title:string; detail:string; href:string};

type Vote = {candidate:string; votes:number};
type Poll = {state:"idle"|"open"|"closed"; results:Vote[]};

export function useHomePolls(game?:string) {
  const {session}=useAuth();
  const [open,setOpen]=useState(false);
  const [items,setItems]=useState<Item[]>();
  const [attendance,setAttendance]=useState<Item[]>([]);
  const [failed,setFailed]=useState(false);
  const [poll,setPoll]=useState<Poll>();
  useEffect(()=>{setItems(undefined);setAttendance([]);setPoll(undefined);},[session,game]);
  useEffect(()=>{

    let active=true;
    async function loadPoll(){
      if(!game)return;
      try {
        const response=await fetch("/api/mvp?game="+encodeURIComponent(game),{cache:"no-store"});
        if(response.ok){
          const value=await response.json();
          if(active)setPoll(value);
        }
      } catch { /* Keep the last known result until the next refresh. */ }
    }
    async function refresh(){
      if(document.hidden) return;
      void loadPoll();
      if(!session)return;
      try{
        const response=await fetch("/api/reminders?home",{cache:"no-store"});
        if(!response.ok) throw Error();
        const data=await response.json();
        if(active){setItems(data.items);setAttendance(data.attendance);setFailed(false);}
      }catch{if(active)setFailed(true);}
    }
    void refresh();
    document.addEventListener("visibilitychange",refresh);
    const timer=setInterval(refresh,60000);
    return ()=>{active=false;clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[session,game,open]);

  return {open,setOpen,attendance,items:session && !failed ? items : undefined,failed,poll};
}

export function PendingPoll({item}:{item?:Item}) {
  if(!item)return null;
  return <Link className="pending-poll" href={item.href} prefetch={false}>
    <strong>{item.title}</strong><span>{item.detail}</span><ChevronRight size={17}/>
  </Link>;
}

export function Reminders({items,failed,open,setOpen}:ReturnType<typeof useHomePolls>){
  const {session}=useAuth();
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  useEffect(()=>{
    if(!open)return;
    const close=(e:Event)=>{if(!root.current?.contains(e.target as Node))setOpen(false)};
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"){setOpen(false);trigger.current?.focus()}};
    document.addEventListener("pointerdown",close);
    document.addEventListener("focusin",close);
    document.addEventListener("keydown",esc);
    return ()=>{
      document.removeEventListener("pointerdown",close);
      document.removeEventListener("focusin",close);
      document.removeEventListener("keydown",esc);
    };
  },[open,setOpen]);
  const pending=session && !failed && items?.length;
  return <div ref={root} className="reminders">
    <button ref={trigger} aria-expanded={open} aria-controls="pending-items" aria-label={pending?"Recordatorios pendientes, "+pending:"Recordatorios"} onClick={()=>setOpen(!open)}>
      <Bell size={22} aria-hidden/>{!!pending && <i/>}
    </button>
    <section hidden={!open} id="pending-items">
      <h2>Recordatorios</h2>
      {!session ? <Link href="/iniciar-sesion">Inicia sesión para ver tus pendientes →</Link> :
        failed ? <p>No se pudieron cargar los recordatorios.</p> :
        !items ? <p>Consultando…</p> : !items.length ? <p>Estás al día.</p> :
        items.map(item=><Link key={item.href} href={item.href} prefetch={false}>
          <div>{item.title}<small>{item.detail}</small></div><ChevronRight size={17}/>
        </Link>)}
      <Link href="/personal#avisos" onClick={()=>setOpen(false)}>Preferencias de notificación<ChevronRight size={17}/></Link>
    </section>
  </div>;
}
