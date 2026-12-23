"use client";

import {useEffect,useState} from "react";
import {Trophy} from "lucide-react";
import {useAuth} from "./auth-context";
import type {Player} from "@/lib/team";

export function MvpCelebration({game,player}:{game:string;player:Player}){
  const {ready,session}=useAuth();
  const [visible,show]=useState(false);
  const [portrait,setPortrait]=useState(false);
  const {id,photo,name}=player;
  useEffect(()=>{
    if(!ready)return;
    let live=true;
    const key="aldapan-mvp:"+game+":"+id;
    async function start(){
      let loaded=false;
      if(photo){
        const image=new Image();
        image.src=photo;
        loaded=await Promise.race([image.decode().then(()=>true,()=>false),new Promise<false>(resolve=>setTimeout(()=>resolve(false),1800))]);
      }
      while(live&&(document.hidden||document.querySelector(".club-welcome"))){
        await new Promise(resolve=>setTimeout(resolve,100));
      }
      if(!live)return;
      if(session){
        try{
          const r=await fetch("/api/mvp",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({game,player:id,action:"seen"})});
          if(!r.ok||!(await r.json()).first)return;
        }catch{return}
      }else{
        try{
          if(localStorage.getItem(key))return;
          localStorage.setItem(key,"1");
        }catch{return}
      }
      if(live){setPortrait(loaded);show(true)}
    }
    const timer=setTimeout(start,0);
    return ()=>{live=false;clearTimeout(timer)};
  },[game,id,photo,ready,session]);
  useEffect(()=>{
    if(!visible)return;
    const end=setTimeout(()=>show(false),3100);
    return ()=>clearTimeout(end);
  },[visible]);
  if(!visible)return null;
  return <button className="mvp-fanfare" onClick={()=>show(false)} aria-label={"¡Enhorabuena, "+name+"! MVP del partido. Continuar"}
    onAnimationEnd={e=>{if(e.target===e.currentTarget)show(false)}}>
    <span>{portrait?<img alt="" src={photo}/>:name[0]}</span>
    <div><Trophy/>MVP DEL PARTIDO<strong>¡Enhorabuena, {name}!</strong></div>
  </button>;
}
