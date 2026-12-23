"use client";

import Link from "next/link";
import {usePathname,useSearchParams,useRouter} from "next/navigation";
import {useEffect,useLayoutEffect,useState} from "react";

const here=()=>location.pathname+location.search+location.hash;
type Origin={url:string;y:number};
let pending:{to:string;from:Origin}|undefined;

function remember(fields:object){
  history.replaceState({...history.state,...fields},"",location.href);
}

// Only follow a back entry created by an actual internal link in this tab.
export function NavigationMemory(){
  const path=usePathname();
  const search=useSearchParams();
  useLayoutEffect(()=>{
    if(pending && pending.to===location.pathname+location.search){
      remember({clubFrom:pending.from});
      pending=undefined;
      window.dispatchEvent(new Event("club-origin"));
    }
  },[path,search]);

  useEffect(()=>{
    let stop=()=>{};
    function capture(e:MouseEvent){
      if(e.button||e.ctrlKey||e.metaKey||e.altKey||e.shiftKey)return;
      const link=e.target instanceof Element?e.target.closest<HTMLAnchorElement>("a[href]"):null;
      if(!link||link.target||link.origin!==location.origin||link.hasAttribute("download")||link.dataset.return)return;
      const to=link.pathname+link.search;
      if(to===location.pathname+location.search)return;
      stop();
      const from={url:here(),y:window.scrollY};
      remember({clubY:from.y});
      pending={to,from};
    }
    function restore(e:PopStateEvent){
      stop();
      pending=undefined;
      const y=e.state?.clubY;
      if(!Number.isFinite(y))return;
      // Lists and official fixtures can arrive after the router has painted.
      const move=()=>window.scrollTo({top:y,behavior:"instant"});
      const observer=new ResizeObserver(move);
      observer.observe(document.body);
      const frame=requestAnimationFrame(move);
      const timer=setTimeout(()=>stop(),3000);
      const events=["wheel","touchstart","pointerdown","keydown"];
      stop=()=>{
        cancelAnimationFrame(frame);
        clearTimeout(timer);
        observer.disconnect();
        events.forEach(name=>window.removeEventListener(name,stop));
      };
      events.forEach(name=>window.addEventListener(name,stop,{passive:true}));
    }
    document.addEventListener("click",capture,true);
    window.addEventListener("popstate",restore);
    return ()=>{stop();document.removeEventListener("click",capture,true);window.removeEventListener("popstate",restore)};
  },[]);
  return null;
}

export function useEntryState<T>(key:string,initial:T){
  const [value,setValue]=useState(initial);
  useLayoutEffect(()=>{setValue(history.state?.clubUI?.[key]??initial)},[key,initial]);
  return [value,(next:T)=>{
    remember({clubUI:{...history.state?.clubUI,[key]:next}});
    setValue(next);
  }] as const;
}

function label(url:string){
  const {pathname,searchParams}=new URL(url,location.origin);
  if(pathname==="/equipo")return searchParams.has("leyenda")?"a la ficha":searchParams.has("vista")?"a las leyendas":"a la plantilla";
  if(pathname.startsWith("/equipo/"))return "a la ficha";
  if(pathname.startsWith("/partidos/"))return searchParams.get("vista")==="alineacion"?"a la alineación":"al partido";
  return new Map([["/","a Inicio"],["/personal","a Mi perfil"],["/noticias","a Noticias"],["/jornadas","a Jornadas"],["/clasificacion","a Clasificación"],["/rankings","a Rankings"],["/vestuario","a Convocatorias"],["/admin","a Administración"],["/modelo","a Pizarra"]]).get(pathname)||"";
}

export function ReturnLink({fallback,caption,optional=false}:{fallback:string;caption:string;optional?:boolean}){
  const router=useRouter();
  const [origin,setOrigin]=useState<Origin>();
  useLayoutEffect(()=>{
    const update=()=>setOrigin(history.state?.clubFrom);
    update();
    window.addEventListener("club-origin",update);
    window.addEventListener("popstate",update);
    return ()=>{window.removeEventListener("club-origin",update);window.removeEventListener("popstate",update)};
  },[]);
  if(optional&&!origin)return null;
  return <Link className="text-link" data-return="true" href={origin?.url||fallback}
    onNavigate={e=>{if(origin){e.preventDefault();router.back()}}}>
    ← {origin?("Volver "+label(origin.url)).trim():caption}
  </Link>;
}
