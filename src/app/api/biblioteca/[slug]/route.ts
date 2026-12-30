import { readFile } from "node:fs/promises";
import path from "node:path";
import { getRequestSession } from "@/lib/auth";
import { tacticalDocuments } from "@/lib/tactical-library";

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
  if (!await getRequestSession()) return new Response(null, { status: 403 });
  const { slug } = await params;
  const document = tacticalDocuments.find(item => item.slug === slug);
  if (!document) return new Response(null, { status: 404 });
  const page = new URL(request.url).searchParams.get("pagina");
  if (page !== null) {
    if (!/^\d{2}$/.test(page) || Number(page) < 1 || Number(page) > document.pages) return new Response(null, {status:404});
    const bytes = await readFile(path.join(process.cwd(),"resources","biblioteca",slug,"pagina-"+page+".jpg"));
    return new Response(new Uint8Array(bytes), {headers:{"Content-Type":"image/jpeg","Cache-Control":"private, no-store"}});
  }
  const filename = document.filename;
  const bytes = await readFile(path.join(process.cwd(), "resources", "biblioteca", filename));
  return new Response(new Uint8Array(bytes), { headers: {
    "Content-Type": "application/pdf",
    "Content-Disposition": `attachment; filename="${slug}-manual.pdf"; filename*=UTF-8''${encodeURIComponent(filename)}`,
    "Cache-Control": "private, no-store",
  } });
}
