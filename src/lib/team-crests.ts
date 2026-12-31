const normalize = (name: string) => name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]/gi, "").toUpperCase();

const crests: Record<string, string> = {
  "ALDAPANGORAFC": "/club-crest.png?v=3",
  "ALDAPANGORA": "/club-crest.png?v=3",
  "AULACF": "/team-crests/aula-cf.png",
  "ASOCIACIONALACRAN1997": "/team-crests/asociacion-alacran-1997.png",
  "ESTRELLACOJAFC": "/team-crests/estrella-coja-fc.png",
  "DRAGONESDELAVAPIESB": "/team-crests/dragones-de-lavapies-b.png",
  "ESCUELADEHORTALEZA": "/team-crests/escuela-de-hortaleza.png",
  "AVILAFC": "/team-crests/avila-fc.png",
  "BOSTONTURRADORES": "/team-crests/boston-turradores.png",
  "ACDMCAM": "/team-crests/acdm-cam.png",
  "ATLETICOJABALIS": "/team-crests/atletico-jabalis.png",
  "ATLETICOJABALIES": "/team-crests/atletico-jabalis.png",
  "MAKAKOSFC": "/team-crests/makakos-fc.png",
  "EFTEJAR": "/team-crests/ef-tejar.png",
  "TATOFC": "/team-crests/tato-fc.png",
};

export const getTeamCrest = (team: string) => crests[normalize(team)] || null;

const displayNames: Record<string,string> = {
  ALDAPANGORAFC:"Aldapan Gora FC", ALDAPANGORA:"Aldapan Gora", AULACF:"Aula C.F.",
  ATLETICOJABALIS:"Atlético Jabalís", ESTRELLACOJAFC:"Estrella Coja F.C.",
  BOSTONTURRADORES:"Boston Turradores", AVILAFC:"Ávila FC", MAKAKOSFC:"Makakos FC",
  ESCUELADEHORTALEZA:"Escuela de Hortaleza", TATOFC:"Tato F.C.", EFTEJAR:"E. F. Tejar",
  ACDMCAM:"A.C.D.M. C.A.M.", DRAGONESDELAVAPIESB:"Dragones de Lavapiés B",
  ASOCIACIONALACRAN1997:"Asociación Alacrán 1997"
};
export const teamLabel = (name:string) => displayNames[normalize(name)] ?? name;

export function teamKey(name:string) {
  const key=normalize(name);
  if (key==="ALDAPANGORA") return "ALDAPANGORAFC";
  if (key==="ATLETICOJABALIES") return "ATLETICOJABALIS";
  return key;
}
export const clubDirectory=Object.entries(displayNames)
  .filter(([id])=>id!=="ALDAPANGORA")
  .map(([id,name])=>({id,name,crest:crests[id]}));
export type ClubTeam=typeof clubDirectory[number] & {short?:string;website?:string;description?:string;analysis?:string;aliases?:string[]};
