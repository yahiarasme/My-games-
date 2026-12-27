const bulbs = [[202,39],[256,50],[312,40],[113,69],[166,90],[210,115],[277,114],[345,94],[401,68]]
const lights = [[110,229],[401,229]]

export function FrameDetails({ id }: { id: string }) {
  return <svg className="frame-details" viewBox="0 0 512 512" aria-hidden="true">
    {id === 'frame-tea' && [378,400].map((x,i) =>
      <path key={x} className="tea-steam" d={`M${x} 292 q-14 -14 0 -29 t0 -29`} style={{animationDelay: i * -1.2+'s'}}
        fill="none" stroke="#fff4d8" strokeWidth="8" strokeLinecap="round" />)}
    {id === 'frame-nile' && <g fill="none" stroke="#fff9dd" strokeWidth="8" strokeLinecap="round">
      <path className="water-line" d="M93 394Q128 353 170 391 M211 443 Q261 462 318 441 M333 389 Q382 354 412 395"/>
    </g>}
    {id === 'frame-falafel' && [[148,395],[241,416],[330,388]].map(([x,y],i)=>
      <ellipse key={x} cx={x} cy={y} rx="6" ry="11" className="sesame" fill="#ffea98" style={{animationDelay:-i*.65+'s'}} />)}
    {(id === 'frame-lantern' ? lights : id === 'frame-spark' ? bulbs : []).map(([x,y],i)=>
      <circle key={x} cx={x} cy={y} r={id === 'frame-spark'?13:19} className="frame-light" fill="#fffab2" style={{animationDelay:-i*.52+'s'}} />)}
    {id === 'frame-sun' && <>
      <circle cx="256" cy="71" r="37" className="frame-light" fill="#fff1a2"/>
      <path className="wing-light" d="M53 346 Q101 404 216 397 M459 346 Q411 404 296 397" fill="none" stroke="#fff6ba" strokeLinecap="round" strokeWidth="10"/>
    </>}
  </svg>
}
