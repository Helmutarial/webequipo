"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useAuth } from "./auth-context";
import { TeamUser } from "@/lib/users";

const UsersContext = createContext<{ users: TeamUser[]; pending:number; refreshUsers: () => Promise<void> }>({ users: [], pending:0, refreshUsers: async () => undefined });

export function UsersProvider({ children }: { children: React.ReactNode }) {
  const {session}=useAuth();
  const admin=session?.role==="ADMIN";
  const [pending,setPending]=useState(0);
  const [users, setUsers] = useState<TeamUser[]>([]);
  useEffect(()=>{
    setUsers([]);setPending(0);
    if(!admin)return;
    const controller=new AbortController();
    const check=async()=>{
      if(document.hidden)return;
      try{
        const res=await fetch("/api/users?pending",{cache:"no-store",signal:controller.signal});
        if(res.ok)setPending((await res.json()).pending);
      }catch{ /* Se reintenta al volver a la app. */ }
    };
    void check();
    const timer=setInterval(check,60000);
    document.addEventListener("visibilitychange",check);
    return ()=>{controller.abort();clearInterval(timer);document.removeEventListener("visibilitychange",check)};
  },[admin,session?.email]);
  const refreshUsers = async () => {
    if(!admin && session?.role!=="BOARD")return;
    const response = await fetch("/api/users", { cache: "no-store" });
    if (response.ok) {
      const list:TeamUser[]=await response.json();
      setUsers(list);setPending(list.filter(u=>u.status==="PENDING").length);
    }
  };
  return <UsersContext.Provider value={{users,pending,refreshUsers}}>{children}</UsersContext.Provider>;
}

export const useUsers = () => useContext(UsersContext);

export function PendingBadge(){
  const {pending}=useUsers();
  return pending>0?<span className="pending-count" aria-label={pending+" solicitudes pendientes"}>{pending}</span>:null;
}

