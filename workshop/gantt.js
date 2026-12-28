// Calendar calculations use UTC days and inclusive job dates.
const dayMs = 86400000
const day = iso => Date.parse(iso) / dayMs
const asDate = d => new Date(d * dayMs)
const format = opts => new Intl.DateTimeFormat('en-GB',{timeZone:'UTC',...opts})
const shortDate = format({day:'numeric',month:'short'})
const month = format({month:'short'})
const fullDate = format({day:'numeric',month:'short',year:'numeric'})

export function calendar(rows, milestones, mode, weekly) {
  const dates = [...rows.flatMap(t=>t[mode]), ...milestones.map(m=>m.date)].map(day)
  const first = asDate(Math.min(...dates)), last = asDate(Math.max(...dates))
  const monday = d => day(d.toISOString()) - (d.getUTCDay()+6)%7
  const start = weekly ? monday(first) : Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1)/dayMs
  const end = weekly ? monday(last)+7 : Date.UTC(last.getUTCFullYear(), last.getUTCMonth()+1, 1)/dayMs
  const pct = n => 100*n/(end-start)
  const position = (a,b) => `left:${pct(a-start)}%;width:${pct(b-a)}%`
  const buckets=[]
  for(let a=start,b; a<end; a=b) {
    const d=asDate(a)
    b = weekly ? a+7 : Date.UTC(d.getUTCFullYear(), d.getUTCMonth()+1, 1)/dayMs
    buckets.push({a,b,style:position(a,b),label:(weekly?shortDate:month).format(d),
      title:fullDate.format(d)+' – '+fullDate.format(asDate(b-1))})
  }
  return {buckets, position, point:iso=>pct(day(iso)-start+0.5),
    range:fullDate.format(asDate(start))+' – '+fullDate.format(asDate(end-1))}
}

export function stages(rows,mode) {
  const groups = new Map()
  for(const t of [...rows].sort((a,b)=>a[mode][0].localeCompare(b[mode][0]))) {
    const title=t.stage||t.category
    const key=JSON.stringify([t.project,title])
    if(!groups.has(key)) groups.set(key,{title,project:t.project,items:[]})
    groups.get(key).items.push(t)
  }
  return [...groups.values()]
}

// Work windows do not specify shifts. Split effort evenly over their calendar days.
export function workload(rows,mode,buckets) {
  return buckets.map(({a,b})=>{
    let hours=0,unknown=false
    for(const t of rows){
      const start=day(t[mode][0]), end=day(t[mode][1])+1
      const overlap=Math.min(b,end)-Math.max(a,start)
      if(overlap<=0) continue
      if(t.hours==null) unknown=true
      else hours+=t.hours*overlap/(end-start)
    }
    return {hours,unknown}
  })
}

export function ganttChart({rows,mode,marks,weekly,people,esc,record,clashes}) {
  const cal=calendar(rows,marks,mode,weekly)
  const {buckets,position}=cal
  const span=t=>t[mode].map(s=>(t[mode][0].slice(0,4)===t[mode][1].slice(0,4)?shortDate:fullDate).format(asDate(day(s)))).filter((x,i,a)=>i===0||x!==a[0]).join(' – ')
  const personIds=t=>t.assigned.length?t.assigned:['']
  const staff=people.map(p=>p.id).concat('')
  const colour=id=>['#087865','#3d61ac','#97442d','#925785','#73621f'][staff.indexOf(id)%5]
  const name=id=>id?esc(record(id).name):'Unassigned'
  const dot=id=>`<i class="g-dot" style="background:${colour(id)}"></i>${name(id)}`
  const ticks=buckets.map(b=>`<i style="${b.style}"></i>`).join('')
  const track=html=>`<span class="g-track">${ticks}${html}</span>`
  const fmt=n=>String(Math.round(n*10)/10)
  const total=items=>{
    const n=items.reduce((s,t)=>s+(t.hours??0),0)
    return (n||items.every(t=>t.hours!=null)?fmt(n)+' h':'')+(items.some(t=>t.hours==null)?(n?' + ?':'Hours TBC'):'')
  }
  const bar=(t,id)=>`<i class="g-bar" title="${name(id)} · ${esc(t.title)} · ${span(t)} · ${total([t])}" style="${position(day(t[mode][0]),day(t[mode][1])+1)};background:${colour(id)}"></i>`
  const lanes=items=>track(staff.filter(id=>items.some(t=>personIds(t).includes(id))).map(id=>
    `<span class="g-lane">${items.filter(t=>personIds(t).includes(id)).map(t=>bar(t,id)).join('')}</span>`).join(''))
  const axis=`<div class="g-line g-axis"><div class="g-label">${cal.range}</div>${track(buckets.map(b=>`<b title="${b.title}" style="${b.style}">${b.label}</b>`).join(''))}</div>`
  const load=mode==='actual'?'':staff.map(id=>{
    const items=rows.filter(t=>personIds(t).includes(id))
    if(!items.length)return ''
    const cells=workload(items,mode,buckets)
    return `<div class="g-line g-load"><div class="g-label"><b>${dot(id)}</b>${total(items)}</div>${track(cells.map(({hours,unknown},j)=>{
      const b=buckets[j],value=(hours?fmt(hours):'')+(unknown?(hours?'+?':'?'):'')
      return `<b title="${name(id)} · ${b.title} · ${value||0} h" style="${b.style};color:${colour(id)};--heat:${Math.min(23,hours*(weekly?1.7:0.65))}%">${value||'·'}</b>`
    }).join(''))}</div>`
  }).join('')
  const pins=marks.length?`<div class="g-line g-pins"><div class="g-label">◆ &nbsp; Milestones</div>${track(marks.map(m=>
    `<a href="#milestone-${m.id}" data-mark="${m.id}" style="left:${cal.point(m.date)}%" title="${m.date} · ${esc(m.title)}" aria-label="${m.date} ${esc(m.title)}">◆</a>`).join(''))}</div>`:''
  function detail(t){
    const waiting=t.dependsOn.map(id=>record(id)).filter(r=>r[mode]&&r[mode][1]>t[mode][0])
    const issues=[clashes.has(t.id)?'Possible overlap with '+clashes.get(t.id).join(', '):'',
      waiting.length?'Starts before prerequisite ends · '+waiting.map(r=>r.id).join(', '):''].filter(Boolean)
    const fields=[
      ['Status',esc(t.state)],['Dates',t[mode].join(' → ')],['Owner',t.owner?name(t.owner):'Unassigned'],
      ['Prerequisites',t.dependsOn.map(id=>id+' '+esc(record(id).title)).join(', ')],
      ['Parts',t.parts.map(i=>i.quantity+' × '+esc(record(i.id).component.name)+(t.missing.includes(i.id)?' (pending)':'')).join(', ')],
      ['Resources',(t.resources??[]).map(name).join(', ')],['Acceptance',esc(t.criteria||'')],['Notes',esc(t.notes||'')]
    ]
    return `<details class="g-job"><summary class="g-line"><span class="g-label"><b>${issues.length?'⚠ ':''}${esc(t.title)}</b>
      <span>${personIds(t).map(dot).join(' ')} · ${span(t)} · ${mode==='actual'?t.id:total([t])}</span></span>${lanes([t])}</summary>
      <div class="g-info"><small>${t.id} · ${esc(t.category)}</small>${issues.map(x=>`<b class="g-alert">${x}</b>`).join('')}
      ${fields.filter(([,v])=>v).map(([k,v])=>`<div><b>${k}</b> ${v}</div>`).join('')}</div></details>`
  }
  const groups=stages(rows,mode).map(g=>{
    const items=g.items
    const end=items.map(t=>t[mode][1]).sort().at(-1)
    const range=span({[mode]:[items[0][mode][0],end]})
    return `<details data-stage="${esc(JSON.stringify([g.project,g.title]))}" class="g-stage ${g.project}"><summary class="g-line"><span class="g-label">
      <b>${esc(g.title)}</b><span>${esc(record(g.project).short)} · ${items.length} ${items.length===1?'job':'jobs'}${mode==='actual'?'':' · '+total(items)} · ${range}</span>
      </span>${lanes(items)}</summary>${items.map(detail).join('')}</details>`
  }).join('')
  return `<div class="g-scroll" tabindex="0" role="region" aria-label="Gantt chart"><div class="g-board" style="--calendar:${buckets.length*(weekly?72:62)}px">${axis}${load}${pins}${groups}</div></div>`
}
