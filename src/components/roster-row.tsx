export function RosterRow({name,photo,detail,selected,inactive,onSelect}:{
  name:string; photo?:string; detail:string; selected:boolean; inactive?:boolean; onSelect:()=>void;
}) {
  return <button type="button" className={["admin-player",selected && "active",inactive && "inactive-player"].filter(Boolean).join(" ")} onClick={onSelect}>
    <span className="player-avatar">{name.slice(0,1)}{photo && <img key={photo} src={photo} alt="" onError={e=>{e.currentTarget.hidden=true}}/>}</span>
    <span><strong>{name}</strong><small>{detail}</small></span><b>Editar →</b>
  </button>;
}
