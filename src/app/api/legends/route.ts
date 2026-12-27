import { randomUUID } from "node:crypto";
import { mkdir, writeFile, rm } from "node:fs/promises";
import path from "node:path";
import { getDatabase } from "@/lib/db";
import { getDataDirectory } from "@/lib/data-directory";
import { getRequestSession,isStaffRequest,isAdminRequest } from "@/lib/auth";
import { imageExtensions } from "@/lib/upload-images";

export async function GET(request:Request) {
  const db = await getDatabase();
  const admin=new URL(request.url).searchParams.has("admin");
  if(admin && !await isStaffRequest())return new Response(null,{status:403});
  const rows=await db.all(`SELECT l.* FROM club_legends l LEFT JOIN legend_roster r ON r.id=l.id
    ORDER BY r.display_order IS NULL, r.display_order, l.rowid`);
  if(admin){const profiles=await db.all("SELECT id,profile FROM legend_admin_profiles");for(const row of rows){const p=profiles.find(p=>p.id===row.id);row.profile=p?JSON.parse(p.profile):{}}}
  if(!admin){
    const session=await getRequestSession();
    const own=rows.find(row=>"legend:"+row.id===session?.playerId);
    if(own){
      const saved=await db.get("SELECT profile FROM legend_admin_profiles WHERE id=?",own.id);
      if(saved){const {comentarios,...profile}=JSON.parse(saved.profile);own.profile=profile;}
    }
  }
  return Response.json(rows,{
    headers: { "Cache-Control": "no-store" }
  });
}

const error = (message: string, status = 400) => Response.json({error:message}, {status});

export async function POST(request: Request) {
  if (!await isStaffRequest()) return error("Solo la junta puede editar las leyendas.",403);
  if (request.headers.get("sec-fetch-site") === "cross-site") return error("Origen no válido.",403);
  const form = await request.formData().catch(()=>null);
  if (!form) return error("Formulario no válido.");
  const text = (key:string) => String(form.get(key) ?? "").trim();
  const id = text("id"), name = text("name"), alias = text("alias");
  const number = text("number"), position = text("position"), bio = text("bio");
  if (!name || name.length>80 || alias.length>100 || !/^\d{0,3}$/.test(number) || position.length>60 || bio.length>12000)
    return error("Revisa los datos de la ficha.");
  const db = await getDatabase();
  const current = id ? await db.get<{photo:string}>("SELECT photo FROM club_legends WHERE id=?",id) : null;
  if (id && !current) return error("Leyenda no encontrada.",404);
  const profile=Object.fromEntries([...form.entries()].filter(([k])=>k.startsWith("profile.")).map(([k,v])=>[k.slice(8),String(v)]));
  if(Object.values(profile).some(v=>v.length>12000))return error("El texto supera el límite.");
  const board=!await isAdminRequest();
  if(board && !current)return error("Solo administración puede crear leyendas.",403);
  const protectedKeys=["Análisis","Claves de aprovechamiento","Precauciones","Encaje táctico"];
  if(board)for(const k of protectedKeys)delete profile[k];
  const file = form.get("photo");
  let photo = form.has("removePhoto") ? "" : current?.photo ?? "";
  const dir = path.join(getDataDirectory(),"uploads");
  if (file instanceof File && file.size) {
    if (!["image/jpeg","image/png","image/webp"].includes(file.type) || file.size>5*1024*1024)
      return error("Usa una foto JPG, PNG o WebP de hasta 5 MB.");
    const filename = "legend-"+randomUUID()+"."+imageExtensions[file.type];
    await mkdir(dir,{recursive:true});
    await writeFile(path.join(dir,filename),Buffer.from(await file.arrayBuffer()));
    photo = "/api/uploads/"+filename;
  }
  const key = id || randomUUID();
  if (id) {
    await db.run("UPDATE club_legends SET name=?,alias=?,number=?,position=?,bio=?,photo=? WHERE id=?",name,alias,number,position,bio,photo,id);
  } else {
    await db.run("INSERT INTO club_legends (name,alias,number,position,bio,photo,id) VALUES (?,?,?,?,?,?,?)",name,alias,number,position,bio,photo,key);
  }
  if (current?.photo.startsWith("/api/uploads/legend-") && current.photo!==photo)
    await rm(path.join(dir,path.basename(current.photo)),{force:true}).catch(()=>undefined);
  if(Object.keys(profile).length)await db.run("INSERT INTO legend_admin_profiles(id,profile) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET profile=json_patch(legend_admin_profiles.profile,excluded.profile)",key,JSON.stringify(profile));
  const saved=await db.get("SELECT profile FROM legend_admin_profiles WHERE id=?",key);
  return Response.json({id:key,name,alias,number,position,bio,photo,profile:saved?JSON.parse(saved.profile):{}});
}
