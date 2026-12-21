"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/amistosos", label: "Amistosos" },
  { href: "/jornadas", label: "Jornadas" },
  { href: "/clasificacion", label: "Clasificación" },
];

export default function SeasonNav() {
  const pathname = usePathname();
  return <div className="section-tabs league-tabs">{items.map((item) => <Link className={pathname === item.href ? "active" : ""} href={item.href} key={item.href}>{item.label}</Link>)}</div>;
}

