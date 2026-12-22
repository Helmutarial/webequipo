export function Laurel() {
  return <svg className="laurel" viewBox="0 0 64 58" fill="currentColor" aria-hidden>
    {[false,true].map(mirror=><g key={String(mirror)} transform={mirror ? "translate(64 0) scale(-1 1)" : undefined}>
      <path d="M40 55 Q-6 39 21 8" fill="none" stroke="currentColor" strokeWidth="1.4"/>
      {[[21,10,40],[16,16,7],[12,23,-22],[11,31,-43],[14,38,-62],[19,44,-81],[26,49,-98]].map(([x,y,a],i)=>
        <g key={i} transform={`translate(${x} ${y}) rotate(${a})`}>
          <path d="M0 0 Q-5 -5 0 -11 Q4 -5 0 0"/>
          {i>0 && <path d="M0 0 Q1 -6 8 -8 Q6 -1 0 0"/>}
        </g>)}
    </g>)}
  </svg>;
}

