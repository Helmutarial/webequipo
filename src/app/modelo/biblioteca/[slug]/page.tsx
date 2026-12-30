import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound, redirect } from "next/navigation";
import { getRequestSession } from "@/lib/auth";
import { ManualDownload } from "./manual-download";
import { tacticalDocuments } from "@/lib/tactical-library";
import "./reader.css";

export const metadata = {
  appleWebApp: {capable:true, title:"Aldapan", statusBarStyle:"black-translucent" as const},
};

export default async function ManualReader({params}:{params:Promise<{slug:string}>}) {
  const {slug} = await params;
  const doc = tacticalDocuments.find(item => item.slug === slug);
  if (!doc) notFound();
  if (!await getRequestSession()) redirect("/iniciar-sesion?next=/modelo/biblioteca/"+doc.slug);
  const documentUrl = "/api/biblioteca/"+doc.slug;
  return <main className="manual-reader" aria-label={doc.title}>
    <Link className="manual-back" href="/modelo?vista=biblioteca" replace aria-label="Volver a Biblioteca"><ArrowLeft/></Link>
    <ManualDownload key={doc.slug} url={documentUrl} filename={doc.filename}/>
    {Array.from({length:doc.pages}, (_,index) => <img key={index} width={1273} height={1800}
      loading={index===0?"eager":"lazy"} src={documentUrl+"?pagina="+String(index+1).padStart(2,"0")}
      alt={doc.title+", página "+(index+1)+" de "+doc.pages}/>)}
  </main>;
}
