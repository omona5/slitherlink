import {writeFileSync} from 'node:fs';
import {topology,isSingleLoop,solve,rng} from '../engine.js';

// The honeycomb itself is ported from Loopy; region growth, bounded uniqueness
// search and clue removal use this project's existing generator/solver.
const puzzles=[];
for(const n of [5,7,9])for(const level of ['easy','medium','hard'])for(let variant=0;variant<12;variant++){
 const random=rng(n*9821+variant*1427+['easy','medium','hard'].indexOf(level)*100003+81277),t=topology(n,'hex');
 const inside=Array(n*n).fill(false);inside[Math.floor(n/2)*n+Math.floor(n/2)]=true;
 const boundary=()=>t.edges.map(e=>Number(e.cells.filter(c=>inside[c]).length===1));
 const neighbors=t.cells.map((ids,c)=>[...new Set(ids.flatMap(e=>t.edges[e].cells).filter(i=>i!==c))]);
 const target=Math.floor(n*n*(.45+random()*.15));
 for(let tries=0;inside.filter(Boolean).length<target&&tries<3000;tries++){
  const candidates=inside.map((v,c)=>!v&&neighbors[c].some(i=>inside[i])?c:-1).filter(c=>c>=0);
  if(!candidates.length)break;
  const cell=candidates[Math.floor(random()*candidates.length)];inside[cell]=true;if(!isSingleLoop(t,boundary()))inside[cell]=false;
 }
 const solution=boundary(),clues=t.cells.map(ids=>ids.reduce((a,e)=>a+solution[e],0));
 const order=Array.from({length:n*n},(_,i)=>i);for(let i=order.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[order[i],order[j]]=[order[j],order[i]];}
 const targetClues=Math.floor(n*n*({easy:.82,medium:.64,hard:.45}[level]));
 for(const c of order){if(clues.filter(v=>v!==null).length<=targetClues)break;const old=clues[c];clues[c]=null;const result=solve(t,clues,{budget:15000});if(result.exhausted||result.solutions.length!==1)clues[c]=old;}
 const verified=solve(t,clues,{budget:100000});if(verified.exhausted||verified.solutions.length!==1)throw Error('Non-unique hex puzzle');
 puzzles.push({n,grid:'hex',level,clues,solution});console.log(`${n} hex ${level} ${variant+1}: ${clues.filter(x=>x!==null).length} clues, ${verified.nodes} nodes`);
}
writeFileSync(new URL('../hex-puzzles.json',import.meta.url),JSON.stringify(puzzles));
