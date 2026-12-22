export function PitchLines(){
  return <svg className="pitch-lines" aria-hidden viewBox="0 0 680 1050" preserveAspectRatio="none" fill="none" stroke="currentColor" strokeWidth="3">
    <path d="M0 525H680"/><circle cx="340" cy="525" r="91.5"/><circle cx="340" cy="525" r="4" fill="currentColor"/>
    {[0,180].map(angle=><g key={angle} transform={"rotate("+angle+" 340 525)"}>
      <path d="M138.4 0V165H541.6V0 M248.4 0V55H431.6V0 M267 165A91.5 91.5 0 0 0 413 165 M10 0A10 10 0 0 1 0 10 M670 0A10 10 0 0 0 680 10"/>
      <circle cx="340" cy="110" r="4" fill="currentColor"/>
    </g>)}
  </svg>;
}
