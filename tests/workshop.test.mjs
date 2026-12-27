import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {load,prepare,conflicts,shortage} from '../workshop/model.js'

test('Workshop JSON and links validate',async()=>{
  const db=await load(async path=>JSON.parse(await readFile(new URL('../workshop/data/'+path,import.meta.url),'utf8')))
  assert.deepEqual(db.projects.map(p=>p.id),['clubman','cooper-s'])
})

function fixture(){
  const projects=['a','b'].map(id=>({id,inventory:[],expenses:[],milestones:[],journal:[],references:[],decisions:[],
    tasks:[{id:id+'1',title:'Job',category:'Body',assigned:['person'],status:'Not started',dependsOn:[],parts:[],planned:['2027-01-01','2027-01-03']}]}))
  projects[1].tasks[0].dependsOn=['a1']
  projects[1].tasks[0].parts=[{id:'stock',quantity:1}]
  projects[1].inventory=[{id:'stock',catalogueId:'component',verification:'Candidate',action:'Source',required:3,owned:1,ordered:1,ready:0,installed:0}]
  return {projects,categories:['Body'],references:[],resources:[],people:[{id:'person'}],
    catalogue:[{id:'component',name:'Part',references:[{title:'Source',url:'https://example.org'}]}]}
}
test('cross-car prerequisites, fitment, condition and purchases',()=>{
  const data=fixture(),i=data.projects[1].inventory[0]
  const state=()=>prepare(structuredClone(data)).tasks[1].state
  assert.equal(state(),'Waiting for work')
  data.projects[0].tasks[0].status='Complete'
  assert.equal(state(),'Waiting for parts')
  assert.equal(shortage(i),0)
  i.verification='Confirmed'
  assert.equal(shortage(i),1)
  assert.equal(state(),'Waiting for parts')
  i.ready=1
  assert.equal(state(),'Ready')
})
test('schedule checks people and shared resources across projects',()=>{
  const {tasks}=prepare(fixture())
  assert.deepEqual(conflicts(tasks,'planned').get('b1'),['a1'])
  tasks[0].assigned=[]
  assert.equal(conflicts(tasks,'planned').size,0)
  tasks.forEach(t=>t.resources=['bay'])
  assert.equal(conflicts(tasks,'planned').size,2)
  tasks[0].planned=['2027-01-04','2027-01-06']
  assert.equal(conflicts(tasks,'planned').size,0)
})
test('rejects cycles, missing IDs, duplicates, impossible quantities and dates',()=>{
  for(const bad of [{dependsOn:['b1']},{assigned:['missing']},{id:'b1'},{planned:['2027-02-30','2027-03-01']}]){
    const data=fixture()
    Object.assign(data.projects[0].tasks[0],bad)
    assert.throws(()=>prepare(data))
  }
  const data=fixture()
  data.projects[1].inventory[0].ready=2
  assert.throws(()=>prepare(data))
})
