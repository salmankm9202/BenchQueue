import React,{useState} from 'react'
export default function Editor({input,apply,result}){
 const [selected,select]=useState('')
 const job=input.jobs.find(j=>j.id===selected)??input.jobs[0]
 const total=result.metrics['Finish (min)']
 return <section><h2>Bench timeline · {total} minutes</h2><p>Pick a scheduled test to inspect its prerequisites or change its duration. Orange indicates a missed deadline.</p>
 {result.series.map(([id])=><div key={id} className="lane"><b>{id}</b><div>{result.rows.filter(r=>r[2]===id).map(([name,group,,start,end,,,status])=>
 <button key={name} aria-label={name} title={name+' · '+start+'–'+end+' min'} onClick={()=>select(name)} className={status==='Late'?'late':''} style={{left:start/total*100+'%',width:(end-start)/total*100+'%'}}>{name.split('-').pop()}</button>)}</div></div>)}
 <p><b>{job.id} / {job.group}</b> · Prerequisites: {job.after.join(', ')||'None'} · Deadline: {job.due} min</p>
 <label>Duration · {job.duration} min<input type="range" min="1" max={Math.max(90,job.duration)} value={job.duration} onChange={e=>apply({...input,jobs:input.jobs.map(j=>j.id===job.id?{...j,duration:+e.target.value}:j)})}/></label></section>
}
