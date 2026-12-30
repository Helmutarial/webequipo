import { ChevronRight, LockKeyhole, SquarePen } from "lucide-react";

export function TacticAction({title,children}:{title:string;children:React.ReactNode}) {
  return <details className="club-box tactic-action">
    <summary><SquarePen aria-hidden/><span><strong>{title}</strong><small><LockKeyhole aria-hidden/> Solo junta</small></span><ChevronRight aria-hidden/></summary>
    <div>{children}</div>
  </details>;
}
