import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getRequestSession } from "@/lib/auth";
import { getDatabase } from "@/lib/db";

async function identity(request: NextRequest) {
  const account = await getRequestSession();
  if (account) return { fan: "account:" + account.email };
  const existing = request.cookies.get("gora-fan")?.value;
  const token = existing && /^[a-f0-9-]{36}$/i.test(existing) ? existing : randomUUID();
  return { fan: "guest:" + token, token };
}

export async function GET(request: NextRequest) {
  const id = await identity(request);
  const db = await getDatabase();
  const rows = await db.all("SELECT fixture, kind, value FROM fan_responses WHERE fan=?", id.fan);
  const response = NextResponse.json(rows, {headers: {"Cache-Control":"private, no-store"}});
  if (id.token) response.cookies.set("gora-fan", id.token, {httpOnly:true, sameSite:"lax", secure:request.nextUrl.protocol==="https:", path:"/", maxAge:31536000});
  return response;
}

export async function PUT(request: NextRequest) {
  const id = await identity(request);
  const { fixture, kind, value } = await request.json().catch(() => null) ?? {};
  const invalid = () => NextResponse.json({error:"Revisa los datos e inténtalo de nuevo."}, {status:400});
  if (typeof fixture !== "string" || typeof value !== "string" || !["attendance","prediction","mvp","voice","photo"].includes(kind)) return invalid();
  const db = await getDatabase();
  if(kind==="photo"){
    if(!/^photo:[a-f0-9-]{36}$/i.test(fixture) || value.length>700000 || !/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/.test(value))return invalid();
  } else if (kind === "voice") {
    if (fixture !== "club" || !value.trim() || value.length > 500) return invalid();
  } else {
    const game = await db.get("SELECT status,date,starters,events FROM matches WHERE id=?", fixture);
    if (!game) return invalid();
    if (kind === "mvp") {
      if (game.status !== "finished" || ![...JSON.parse(game.starters), ...JSON.parse(game.events).flatMap((e:{player:string;relatedPlayer?:string;type:string})=>e.type==="substitution"?[e.player,e.relatedPlayer]:[e.player])].includes(value) || !value) return invalid();
    } else {
      if (game.status !== "upcoming" || new Date(game.date).getTime() <= Date.now()) return invalid();
      if (kind === "attendance" ? !["yes",""].includes(value) : !/^\d{1,2}-\d{1,2}$/.test(value)) return invalid();
    }
  }
  if (value) await db.run("INSERT INTO fan_responses(fan,fixture,kind,value) VALUES(?,?,?,?) ON CONFLICT(fan,fixture,kind) DO UPDATE SET value=excluded.value",id.fan,fixture,kind,value.trim());
  else await db.run("DELETE FROM fan_responses WHERE fan=? AND fixture=? AND kind=?",id.fan,fixture,kind);
  const response = NextResponse.json({ok:true,fixture});
  if (id.token) response.cookies.set("gora-fan", id.token, {httpOnly:true,sameSite:"lax",secure:request.nextUrl.protocol==="https:",path:"/",maxAge:31536000});
  return response;
}
