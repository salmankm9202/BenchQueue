import test from 'node:test'
import assert from 'node:assert/strict'
import example from './sample.json' with {type:'json'}
import {compute,config} from './model.mjs'
import {createApp} from './server.mjs'

test('deterministic and immutable',()=>{
 const copy=structuredClone(example)
 assert.deepEqual(compute(example),compute(copy))
 assert.deepEqual(example,copy)
})
test('every numeric control rejects values beyond its domain',()=>{
 for(const [k,,lo,hi] of config.controls){
   assert.throws(()=>compute({...example,[k]:lo-1}))
   assert.throws(()=>compute({...example,[k]:hi+1}))
 }
})
test('API rejects malformed inputs and recomputes saved runs',async t=>{
 const app=createApp(':memory:')
 await new Promise(resolve=>app.listen(0,'127.0.0.1',resolve))
 t.after(()=>app.close())
 const url='http://127.0.0.1:'+app.address().port+'/api/history'
 const send=payload=>fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)})
 assert.equal((await send({input:{},label:'Invalid'})).status,400)
 const response=await send({label:'A',input:example,output:'ignore'})
 assert.equal(response.status,201)
 const {id}=await response.json()
 assert.deepEqual((await (await fetch(url+'/'+id)).json()).output,compute(example))
 assert.equal((await (await fetch(url)).json()).length,1)
 assert.equal((await fetch(url+'/999')).status,404)
})
test('no simultaneous jobs on a bench, even during setup',()=>{
 for(const policy of [0,1])for(let benches=1;benches<=6;benches++){
   const rows=compute({...example,policy,benches}).rows
   const end={}
   for(const row of rows){
     assert.ok(row[3]-row[5]>=(end[row[2]]||0))
     end[row[2]]=row[4]
   }
 }
})
test('dependencies finish before their successors',()=>{
 const rows=compute(example).rows
 const find=id=>rows.find(r=>r[0]===id)
 for(const j of example.jobs)for(const k of j.after)assert.ok(find(k)[4]<=find(j.id)[3])
})
test('cycle is rejected',()=>{
 const p=structuredClone(example)
 p.jobs[0].after=['TC-05']
 assert.throws(()=>compute(p),/Cyclic/)
})
test('one bench requires at least the sum of all durations',()=>{
 assert.ok(compute({...example,benches:1}).metrics['Finish (min)']>=example.jobs.reduce((v,j)=>v+j.duration,0))
})
