"use client";

import {useEffect, useState} from "react";
import {Download} from "lucide-react";

export function ManualDownload({url,filename}:{url:string;filename:string}) {
  const [file,setFile] = useState<File | null>(null);
  const [preparing,setPreparing] = useState(true);
  useEffect(() => {
    if (!navigator.canShare || !(navigator.maxTouchPoints > 0)) { setPreparing(false); return; }
    const controller = new AbortController();
    async function prepare() {
      const response = await fetch(url,{signal:controller.signal});
      if (!response.ok || !response.headers.get("Content-Type")?.includes("application/pdf")) return;
      const pdf = new File([await response.blob()], filename,{type:"application/pdf"});
      if (!controller.signal.aborted && navigator.canShare({files:[pdf]})) setFile(pdf);
    }
    void prepare().catch(() => {}).finally(() => { if (!controller.signal.aborted) setPreparing(false); });
    return () => controller.abort();
  },[url,filename]);
  if (preparing) return <button className="manual-download" disabled aria-label="Preparando descarga"><Download/></button>;
  return <a className="manual-download" href={url} download={filename}
    aria-label="Guardar el PDF en el dispositivo" onClick={async event => {
      if (!file) return;
      event.preventDefault();
      try { await navigator.share({files:[file]}); }
      catch (error) {
        if (!(error instanceof DOMException && error.name === "AbortError")) window.location.assign(url);
      }
    }}><Download/></a>;
}
