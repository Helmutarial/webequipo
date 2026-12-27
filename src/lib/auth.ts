import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getDatabase } from "@/lib/db";
import { Role } from "@/lib/team";

export type SessionProfile = { name: string; email: string; role: Role; playerId?: string; issuedAt?:number; playerView?: boolean };

const COOKIE_NAME = "aldapan_session";
const secret = () => process.env.AUTH_SECRET || "local-development-secret-change-me";

export function createSessionToken(profile: SessionProfile) {
  const payload = JSON.stringify({ email: profile.email, name: profile.name, role: profile.role, playerId: profile.playerId || "", issuedAt: Date.now() });
  const encodedPayload = Buffer.from(payload).toString("base64url");
  const signature = createHmac("sha256", secret()).update(encodedPayload).digest("base64url");
  return `${encodedPayload}.${signature}`;
}

export function getSessionFromToken(token: string | undefined): SessionProfile | null {
  if (!token) return null;
  const [encodedPayload, signature] = token.split(".");
  if (!encodedPayload || !signature) return null;
  try {
    const payloadText = Buffer.from(encodedPayload, "base64url").toString("utf8");
    const expected = createHmac("sha256", secret()).update(encodedPayload).digest("base64url");
    if (signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected))) {
      const payload = JSON.parse(payloadText);
      const email = String(payload.email || "").toLowerCase();
      const role = String(payload.role || "");
      if ((role === "ADMIN" || role === "NEWS_EDITOR" || role === "BOARD" || role === "FAN" || role === "USER") && email) return { email, issuedAt:Number(payload.issuedAt)||0, name: String(payload.name || "Usuario"), role: role as Role, playerId: String(payload.playerId || "") };
    }

  } catch {
    return null;
  }
  return null;
}

export const viewCookie = "aldapan_player_view";

export async function getRequestSession(): Promise<SessionProfile | null> {
  const cookieStore = await cookies();
  const session = getSessionFromToken(cookieStore.get(COOKIE_NAME)?.value);
  if(!session) return null;
  const db=await getDatabase();
  const account=await db.get("SELECT name,role,playerId,session_epoch FROM users WHERE email=? AND status='APPROVED'",session.email);
  if(!account || account.role!==session.role || (session.issuedAt ?? 0)<account.session_epoch) return null;
  session.name=account.name;
  session.playerId=account.playerId || "";
  if (session.role === "ADMIN" && cookieStore.get(viewCookie)?.value === "1") {
    return { ...session, role:"USER", playerView:true };
  }
  return session;
}

export async function isAdminRequest() {
  const session = await getRequestSession();
  if (session?.role !== "ADMIN") return false;
  const database = await getDatabase();
  const user = await database.get<{ id: string }>("SELECT id FROM users WHERE email=? AND role='ADMIN' AND status='APPROVED'", session.email);
  return Boolean(user);
}

export async function isStaffRequest() {
  const session=await getRequestSession();
  return session?.role==="ADMIN" || session?.role==="BOARD";
}

export async function canCreateNewsRequest() {
  const session=await getRequestSession();
  return !!session && ["ADMIN","BOARD","NEWS_EDITOR"].includes(session.role);
}

export function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  if (!salt || !hash) return false;
  const candidate = scryptSync(password, salt, 64).toString("hex");
  return hash.length === candidate.length && timingSafeEqual(Buffer.from(hash), Buffer.from(candidate));
}

export const sessionCookie = COOKIE_NAME;

export async function reportReader() {
  const session = await getRequestSession();
  if (!session) return null;
  const db = await getDatabase();
  const account = await db.get<{role:Role;playerId:string|null}>(
    "SELECT role,playerId FROM users WHERE email=? AND status='APPROVED'", session.email);
  if (!account || account.role !== (session.playerView ? "ADMIN" : session.role)) return null;
  if (session.role === "ADMIN" || session.role==="BOARD") return {admin:true,playerId:account.playerId};
  if (!account.playerId || account.playerId !== session.playerId) return null;
  return {admin:false,playerId:account.playerId};
}
