"use client";

import { ProfilePicker } from "./profile-picker";
import Link from "next/link";
import { usePathname } from "next/navigation";

const items = [
  { href: "/jornadas", label: "Jornadas" },
  { href: "/clasificacion", label: "Clasificación" },
];

type HeaderProps = {
  title: string;
  season: string;
  seasons: string[];
  onChange: (value: string) => void;
};

export function CompetitionHeader(props: HeaderProps) {
  return <>
    <SeasonIntro {...props} description="Cada jornada escribe una parte de nuestra historia. Sigue el calendario, los resultados y el camino que nos queda por recorrer." />
    <SeasonNav season={props.season} />
  </>;
}

export function SeasonIntro({title, season, seasons, onChange, description}: HeaderProps & {description:string}) {
  return (
    <div className="page-intro">
      <div><span className="section-label">COMPETICIÓN OFICIAL</span><h1>{title}<span>.</span></h1><p>{description}</p></div>
      <ProfilePicker filter label="Temporada" value={season} onChange={onChange}
        options={seasons.map(value => ({ value, label:value }))} />
    </div>
  );
}

export default function SeasonNav({season}: {season?: string}) {
  const pathname = usePathname();
  return <div className="section-tabs league-tabs">{items.map((item) => <Link className={pathname === item.href ? "active" : ""} aria-current={pathname === item.href ? "page" : undefined} href={season ? {pathname:item.href, query:{temporada:season}} : item.href} key={item.href}>{item.label}</Link>)}</div>;
}

