import test from 'node:test'
import assert from 'node:assert/strict'
import {calendar,stages,workload} from '../workshop/gantt.js'

test('months preserve leap days, single day jobs and unknown estimates',()=>{
  const rows=[
    {planned:['2028-02-28','2028-03-01'],hours:6},
    {planned:['2028-03-01','2028-03-01'],hours:1},
    {planned:['2028-03-01','2028-03-02']}
  ]
  const {buckets}=calendar(rows,[{date:'2028-04-01'}],'planned',false)
  assert.deepEqual(buckets.map(b=>b.b-b.a),[29,31,30])
  assert.deepEqual(workload(rows,'planned',buckets),[
    {hours:4,unknown:false},{hours:3,unknown:true},{hours:0,unknown:false}
  ])
})
test('weeks start on Monday and stages stay separate across projects',()=>{
  const rows=['a','b','a'].map((project,index)=>({project,stage:'Body',hours:2,
    forecast:index===2?['2027-01-03','2027-01-04']:['2027-01-04','2027-01-04']}))
  const {buckets}=calendar(rows,[],'forecast',true)
  assert.deepEqual(workload(rows,'forecast',buckets).map(x=>x.hours),[1,5])
  assert.deepEqual(stages(rows,'forecast').map(g=>g.items.length),[2,1])
})
