export async function load(read) {
  const shared = await read('shared.json')
  const projects = await Promise.all(shared.projects.map(async p => {
    if (!/^[a-z0-9-]+$/.test(p.id)) throw Error('Invalid project ID')
    const [info,tasks,inventory] = await Promise.all(['project','tasks','inventory'].map(f=>read(p.id+'/'+f+'.json')))
    return {...p,...info,tasks,inventory}
  }))
  return prepare({...shared,projects})
}

export const closed = t => ['Complete','Not required'].includes(t.status)
export const shortage = i => i.verification==='Confirmed' && ['Buy new','Source'].includes(i.action)
  ? Math.max(0,i.required-i.owned-i.ordered) : 0

export function prepare(db) {
  const records = new Map()
  function check(ok,what) { if (!ok) throw Error('Invalid Workshop data · '+what) }
  function register(list,type,project) {
    for (const r of list) {
      check(typeof r.id==='string' && /^[\w-]+$/.test(r.id) && !records.has(r.id), 'duplicate or missing ID '+r.id)
      records.set(r.id,r)
      Object.assign(r,{type,project})
    }
  }
  const get = (id,type) => {
    const r = records.get(id)
    check(r && r.type===type, type+' reference '+id)
    return r
  }
  const amount = n => n==null || (Number.isFinite(n) && n>=0)
  const date = s => typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) && Number.isFinite(Date.parse(s)) && new Date(s).toISOString().startsWith(s)
  const links = list => list.forEach(l=>check(l.title && /^https:\/\//.test(l.url), 'reference link'))
  links(db.references)
  for(const key of ['projects','people','resources','catalogue']) register(db[key],key)
  for(const c of db.catalogue) {
    check(c.name && c.references?.length,c.id)
    links(c.references)
  }
  for(const p of db.projects) {
    check(amount(p.budget),p.id)
    links(p.references)
    for(const key of ['tasks','inventory','expenses','journal','decisions','milestones']) register(p[key],key,p.id)
    for(const session of p.photoHistory??[]){
      check(date(session.date)&&session.title&&session.summary&&session.photos?.length,p.id+' photo session')
      register(session.photos,'photo',p.id)
      for(const shot of session.photos){
        check(/^(?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d$/.test(shot.time)&&shot.caption&&shot.original,shot.id+' capture record')
      }
    }
    for(const e of p.expenses) check(e.title && e.amount!=null && amount(e.amount) && ['Estimate','Committed','Paid'].includes(e.status),e.id)
    for(const r of [...p.journal,...p.milestones,...p.decisions]) {
      check(r.title && (r.date==null ? !p.journal.includes(r) : date(r.date)),r.id)
      if(r.photo) check(/^images\/[\w-]+\.(png|jpe?g|webp)$/i.test(r.photo),r.id)
    }
    for(const i of p.inventory) {
      i.component=get(i.catalogueId,'catalogue')
      check([i.required,i.owned,i.ordered,i.ready,i.installed].every(n=>Number.isSafeInteger(n)&&n>=0)
        && i.required>0 && i.ready+i.installed<=i.owned && amount(i.unitPrice), i.id+' quantities')
      check(['Candidate','Researched','Confirmed','Rejected','Superseded'].includes(i.verification)
        && ['Source','Buy new','Restore','Reuse','Inspect','Make'].includes(i.action),i.id)
      links(i.offers??[])
    }
  }
  const tasks=db.projects.flatMap(p=>p.tasks)
  const visiting=new Set(), visited=new Set()
  function visit(t) {
    if(visited.has(t)) return
    check(!visiting.has(t),'cycle at '+t.id)
    visiting.add(t)
    check(t.title && db.categories.includes(t.category) && amount(t.hours) &&
      ['Not started','In progress','Blocked','With specialist','Awaiting inspection','Complete','Not required'].includes(t.status),t.id)
    for(const key of ['planned','forecast','actual']) {
      const span=t[key]
      if(span) check(span.length===2 && date(span[0]) && date(span[1]) && span[0]<=span[1],t.id+' dates')
    }
    if(t.owner) get(t.owner,'people')
    for(const id of t.assigned) get(id,'people')
    for(const id of t.resources??[]) get(id,'resources')
    const deps=t.dependsOn.map(id=>get(id,'tasks'))
    deps.forEach(visit)
    t.waiting=deps.filter(d=>!closed(d)).map(d=>d.id)
    t.missing=[]
    for(const {id,quantity} of t.parts) {
      const i=get(id,'inventory')
      check(i.project===t.project && Number.isSafeInteger(quantity) && quantity>0 && quantity<=i.required,t.id+' part '+id)
      if(i.verification!=='Confirmed'||i.ready<quantity) t.missing.push(id)
    }
    t.state=t.status!=='Not started'?t.status:t.waiting.length?'Waiting for work':t.missing.length?'Waiting for parts':'Ready'
    visiting.delete(t)
    visited.add(t)
  }
  tasks.forEach(visit)
  return {...db,tasks,records}
}

export function conflicts(tasks,mode) {
  const result=new Map()
  const scheduled=tasks.filter(t=>t[mode]&&!closed(t))
  for(const a of scheduled) {
    const [start,end]=a[mode]
    const ids=[...a.assigned,...(a.resources??[])]
    const clashes=scheduled.filter(b=>a!==b && b[mode][0]<=end && start<=b[mode][1] &&
      [...b.assigned,...(b.resources??[])].some(id=>ids.includes(id)))
    if(clashes.length) result.set(a.id,clashes.map(b=>b.id))
  }
  return result
}
