import { NextRequest, NextResponse } from "next/server";
import { after } from "next/server";
import { publishedNews } from "@/lib/push";
import { getDatabase } from "@/lib/db";
import { getRequestSession, canCreateNewsRequest, isAdminRequest } from "@/lib/auth";

const newsTag = (tag?: string) => !tag?.trim() || /^cumplea[ñn]os$/iu.test(tag.trim()) ? "CLUB" : tag.trim();
const fields = "id,title,slug,excerpt,content,tag,date,image,accent,published";
const mapNews = (item: Record<string, unknown>) => ({ ...item, unread: Boolean(item.unread), published: Boolean(item.published) });

async function readerId() {
  const session = await getRequestSession();
  if (!session) return null;
  const db = await getDatabase();
  const user = await db.get("SELECT id FROM users WHERE email=? AND status='APPROVED'", session.email);
  return user?.id ?? null;
}

export async function PATCH(request: NextRequest) {
  const reader = await readerId();
  if (!reader) return new Response(null,{status:403});
  const body = await request.json();
  if (typeof body?.id !== "string") return new Response(null,{status:400});
  const db = await getDatabase();
  await db.run("INSERT OR IGNORE INTO news_reads SELECT id,? FROM news WHERE id=? AND published=1",reader,body.id);
  return new Response(null,{status:204});
}

export async function GET(request: NextRequest) {
  const database = await getDatabase();
  const includeDrafts = request.nextUrl.searchParams.get("all") === "1" && await canCreateNewsRequest();
  const reader = await readerId();
  const rows = await database.all(`SELECT ${fields}, (? IS NOT NULL AND published=1
    AND EXISTS(SELECT 1 FROM news_publications WHERE news_id=news.id AND tracked=1)
    AND NOT EXISTS(SELECT 1 FROM news_reads WHERE news_id=news.id AND user_id=?)) AS unread
    FROM news ${includeDrafts ? "" : "WHERE published = 1"} ORDER BY date DESC, updated_at DESC`,reader,reader);
  return NextResponse.json(rows.map(mapNews),{headers:{"Cache-Control":"private, no-store"}});
}

export async function POST(request: NextRequest) {
  if (!(await canCreateNewsRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const body = await request.json();
  if (!body.title || !body.excerpt || !body.content) return NextResponse.json({ error: "Título, resumen y contenido son obligatorios" }, { status: 400 });
  const database = await getDatabase();
  const id = crypto.randomUUID();
  const slug = String(body.slug || body.title).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
  await database.run("INSERT INTO news (id,title,slug,excerpt,content,tag,date,image,accent,published,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,datetime('now'))", id, body.title, slug, body.excerpt, body.content, newsTag(body.tag), body.date || new Date().toISOString().slice(0, 10), body.image || "", body.accent || "gold", body.published === false ? 0 : 1);
  if(body.published !== false) after(()=>publishedNews(id,slug,body.title));
  return NextResponse.json({ ...body, id, slug, published: body.published !== false }, { status: 201 });
}

export async function PUT(request: NextRequest) {
  if (!(await canCreateNewsRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const body = await request.json();
  if (!body.id || !body.title) return NextResponse.json({ error: "Faltan datos" }, { status: 400 });
  const database = await getDatabase();
  const previous = await database.get<{published:number}>("SELECT published FROM news WHERE id=?",body.id);
  await database.run("UPDATE news SET title=?,slug=?,excerpt=?,content=?,tag=?,date=?,image=?,accent=?,published=?,updated_at=datetime('now') WHERE id=?", body.title, body.slug, body.excerpt || "", body.content || "", newsTag(body.tag), body.date, body.image || "", body.accent || "gold", body.published ? 1 : 0, body.id);
  if(previous?.published===0 && body.published) after(()=>publishedNews(body.id,body.slug,body.title));
  return NextResponse.json({ ...body, published: Boolean(body.published) });
}

export async function DELETE(request: NextRequest) {
  if (!(await isAdminRequest())) return NextResponse.json({ error: "No autorizado" }, { status: 403 });
  const id = request.nextUrl.searchParams.get("id");
  if (!id) return NextResponse.json({ error: "Falta el identificador" }, { status: 400 });
  const database = await getDatabase();
  await database.run("DELETE FROM news WHERE id=?", id);
  return NextResponse.json({ ok: true });
}
