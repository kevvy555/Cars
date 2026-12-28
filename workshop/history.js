const format = new Intl.DateTimeFormat('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'})
const dateLabel = day => format.format(new Date(day.date))
const src = (day,photo,thumb=true) => `images/${day.project}/${thumb?'thumb/':''}${photo.id}.webp`

function sessions(projects){
  return projects.flatMap(p=>(p.photoHistory||[]).map(d=>({...d,project:p.id,car:p.short})))
    .sort((a,b)=>a.date.localeCompare(b.date))
}

export function historyLink(projects,esc){
  return projects.map(p=>{
    const days=sessions([p])
    if(!days.length) return ''
    const first=days[0],last=days.at(-1)
    return `<a class="history-link" href="#${p.id}/photos">
      <img src="${src(first,first.photos[0])}" alt="">
      <span><small>${esc(p.short)} · ${first.date.slice(0,4)} – ${last.date.slice(0,4)}</small>
      <b>Explore the photo history →</b>${days.flatMap(d=>d.photos).length} photographs across ${days.length} dates</span>
      <img src="${src(last,last.photos.at(-1))}" alt=""></a>`
  }).join('')
}

export function photoHistory(view,projects,esc){
  const days=sessions(projects)
  if(!days.length){
    view.innerHTML='<article><h2>Photo history</h2>No photographs recorded for this project yet.</article>'
    return
  }
  const years=[...new Set(days.map(day=>day.date.slice(0,4)))]
  view.innerHTML=`<article class="archive-head">
    <small>${[...new Set(days.map(d=>esc(d.car)))].join(' · ')} / ${years[0]} – ${years.at(-1)}</small>
    <h2>Restoration in photographs</h2>
    <div class="line"><div class="years" role="group" aria-label="Capture year">
    ${['All years',...years].map(year=>`<button aria-pressed="${year==='All years'}">${year}</button>`).join('')}</div>
    <select aria-label="Photo order"><option>Oldest first</option><option>Newest first</option></select></div>
    <p>Dates and times come from each camera’s original capture record. They date the photographs, not the completion of the work.</p>
    <div class="line"><b role="status"></b><button class="open-first">View full size →</button></div>
    </article><div class="archive-days"></div>
    <dialog class="viewer" aria-label="Photo viewer">
      <div class="line"><b class="counter"></b><button aria-label="Close photo">Close ×</button></div>
      <a target="_blank" rel="noopener" title="Open image in a new tab"><img alt=""></a>
      <div class="viewer-caption" aria-live="polite"></div>
      <div class="line"><button class="prev">← Previous</button><button class="next">Next →</button></div>
    </dialog>`
  const q=s=>view.querySelector(s)
  const dialog=q('dialog'),yearsBar=q('.years'),order=q('select')
  let year='All years',items=[],index=0
  function draw(){
    const chosen=days.filter(d=>year==='All years'||d.date.startsWith(year))
    if(order.selectedIndex) chosen.reverse()
    items=[]
    q('.archive-days').innerHTML=chosen.map(day=>{
      const photos=order.selectedIndex?[...day.photos].reverse():day.photos
      return `<article class="photo-day ${photos.length===1?'solo':''}">
        <div><small>${dateLabel(day)} · ${photos.length} ${photos.length===1?'photo':'photos'}</small>
        <h3>${esc(day.title)}</h3><p>${esc(day.summary)}</p></div>
        <div class="photo-grid">${photos.map(photo=>{
          const ix=items.push({day,photo})-1
          return `<button data-photo="${ix}" title="${esc(photo.caption)}">
            <img loading="lazy" src="${src(day,photo)}" alt="${esc(photo.caption)}">
            <time datetime="${day.date}T${photo.time}">${photo.time}</time></button>`
        }).join('')}</div></article>`
    }).join('')
    q('[role=status]').textContent=items.length+(items.length===1?' photograph':' photographs')+' · '+chosen.length+(chosen.length===1?' capture date':' capture dates')
  }
  function show(n){
    if(n<0||n>=items.length)return
    index=n
    const {day,photo}=items[n]
    const img=q('.viewer img')
    img.src=src(day,photo,false)
    img.alt=photo.caption
    q('.viewer a').href=img.src
    q('.counter').textContent=day.car+' · '+(n+1)+' / '+items.length
    q('.viewer-caption').innerHTML=`<b>${dateLabel(day)} · ${photo.time}</b>
      <div>${esc(photo.caption)}</div><small>${esc(photo.original)}</small>`
    q('.prev').disabled=n===0
    q('.next').disabled=n===items.length-1
    if(!dialog.open) dialog.showModal()
  }
  yearsBar.onclick=e=>{
    if(!e.target.matches('button'))return
    year=e.target.textContent
    for(const btn of yearsBar.children)btn.setAttribute('aria-pressed',btn===e.target)
    draw()
  }
  order.onchange=draw
  q('.archive-days').onclick=e=>{
    const btn=e.target.closest('[data-photo]')
    if(btn)show(Number(btn.dataset.photo))
  }
  q('.open-first').onclick=()=>show(0)
  q('.viewer button').onclick=()=>dialog.close()
  q('.prev').onclick=()=>show(index-1)
  q('.next').onclick=()=>show(index+1)
  dialog.onkeydown=e=>{
    if(e.key==='ArrowLeft')show(index-1)
    if(e.key==='ArrowRight')show(index+1)
  }
  draw()
}
