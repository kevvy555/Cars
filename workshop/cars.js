// Side elevations share wheel and door geometry.
export function profile(estate) {
  const rear=estate?343:299
  const glass=estate?341:284
  return `<svg aria-hidden="true" viewBox="0 0 400 150" fill="none" stroke="#173741" stroke-width="2" stroke-linejoin="round">
  <ellipse cx="200" cy="130" rx="178" ry="6" fill="#123840" stroke="none" opacity=".12"/>
  <path fill="#f9f6df" d="M119 27Q121 19 151 19H${glass-19}Q${glass} 19 ${glass+4} 27Z"/>
  <path fill="var(--paint)" d="M31 114L${estate?'31 77Q31 69 43 69':'32 93Q33 69 52 69'}L96 65L119 27H${glass+4}L${rear+17} 67L${rear+25} 103Q${rear+26} 115 ${rear+14} 115H39Z"/>
  <path fill="#d9eced" d="M104 65L125 33H201V64ZM211 33H${glass-2}L${rear+9} 63H211Z"/>
  <path d="M147 33V64M100 69V107H206V28M33 73L${rear+17} 69M118 101H${rear-34}M185 76h11" />
  <path stroke="#f8eac6" d="M37 81L${rear+16} 77M118 110H${rear-33}"/>
  <path fill="#fff8ce" d="M31 79h9v16h-9z"/>
  <path fill="#b74326" d="M${rear+13} 80h8v17h-8z"/>
  <path fill="white" d="M24 104h26v7H24zM${rear+4} 104h26v7h-26z"/>
  ${[82,rear-26].map(x=>`<g transform="translate(${x} 108)">
  <path d="M-28 6a28 28 0 1 1 56 0" stroke-width="4"/>
  <circle r="23" fill="#162f39"/><circle r="15" fill="#f3f0dd"/>
  <circle r="10" stroke-width="4" stroke-dasharray="3 3"/><circle r="6" fill="#99aeb1"/></g>`).join('')}
  </svg>`
}
