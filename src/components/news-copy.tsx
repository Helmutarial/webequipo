import { Fragment, useRef } from "react";
import { AlignCenter, Bold, Italic, Underline, List, ListOrdered, Link2 } from "lucide-react";

function inline(line:string) {
  return line.split(/(\*\*[^*]+\*\*|_[^_]+_|~[^~]+~|\[[^\]]+\]\(https?:\/\/[^\s)]+\))/g).map((part,i)=>{
    if(part.startsWith("**") && part.endsWith("**"))return <b key={i}>{part.slice(2,-2)}</b>;
    if(part.startsWith("_") && part.endsWith("_"))return <i key={i}>{part.slice(1,-1)}</i>;
    if(part.startsWith("~") && part.endsWith("~"))return <u key={i}>{part.slice(1,-1)}</u>;
    const link=part.match(/^\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)$/);
    return link?<a key={i} href={link[2]}>{link[1]}</a>:<Fragment key={i}>{part}</Fragment>;
  });
}
export function NewsCopy({value}:{value:string}) {
  const blocks:React.ReactNode[]=[];
  const lines=value.split("\n");
  for(let i=0;i<lines.length;i++) {
    const line=lines[i];
    if(!line.trim())continue;
    const prefix=line.startsWith("- ") ? /^- / : /^\d+\. /.test(line) ? /^\d+\. / : null;
    if(prefix) {
      const Tag=line.startsWith("- ")?"ul":"ol";
      const items=[line];
      while(i+1<lines.length && prefix.test(lines[i+1])) items.push(lines[++i]);
      blocks.push(<Tag key={i}>{items.map((item,k)=><li key={k}>{inline(item.replace(prefix,""))}</li>)}</Tag>);
    } else blocks.push(<p key={i} style={line.startsWith("| ")?{textAlign:"center"}:undefined}>{inline(line.replace(/^\| /,""))}</p>);
  }
  return <div className="news-content">{blocks}</div>;
}

export function NewsCopyEditor({value,onChange}:{value:string;onChange:(s:string)=>void}) {
  const input=useRef<HTMLTextAreaElement>(null);
  function insert(before:string,after:string,line=false) {
    const el=input.current;
    if(!el)return;
    const start=line?value.lastIndexOf("\n",el.selectionStart-1)+1:el.selectionStart;
    const end=el.selectionEnd;
    const content=value.slice(start,end);
    onChange(value.slice(0,start)+before+content+after+value.slice(end));
    requestAnimationFrame(()=>{el.focus();el.setSelectionRange(start+before.length,start+before.length+content.length);});
  }
  const actions=[
    ["Negrita",Bold,()=>insert("**","**")],["Cursiva",Italic,()=>insert("_","_")],["Subrayado",Underline,()=>insert("~","~")],
    ["Lista",List,()=>insert("- ","",true)],["Lista numerada",ListOrdered,()=>insert("1. ","",true)],["Centrar",AlignCenter,()=>insert("| ","",true)],
    ["Enlace",Link2,()=>{const url=window.prompt("Dirección del enlace (https://…)");if(url && /^https?:\/\/[^\s)]+$/.test(url))insert("[","]("+url+")");}],
  ] as const;
  return <div className="news-copy-editor"><label htmlFor="news-copy">Contenido</label><div role="toolbar" aria-label="Formato del contenido">{actions.map(([name,Icon,act])=><button type="button" aria-label={name} title={name} key={name} onClick={act}><Icon size={16}/></button>)}</div>
    <textarea id="news-copy" ref={input} rows={5} value={value} onChange={e=>onChange(e.target.value)}/></div>;
}
