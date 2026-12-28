import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import { redirect } from "next/navigation";
import { getRequestSession } from "@/lib/auth";
import "./reader.css";

const documentUrl = "/api/biblioteca/manual-practico";

export default async function ManualPractico() {
  if (!await getRequestSession()) redirect("/iniciar-sesion?next=/modelo/biblioteca/manual-practico");
  return <main className="manual-reader" aria-label="4-2-3-1 / Manual práctico">
    <Link className="manual-back" href="/modelo?vista=biblioteca" replace aria-label="Volver a Biblioteca"><ArrowLeft/></Link>
    <a className="manual-download" href={documentUrl} download aria-label="Descargar el PDF original"><Download/></a>
    {Array.from({length:19}, (_,index) => <img key={index} width={1273} height={1800}
      loading={index===0?"eager":"lazy"} src={documentUrl+"?pagina="+String(index+1).padStart(2,"0")}
      alt={"Manual práctico, página "+(index+1)+" de 19"}/>)}
  </main>;
}
