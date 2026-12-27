import {load,shortage,closed,conflicts} from './model.js'
import {profile} from './cars.js'

const $=s=>document.querySelector(s)
const view=$('#view'),scope=$('#scope')
const tabs={overview:'Overview',tasks:'Jobs',parts:'Parts & sourcing',timeline:'Timeline',people:'People',budget:'Budget',journal:'Journal',spec:'Specification & references'}
const esc=s=>String(s??'—').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const money=n=>n==null?'—':n.toLocaleString('en-GB',{style:'currency',currency:'GBP'})
const sum=(rows,key)=>rows.reduce((s,r)=>s+r[key],0)
const links=rows=>rows.map(l=>`<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)} ↗</a>`).join(' · ')
const options=rows=>rows.map(s=>`<option>${esc(s)}</option>`).join('')
const box=(title,content)=>`<article><h2>${esc(title)}</h2>${content}</article>`
const empty=s=>`<p class="empty">${esc(s)}</p>`
const metric=(label,value)=>`<div><small>${label}</small><strong>${value}</strong></div>`
let db,projects,tasks,parts,tab
const record=id=>db.records.get(id)
const names=ids=>ids.map(id=>esc(record(id).name)).join(', ')||'Unassigned'
const path=(page,id=scope.value)=>`#${id}/${page}`
const label=r=>`<small class="${r.project}">${esc(record(r.project).short)} · ${r.id}</small>`
const notes=r=>r.notes?`<p>${esc(r.notes)}</p>`:''
const status=s=>`<span class="tag">${esc(s)}</span>`
const team=t=>names(t.assigned)
const row=t=>`<details><summary>${label(t)}<b>${esc(t.title)}</b> ${status(t.state)}<span>${team(t)}</span></summary>
<p>${esc(t.category)} · Owner ${t.owner?names([t.owner]):'unassigned'} · ${esc(t.hours)} h remaining</p>
<p>Prerequisites · ${t.dependsOn.map(id=>id+' '+esc(record(id).title)).join(', ')||'None'}</p>
<p>Parts · ${t.parts.map(i=>`${i.quantity} × ${i.id} ${esc(record(i.id).component.name)}`).join(', ')||'None'}</p>
${t.missing.length&&!closed(t)?`<p>Parts pending · ${t.missing.join(', ')}</p>`:''}
${t.criteria?`<p>Acceptance · ${esc(t.criteria)}</p>`:''}${notes(t)}</details>`
const jobs=(rows,msg='No jobs here yet.')=>rows.map(row).join('')||empty(msg)
const entries=key=>projects.flatMap(p=>p[key]).sort((a,b)=>(b.date||'').localeCompare(a.date||''))
const entry=r=>`<div class="item">${label(r)}<b>${esc(r.title)}</b> ${esc(r.date??'Undated')} ${r.status?status(r.status):''}${notes(r)}
${r.photo?`<img loading="lazy" alt="${esc(r.title)}" src="${r.photo}">`:''}</div>`

function overview(){
  const ready=tasks.filter(t=>t.state==='Ready')
  const pending=tasks.filter(t=>!closed(t)&&(t.waiting.length||t.missing.length||t.status==='Blocked'))
  const today=new Date().toLocaleDateString('sv-SE')
  const next=new Date()
  next.setDate(next.getDate()+6)
  const week=tasks.filter(t=>{
    const range=t.forecast??t.planned
    return !closed(t)&&range&&range[0]<=next.toLocaleDateString('sv-SE')&&range[1]>=today
  })
  return `<div class="grid">${projects.map(p=>{
    const active=p.tasks.filter(t=>t.status!=='Not required'),done=active.filter(closed).length
    const dest=projects.length===1?(p.id==='clubman'?'tasks':'spec'):'overview'
    return `<a class="car ${p.id}" href="${path(dest,p.id)}">
      <div class="art"><small>${p.id==='clubman'?'01 / ESTATE':'02 / BARE SHELL'}</small>${profile(p.id==='clubman')}</div>
      <div class="body"><h2>${esc(p.name)} ↗</h2><p>${esc(p.summary)}</p>
      <div class="stats">${metric('Jobs done',active.length?done+' / '+active.length:'—')}${metric('To buy',p.inventory.filter(shortage).length)}${metric('To restore',p.inventory.filter(i=>i.action==='Restore'&&i.verification==='Confirmed'&&i.ready+i.installed<i.required).length)}</div>
      ${active.length?`<progress aria-label="Tasks complete" max="${active.length}" value="${done}"></progress>`:''}</div></a>`
  }).join('')}</div>
  <div class="grid panels">${box('Ready to start',jobs(ready,'Jobs appear here once prerequisites and parts are ready.'))}
  ${box('Waiting or blocked',jobs(pending,'No recorded blockers.'))}
  ${box('Next seven days',jobs(week,'No work scheduled for the next seven days.'))}
  ${box('Decisions needed',entries('decisions').filter(d=>d.status==='Open').map(entry).join('')||empty('No open decisions recorded.'))}</div>
  ${box('Recent workshop notes',entries('journal').slice(0,3).map(entry).join('')||empty('Add your first update by telling Codex what you worked on.'))}`
}

function part(i){
  const c=i.component
  return `<details><summary>${label(i)}<b>${esc(c.name)}</b> ${status(i.action)} ${status(i.verification)}
  <span>Held ${i.owned} / ${i.required} · Ordered ${i.ordered} · Ready ${i.ready} · Fitted ${i.installed}</span></summary>
  <p>Part no. ${esc(c.number)} · ${esc(i.condition)} · ${money(i.unitPrice)} each</p>
  <p>Used by · ${tasks.filter(t=>t.parts.some(p=>p.id===i.id)).map(t=>t.id+' '+esc(t.title)).join(', ')||'No linked jobs'}</p>
  ${notes(c)}${notes(i)}${links([...c.references,...(i.offers??[])])}</details>`
}
function filterList(isParts){
  const items=isParts?parts:tasks
  const group=r=>isParts?r.action:r.state
  view.innerHTML=`<div class="filters"><input type="search" aria-label="Search records" placeholder="Search names, IDs or notes…">
  <select aria-label="Filter"><option value="">All ${isParts?'actions':'statuses'}</option>${options([...new Set(items.map(group))])}</select>
  <select aria-label="System"><option value="">All systems</option>${options(db.categories)}</select></div>
  <article id="results"></article>`
  const [query,filter,system]=view.querySelectorAll('input,select')
  function update(){
    const rows=items.filter(r=>(!filter.value||group(r)===filter.value)&&(!system.value||(r.component??r).category===system.value)&&
      (JSON.stringify(r)+(isParts?'':team(r))).toLowerCase().includes(query.value.toLowerCase().trim()))
    const shop=rows.filter(shortage).sort((a,b)=>(a.supplier||'').localeCompare(b.supplier||''))
    $('#results').innerHTML=`<h2>${rows.length} ${isParts?'parts':'jobs'}</h2>`+
      (rows.length?rows.map(isParts?part:row).join(''):empty(items.length?'No matching records.':isParts?'Tell Codex which parts you have, need to restore or want to source.':'Tell Codex the job, who will do it and what needs to happen first.'))+
      (isParts?`<h3>Shopping list · filtered parts</h3>`+(shop.map(i=>`<p>${esc(i.supplier??'Supplier undecided')} · ${shortage(i)} × ${esc(i.component.name)} (${i.id}) · ${i.unitPrice==null?'Price unknown':money(shortage(i)*i.unitPrice)}</p>`).join('')||empty('No confirmed purchases outstanding.')):'')
  }
  for(const control of [query,filter,system]) control.oninput=update
  update()
}

function timeline(){
  view.innerHTML=`<div class="filters"><select aria-label="Schedule"><option value="planned">Planned</option><option value="forecast">Forecast</option><option value="actual">Actual</option></select>Shared people and equipment are checked across both cars.</div><article id="chart"></article>`
  const select=view.querySelector('select')
  function draw(){
    const mode=select.value,clashes=conflicts(db.tasks,mode)
    const rows=tasks.filter(t=>t[mode]).sort((a,b)=>a[mode][0].localeCompare(b[mode][0]))
    const from=Math.min(...rows.map(t=>Date.parse(t[mode][0])))
    const day=86400000,span=Math.max(...rows.map(t=>Date.parse(t[mode][1])))+day-from
    $('#chart').innerHTML=(rows.length?`<div class="line"><b>${new Date(from).toISOString().slice(0,10)}</b><b>${new Date(from+span-day).toISOString().slice(0,10)}</b></div>`+rows.map(t=>{
      const [start,end]=t[mode].map(Date.parse)
      return `<div class="slot ${t.project}">${row(t)}${t[mode].join(' → ')} · ${(t.resources??[]).map(id=>esc(record(id).name)).join(', ')}
      <div class="track"><div style="margin-left:${100*(start-from)/span}%;width:${100*(end-start+day)/span}%"></div></div>
      ${clashes.has(t.id)?`<strong>Possible overlap with ${clashes.get(t.id).join(', ')}</strong>`:''}</div>`
    }).join(''):empty('No dates recorded for this schedule. Add a start and finish to a job to plot it here.'))+
    '<h3>Unscheduled</h3>'+jobs(tasks.filter(t=>!t[mode]),'No undated jobs.')+
    '<h3>Project milestones</h3>'+(entries('milestones').reverse().map(entry).join('')||empty('No milestones set.'))
  }
  select.onchange=draw
  draw()
}

function people(){
  return [...db.people,{id:null,name:'Unassigned'}].map(p=>{
    const rows=tasks.filter(t=>p.id?t.assigned.includes(p.id)||t.owner===p.id:!t.assigned.length)
    const open=rows.filter(t=>!closed(t)&&(!p.id||t.assigned.includes(p.id)))
    return box(p.name,`<p>${esc(p.role??'')} · ${open.length} open assignments · ${sum(open.filter(t=>t.hours!=null),'hours')} h estimated${open.some(t=>t.hours==null)?' + unknown hours':''}</p>`+jobs(rows))
  }).join('')
}

function budget(){
  return projects.map(p=>{
    const total=s=>sum(p.expenses.filter(e=>e.status===s),'amount')
    return box(p.short,`<div class="stats">${metric('Budget',money(p.budget))}${metric('Estimated',money(total('Estimate')))}${metric('Committed',money(total('Committed')))}${metric('Paid',money(total('Paid')))}${metric('After commitments',money(p.budget==null?null:p.budget-total('Paid')-total('Committed')))}</div>`+
      (p.expenses.map(e=>`<p>${e.id} · ${esc(e.title)} · ${e.status} · ${money(e.amount)}</p>`).join('')||empty('No expenditure recorded.')))
  }).join('')+empty('Only ledger entries count towards totals. Supplier prices are shown separately in Parts & sourcing.')
}

function render(){
  const [id,page]=location.hash.slice(1).split('/')
  scope.value=db.projects.some(p=>p.id===id)?id:'all'
  tab=Object.hasOwn(tabs,page)?page:'overview'
  projects=db.projects.filter(p=>scope.value==='all'||scope.value===p.id)
  tasks=projects.flatMap(p=>p.tasks)
  parts=projects.flatMap(p=>p.inventory)
  $('nav').innerHTML=Object.entries(tabs).map(([key,title])=>`<a ${tab===key?'aria-current="page"':''} href="${path(key)}">${esc(title)}</a>`).join('')
  document.title=tabs[tab]+' · '+scope.selectedOptions[0].text+' · Restoration Workshop'
  if(tab==='tasks'||tab==='parts') return filterList(tab==='parts')
  if(tab==='timeline') return timeline()
  if(tab==='journal') view.innerHTML=box('Workshop journal',entries('journal').map(entry).join('')||empty('No updates recorded yet.'))+box('Decision log',entries('decisions').map(entry).join('')||empty('No decisions recorded.'))
  else if(tab==='spec') view.innerHTML=`<div class="grid">`+projects.map(p=>box(p.name,Object.entries(p.specification).map(([k,v])=>`<p class="line">${esc(k)}<b>${esc(v??'To confirm')}</b></p>`).join('')+links(p.references))).join('')+'</div>'+box('Parts research',links(db.references))
  else view.innerHTML=({overview,people,budget})[tab]()
}

try {
  db=await load(async file=>{
    const res=await fetch('data/'+file,{cache:'no-cache'})
    if(!res.ok) throw Error(file+' unavailable')
    return res.json()
  })
  for(const p of db.projects) scope.add(new Option(p.short,p.id))
  scope.onchange=()=>location.hash=path(tab)
  window.addEventListener('hashchange',render)
  render()
} catch(error) {
  view.textContent='Workshop could not load. '+error.message
  console.error(error)
}
