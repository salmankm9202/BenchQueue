import {check,records,integer,round} from './validation.mjs'
export const config={
 name:'BenchQueue',mark:'BQ',category:'TEST AUTOMATION / SCHEDULING',title:'Test bench scheduler',color:'#a3401a',
 controls:[['benches','Parallel benches',1,6,1],['setup','Changeover (min)',0,30,5],['shift','Shift length (min)',60,600,30],['policy','Policy · 0 priority / 1 critical path',0,1,1]],
 chart:'Bench load · minutes',legend:['Execution','Setup'],detail:'Execution plan',
 columns:['Test','Group','Bench','Start min','Finish min','Setup','Deadline','Status'],
 hint:'Tune capacity and sequencing for a dependency graph of test suites.',
 method:'Validate dependencies using a topological traversal. Select a ready test by priority or longest downstream processing chain. Place it on the bench with the earliest projected completion, accounting for dependencies and fixture changes.',
 try:'Pin a baseline, switch the scheduling policy, then remove one bench. Inspect late tests and the time beyond the nominal shift.',
 limit:'A non-preemptive list heuristic with interchangeable benches. The shift is a reporting boundary, not a hard cutoff. It does not guarantee a minimum schedule.'
}
export function validate(p){
 check(p,config);records(p.jobs,1,120)
 const keys=new Set(p.jobs.map(j=>j.id))
 for(const j of p.jobs){
   integer(j.duration,1,600);integer(j.priority,1,5);integer(j.due,1,5000)
   if(typeof j.group!=='string'||!/^[A-Za-z0-9-]{1,18}$/.test(j.group)||!Array.isArray(j.after)||j.after.some(id=>!keys.has(id))||new Set(j.after).size!==j.after.length)throw Error('Verify test group and prerequisite IDs')
 }
}
function criticalLengths(jobs){
 const remaining=new Set(jobs.map(j=>j.id)),cost=new Map()
 while(remaining.size){
   const before=remaining.size
   for(const job of jobs)if(remaining.has(job.id)){
     const children=jobs.filter(j=>j.after.includes(job.id))
     if(children.every(c=>cost.has(c.id))){
       cost.set(job.id,job.duration+Math.max(0,...children.map(c=>cost.get(c.id))))
       remaining.delete(job.id)
     }
   }
   if(before===remaining.size)throw Error('Cyclic test dependency')
 }
 return cost
}
export function compute(p){
 validate(p)
 const cost=criticalLengths(p.jobs)
 const benches=Array.from({length:p.benches},(_,i)=>({id:i+1,end:0,group:null,work:0,change:0}))
 const done=new Map(),rows=[]
 while(done.size<p.jobs.length){
   const ready=p.jobs.filter(j=>!done.has(j.id)&&j.after.every(id=>done.has(id)))
   const job=ready.sort((a,b)=>(p.policy?cost.get(b.id)-cost.get(a.id):b.priority-a.priority)||a.due-b.due||a.id.localeCompare(b.id))[0]
   const earliest=Math.max(0,...job.after.map(id=>done.get(id)))
   const choices=benches.map(b=>{
     const setup=b.group&&b.group!==job.group?p.setup:0
     const start=Math.max(earliest,b.end)+setup
     return {b,setup,start,finish:start+job.duration}
   })
   const {b,setup,start,finish}=choices.sort((a,b)=>a.finish-b.finish||a.setup-b.setup||a.b.id-b.b.id)[0]
   b.group=job.group;b.end=finish;b.change+=setup;b.work+=job.duration
   done.set(job.id,finish)
   rows.push([job.id,job.group,'B'+b.id,start,finish,setup,job.due,finish>job.due?'Late':'On time'])
 }
 const total=Math.max(...done.values())
 const workload=benches.reduce((a,b)=>a+b.work,0)
 const bound=Math.max(...cost.values(),Math.ceil(workload/benches.length))
 return {metrics:{'Finish (min)':total,'Late tests':rows.filter(r=>r[7]==='Late').length,'Overtime (min)':Math.max(0,total-p.shift),'Run utilization (%)':round(workload*100/(total*benches.length))},
 series:benches.map(b=>['B'+b.id,b.work,b.change]),rows:rows.sort((a,b)=>a[3]-b[3]),
 insight:'Lower bound before setup: '+bound+' min. This schedule finishes '+(total-bound)+' min above the bound. Utilization excludes changeovers.'}
}
