import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {topology,solve,inspect,isSingleLoop,transformPuzzle} from '../engine.js';
import {puzzleUrl,parsePuzzleLink,shareText} from '../progress.js';
const bank=JSON.parse(readFileSync(new URL('../hex-puzzles.json',import.meta.url)));

test('Loopy honeycomb geometry has six sides per cell and deduplicated shared edges',()=>{
 for(const n of [1,3,5,7,9]){
  const t=topology(n,'hex');
  assert.equal(t.cells.length,n*n);
  assert.equal(t.vertices.length-t.edges.length+t.cells.length,1);
  assert.ok(t.cells.every(ids=>ids.length===6&&new Set(ids).size===6));
  assert.ok(t.vertices.every(ids=>ids.length===2||ids.length===3));
  assert.ok(t.edges.every(e=>e.cells.length===1||e.cells.length===2));
  assert.equal(new Set(t.points.map(p=>`${p.x},${p.y}`)).size,t.points.length);
  for(const [c,ids] of t.cells.entries())for(const e of ids)assert.ok(t.edges[e].cells.includes(c));
 }
 const t=topology(3,'hex');
 assert.equal(t.centers[1].x-t.centers[0].x,45);
 assert.equal(t.centers[1].y-t.centers[0].y,26);
 assert.equal(t.centers[3].y-t.centers[0].y,52);
});

test('all 108 hex puzzles and their reflections have exactly one valid stored answer',()=>{
 assert.equal(bank.length,108);
 for(const p of bank)for(const mirror of [false,true]){
  const transformed=transformPuzzle(p,0,mirror),t=topology(p.n,'hex');
  assert.ok(inspect(t,transformed.clues,transformed.solution).solved);
  const result=solve(t,transformed.clues);
  assert.equal(result.exhausted,false,`${p.n} ${p.level}`);
  assert.equal(result.solutions.length,1);
  assert.deepEqual(result.solutions[0],transformed.solution);
 }
});

test('six-edge single cells work and multiple hex loops never count as a win',()=>{
 const single=topology(1,'hex');
 assert.equal(inspect(single,[6],Array(6).fill(1)).solved,true);
 assert.equal(solve(single,[6]).solutions.length,1);
 assert.deepEqual(inspect(single,[0],Array(6).fill(1)).badCells,[0]);
 const t=topology(3,'hex'),state=Array(t.edges.length).fill(0);
 for(const c of [0,8])for(const e of t.cells[c])state[e]=1;
 assert.equal(isSingleLoop(t,state),false);
 assert.equal(inspect(t,Array(9).fill(null),state).solved,false);
});

test('hex daily links retain shape while practice links remain disabled',()=>{
 {
  const puzzle={grid:'hex',mode:'daily',size:7,level:'medium',date:'2026-11-22'};
  const url=new URL(puzzleUrl(puzzle));
  assert.equal(url.searchParams.get('grid'),'hex');
  assert.deepEqual(parsePuzzleLink(url.search,'2026-11-22'),puzzle);
  const text=shareText({...puzzle,elapsed:123000,hints:0,records:{}});
  assert.match(text,/육각형 · 크기 7×7 · 난이도 보통/);
  assert.equal(text.split('\n').at(-1),url.href);
 }
 assert.deepEqual(parsePuzzleLink('?v=1&mode=daily&size=5&level=easy&date=2026-11-22','2026-11-22'),{mode:'daily',size:5,level:'easy',date:'2026-11-22'});
 assert.equal(parsePuzzleLink('?v=1&mode=practice&size=5&level=easy&seed=42','2026-11-22'),null);
 assert.equal(parsePuzzleLink('?grid=triangle&mode=practice&size=5&level=easy&seed=42','2026-11-22'),null);
 assert.equal(parsePuzzleLink('?grid=hex&grid=square&mode=practice&size=5&level=easy&seed=42','2026-11-22'),null);
});

test('deployed third-party notice retains the complete original MIT licence',()=>{
 const original=readFileSync(new URL('../vendor/loopy/LICENCE',import.meta.url),'utf8');
 const notice=readFileSync(new URL('../THIRD_PARTY_NOTICES.txt',import.meta.url),'utf8');
 assert.ok(notice.includes(original));
 assert.match(notice,/Lambros Lambrou 2008/);
 assert.match(notice,/616da16f25da428ccda805536209095bd062676e/);
 const workflow=readFileSync(new URL('../.github/workflows/pages.yml',import.meta.url),'utf8');
 assert.match(workflow,/THIRD_PARTY_NOTICES\.txt/);
});
