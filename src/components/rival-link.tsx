import Link from "next/link";
import { teamKey } from "@/lib/team-crests";

export function RivalLink({team,children}:{team:string;children:React.ReactNode}) {
  if(teamKey(team)==="ALDAPANGORAFC") return <>{children}</>;
  return <Link href={"/jornadas/rival/"+encodeURIComponent(team)} aria-label={"Información de "+team}>{children}</Link>;
}
