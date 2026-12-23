import {categories,maxMessage,maxSubject} from "@/lib/claims";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

async function account(){
  const session=await getRequestSession();
  if (!session) return;
  const db=await getDatabase();
  const user=await db.get("SELECT id,role,name FROM users WHERE email=? AND status='APPROVED'",session.email);
  if (user) return {db,id:user.id,admin:user.role==="ADMIN" && session.role==="ADMIN"};
}

export async function GET(){
  const reader=await account();
  if (!reader) return new Response(null,{status:403});
  const rows=await reader.db.all(`SELECT c.id,u.name,c.subject,c.category,c.body,c.created FROM club_claims c
    JOIN users u ON u.id=c.author_id WHERE ?=1 OR c.author_id=? ORDER BY c.id DESC`,Number(reader.admin),reader.id);
  return Response.json(rows,{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request:Request){
  const reader=await account();
  if (!reader) return new Response(null,{status:403});
  if (!request.headers.get("content-type")?.startsWith("application/json")) return new Response(null,{status:400});
  const input=await request.json().catch(()=>null);
  const text=typeof input?.body==="string" ? input.body.trim() : "";
  const subject=typeof input?.subject==="string" ? input.subject.trim() : "";
  if (!text || input.body.length>maxMessage || !subject || subject.length>maxSubject || !categories.includes(input.category))
    return new Response(null,{status:400});
  await reader.db.run("INSERT INTO club_claims(author_id,category,subject,body) VALUES(?,?,?,?)",reader.id,input.category,subject,text);
  return new Response(null,{status:201});
}
