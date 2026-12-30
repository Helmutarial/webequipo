import {redirect} from "next/navigation";
import {isAdminRequest} from "@/lib/auth";
export default async function AdminLayout({children}:{children:React.ReactNode}){
  if(!await isAdminRequest())redirect("/personal");
  return children;
}
