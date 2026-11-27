import {topology,inspect,rng,transformPuzzle} from './engine.js';
import {SIZES,LEVELS,LEVEL_LABELS,formatTime,restoreElapsed,dailyCount,shareText,puzzleUrl,parsePuzzleLink,GRID_LABELS,nextDailyChallenge} from './progress.js';
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const STORE='slitherlink:v1:';
let storageOK=true;
function read(key,fallback){try{const v=localStorage.getItem(STORE+key);return v?JSON.parse(v):fallback;}catch{return fallback;}}
function write(key,value){try{localStorage.setItem(STORE+key,JSON.stringify(value));}catch{storageOK=false;$('.under-board>p').textContent='브라우저 저장 공간을 사용할 수 없어요.';}}
const stored=read('preferences',{});
let shape=stored.grid==='hex'?'hex':'square';
const scopeKey=(key,grid=shape)=>grid==='hex'?`hex:${key}`:key;
const mode='daily';
let size=[5,7,9].includes(stored.size)?stored.size:5,level=['easy','medium','hard'].includes(stored.level)?stored.level:'easy';
let bank=[],puzzle,t,state=[],history=[],future=[],elapsed=0,started=false,paused=false,solved=false,hints=0,sessionKey='',puzzleId='',lastTick=Date.now(),confirmAction=null,highlight=-1;
let tool='line',gameDate='',progressDate='';
const day=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const requestedParams=new URLSearchParams(window.location.search);
const hadPuzzleLink=['mode','date','seed'].some(key=>requestedParams.has(key));
const incomingPuzzle=parsePuzzleLink(window.location.search,day());
if(incomingPuzzle){shape=incomingPuzzle.grid||'square';size=incomingPuzzle.size;level=incomingPuzzle.level;}
function hash(text){let h=2166136261;for(const char of text)h=Math.imul(h^char.charCodeAt(0),16777619);return h>>>0;}
function recordTime(){const now=Date.now();if(started&&!paused&&!solved)elapsed+=Math.max(0,now-lastTick);lastTick=now;$('#timer').textContent=formatTime(elapsed);}
function save(running=true){if(!puzzle)return;write(sessionKey,{id:puzzleId,state,history,future,elapsed,started,hints,paused,solved,savedAt:lastTick,running:running&&started&&!paused&&!solved});}
function selectPuzzle(n,difficulty,seed,gridKind=shape){
 const random=rng(seed),candidates=bank.filter(p=>p.n===n&&p.level===difficulty&&(p.grid||'square')===gridKind),index=Math.floor(random()*candidates.length),turns=Math.floor(random()*4),mirror=random()>.5;
 return {puzzle:transformPuzzle(candidates[index],turns,mirror),id:gridKind==='hex'?`hex:${n}:${difficulty}:${index}:${mirror}`:`${n}:${difficulty}:${index}:${turns}:${mirror}`};
}
function dailyRecords(date,gridKind=shape){
 const records=read(scopeKey(`daily:${date}`,gridKind),{});
 // Recover completions from saved boards made before the daily dashboard existed.
 for(const n of SIZES)for(const difficulty of LEVELS){
  const key=`${n}:${difficulty}`;if(records[key])continue;
  const saved=read(scopeKey(`game:daily:${n}:${difficulty}:${date}`,gridKind),null);if(!Array.isArray(saved?.state))continue;
  const selected=selectPuzzle(n,difficulty,hash(`${date}:${n}:${difficulty}`),gridKind),grid=topology(n,gridKind);
  if(saved.id===selected.id&&saved.state.length===grid.edges.length&&saved.state.every(v=>[0,1,2].includes(v))&&inspect(grid,selected.puzzle.clues,saved.state).solved){
   records[key]={elapsed:restoreElapsed({...saved,solved:true}),hints:saved.hints||0};
  }
 }
 write(scopeKey(`daily:${date}`,gridKind),records);return records;
}
function renderDaily(){
 progressDate=day();const records=dailyRecords(progressDate),grid=$('#daily-grid');grid.replaceChildren();
 $('#daily-overall').textContent=`전체 ${dailyCount(dailyRecords(progressDate,'square'))+dailyCount(dailyRecords(progressDate,'hex'))} / 18 완료`;
 $('#daily-heading').textContent=`오늘의 달성 · ${GRID_LABELS[shape]}`;$('#daily-date').textContent=progressDate.replaceAll('-','.');$('#daily-count').textContent=`${dailyCount(records)} / 9`;
 for(const n of SIZES){const label=document.createElement('span');label.className='daily-row-label';label.textContent=`${n}×${n}`;grid.append(label);
  for(const difficulty of LEVELS){const done=records[`${n}:${difficulty}`],button=document.createElement('button'),active=mode==='daily'&&size===n&&level===difficulty&&gameDate===progressDate;
   button.className=`daily-cell${done?' complete':''}`;button.textContent=done?'✓':'–';button.setAttribute('aria-label',`${n}×${n} ${LEVEL_LABELS[difficulty]}: ${done?`완료, ${formatTime(done.elapsed)}`:'미완료'}`);button.title=button.getAttribute('aria-label');if(active)button.setAttribute('aria-current','true');button.dataset.dailySize=n;button.dataset.dailyLevel=difficulty;
   button.onclick=()=>{if(active)return;size=n;level=difficulty;loadGame();};grid.append(button);
  }
 }
}
function markDailyComplete(){
 if(mode!=='daily')return;const records=dailyRecords(gameDate),key=`${size}:${level}`;
 if(!records[key]){records[key]={elapsed,hints,completedAt:Date.now()};write(scopeKey(`daily:${gameDate}`),records);}
 renderDaily();
}
function requestChange(title,text,action){if(!started||solved){action();return;}confirmAction=action;$('#confirm-title').textContent=title;$('#confirm-text').textContent=text;$('#confirm-dialog').showModal();}
function ensureToday(){
 if(!puzzle||gameDate===day())return true;
 $$('dialog[open]').forEach(dialog=>dialog.close());confirmAction=null;loadGame();
 $('#link-notice').hidden=false;$('#link-notice').textContent='새로운 날의 데일리 챌린지가 열렸어요. 사각형 9개와 육각형 9개에 도전하세요.';
 return false;
}
function syncControls(){
 $$('[data-grid]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.grid===shape));
 $$('[data-size]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.size===size));$$('[data-level]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.level===level));$$('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===tool));
 $('#difficulty-note').textContent={easy:'숫자 힌트가 넉넉한, 가벼운 시작.',medium:'조금 더 생각하는 즐거움.',hard:'적은 숫자 사이에 숨은 길을 찾아요.'}[level];
 write('preferences',{mode,size,level,grid:shape});$('#wins').innerHTML=`${read('completed',[]).length} <small>puzzles</small>`;
}
function loadGame(){
 recordTime();save(false);syncControls();$('#link-notice').hidden=true;
 const date=day();gameDate=date;
 const seed=hash(`${date}:${size}:${level}`);
 sessionKey=scopeKey(`game:daily:${size}:${level}:${date}`);
 const selected=selectPuzzle(size,level,seed);puzzle=selected.puzzle;puzzleId=selected.id;t=topology(size,shape);
 const saved=read(sessionKey,null),valid=saved?.id===puzzleId&&Array.isArray(saved.state)&&saved.state.length===t.edges.length&&saved.state.every(v=>[0,1,2].includes(v));
 state=valid?saved.state:Array(t.edges.length).fill(0);
 const cleanHistory=items=>Array.isArray(items)?items.filter(a=>Number.isInteger(a.e)&&a.e>=0&&a.e<t.edges.length&&[0,1,2].includes(a.before)&&[0,1,2].includes(a.after)).slice(-1000):[];
 history=valid?cleanHistory(saved.history):[];future=valid?cleanHistory(saved.future):[];started=valid&&Boolean(saved.started);hints=valid&&Number.isInteger(saved.hints)?Math.max(0,saved.hints):0;paused=valid&&Boolean(saved.paused);solved=inspect(t,puzzle.clues,state).solved;elapsed=valid?restoreElapsed({...saved,solved}):0;highlight=-1;lastTick=Date.now();
 const done=dailyRecords(date)[`${size}:${level}`];
 if(done){state=puzzle.solution.slice();history=[];future=[];elapsed=restoreElapsed({...done,solved:true});hints=Number.isInteger(done.hints)?done.hints:0;started=true;paused=false;solved=true;}
 $('#puzzle-tag').textContent='DAILY CHALLENGE';$('#puzzle-title').textContent='오늘의 작은 도전';$('#puzzle-date').textContent=`${date.replaceAll('-','.')} · ${GRID_LABELS[shape]} ${size} × ${size} · ${{easy:'쉬움',medium:'보통',hard:'어려움'}[level]}`;
 const link={size,level,grid:shape,date:gameDate};
 window.history.replaceState(null,'',puzzleUrl(link,window.location.href));
 $('#loading').hidden=true;$('#pause-cover').hidden=!paused;$('#pause').textContent=paused?'▷':'Ⅱ';$('#pause').setAttribute('aria-label',paused?'계속 풀기':'일시 정지');$('#timer').textContent=formatTime(elapsed);$$('[data-share-status]').forEach(el=>el.textContent='');buildBoard();render();save();renderDaily();
}
function buildHexBoard(board){
 board.style.aspectRatio=`${t.width} / ${t.height}`;board.dataset.hexSize=size;
 const position=(el,point)=>{el.style.left=`${point.x/t.width*100}%`;el.style.top=`${point.y/t.height*100}%`;};
 puzzle.clues.forEach((value,cell)=>{if(value===null)return;const el=document.createElement('span');el.className='clue';el.dataset.cell=cell;el.textContent=value;position(el,t.centers[cell]);board.append(el);});
 t.edges.forEach((edge,e)=>{
  const a=t.points[edge.a],b=t.points[edge.b],dx=b.x-a.x,dy=b.y-a.y,angle=Math.atan2(dy,dx)*180/Math.PI;
  const button=document.createElement('button');button.className='edge horizontal hex-edge';button.dataset.edge=e;position(button,a);
  button.style.width=`${Math.hypot(dx,dy)/t.width*100}%`;button.style.transform=`translateY(-50%) rotate(${angle}deg)`;button.style.transformOrigin='0 center';button.style.setProperty('--edge-undo-rotation',`${-angle}deg`);
  const cell=edge.cells[0],side=t.cells[cell].indexOf(e)+1;
  button.setAttribute('aria-label',`${Math.floor(cell/size)+1}행 ${cell%size+1}열 육각형의 ${side}번 변`);
  button.onclick=()=>play(e,tool);button.oncontextmenu=event=>{event.preventDefault();play(e,'cross');};button.onkeydown=event=>{if(event.key.toLowerCase()==='x'){event.preventDefault();play(e,'cross');}};
  board.append(button);
 });
 t.points.forEach((point,v)=>{const dot=document.createElement('span');dot.className='grid-dot';dot.dataset.vertex=v;position(dot,point);board.append(dot);});
}
function buildBoard(){
 const board=$('#board');board.replaceChildren();board.classList.toggle('hex-board',shape==='hex');board.style.aspectRatio='1';
 $('#rule-grid-text').textContent=shape==='hex'?'육각형의 변을 따라 점을 이어요. 갈라지거나 교차하면 안 돼요.':'이웃한 점을 가로·세로로 이어요. 갈라지거나 교차하면 안 돼요.';
 $('#rule-clue-text').textContent=shape==='hex'?'숫자는 육각형의 여섯 변 중 선을 그릴 변의 개수예요. 빈칸은 자유로워요.':'숫자는 그 칸을 둘러싸는 선의 개수예요. 빈칸은 자유로워요.';
 $('.mini-example').hidden=shape==='hex';
 if(shape==='hex'){buildHexBoard(board);return;}
 const inset=4,unit=92/size;
 puzzle.clues.forEach((v,c)=>{if(v===null)return;const el=document.createElement('span');el.className='clue';el.dataset.cell=c;el.textContent=v;el.style.left=`${inset+(c%size+.5)*unit}%`;el.style.top=`${inset+(Math.floor(c/size)+.5)*unit}%`;if(size===9)el.style.fontSize='17px';board.append(el);});
 t.edges.forEach((edge,e)=>{const r=Math.floor(edge.a/(size+1)),c=edge.a%(size+1),horizontal=edge.b-edge.a===1;const b=document.createElement('button');b.className=`edge ${horizontal?'horizontal':'vertical'}`;b.dataset.edge=e;b.style.left=`${inset+c*unit}%`;b.style.top=`${inset+r*unit}%`;b.style[horizontal?'width':'height']=`${unit}%`;b.setAttribute('aria-label',`${r+1}행 ${c+1}열 ${horizontal?'가로':'세로'} 변`);b.addEventListener('click',()=>play(e,tool));b.addEventListener('contextmenu',event=>{event.preventDefault();play(e,'cross');});b.addEventListener('keydown',event=>{if(event.key.toLowerCase()==='x'){event.preventDefault();play(e,'cross');}});board.append(b);});
 t.vertices.forEach((_,v)=>{const dot=document.createElement('span');dot.className='grid-dot';dot.dataset.vertex=v;dot.style.left=`${inset+v%(size+1)*unit}%`;dot.style.top=`${inset+Math.floor(v/(size+1))*unit}%`;board.append(dot);});
}
function render(){
 const result=inspect(t,puzzle.clues,state);
 $$('[data-edge]').forEach(el=>{const e=+el.dataset.edge;el.classList.toggle('on',state[e]===1);el.classList.toggle('cross',state[e]===2);el.classList.toggle('highlight',e===highlight);el.setAttribute('aria-pressed',state[e]===1);el.setAttribute('aria-description',state[e]===1?'선 있음':state[e]===2?'× 표시':'빈 변');el.disabled=solved;});
 $$('.clue').forEach(el=>{const c=+el.dataset.cell;el.classList.toggle('met',result.met.includes(c));el.classList.toggle('bad',result.badCells.includes(c));});$$('.grid-dot').forEach(el=>el.classList.toggle('bad',result.badVertices.includes(+el.dataset.vertex)));
 $('#clues-met').textContent=result.met.length;$('#clues-total').textContent=puzzle.clues.filter(v=>v!==null).length;$('#undo').disabled=!history.length||solved||paused;$('#redo').disabled=!future.length||solved||paused;$('#hint').disabled=solved||paused;$('#reset').disabled=!started||solved;$('#pause').disabled=solved;$('#board').classList.toggle('solved',solved);
 $('#share-result').hidden=!solved;$('#hint').hidden=solved;
 const bad=result.badCells.length||result.badVertices.length;$('.board-status').classList.toggle('error',!!bad);
 $('#status').textContent=solved?'하나의 고리, 완성했어요!':bad?'빨간 표시 주변을 다시 살펴보세요.':paused?'잠시 쉬어가는 중이에요.':!started?'첫 번째 선을 그어보세요.':result.met.length===puzzle.clues.filter(v=>v!==null).length?'모든 선이 하나의 고리로 이어져야 해요.':hints?`천천히 이어보세요. · 힌트 ${hints}회`:'좋아요. 나만의 길을 이어보세요.';
}
function play(e,input){if(!ensureToday()||paused||solved)return;recordTime();const value=input==='cross'?2:1;change(e,state[e]===value?0:value);}
function change(e,value){const before=state[e];if(before===value)return;started=true;history.push({e,before,after:value});if(history.length>1000)history.shift();future=[];state[e]=value;highlight=-1;finishMove();}
function finishMove(){
 if(inspect(t,puzzle.clues,state).solved){solved=true;markDailyComplete();const complete=read('completed',[]);const completionId=`daily:${gameDate}:${shape}:${size}:${level}`;if(!complete.includes(completionId)){complete.push(completionId);write('completed',complete);syncControls();}showWin();}
 render();save();
}
function undo(redo=false){if(!ensureToday()||paused||solved)return;const from=redo?future:history,to=redo?history:future,action=from.pop();if(!action)return;recordTime();state[action.e]=redo?action.after:action.before;to.push(action);highlight=-1;render();save();}
function togglePause(){if(!ensureToday()||solved)return;recordTime();paused=!paused;$('#pause-cover').hidden=!paused;$('#pause').textContent=paused?'▷':'Ⅱ';$('#pause').setAttribute('aria-label',paused?'계속 풀기':'일시 정지');render();save();}
$$('[data-grid]').forEach(b=>b.onclick=()=>{if(shape===b.dataset.grid)return;shape=b.dataset.grid;loadGame();});
$$('[data-size]').forEach(b=>b.onclick=()=>{if(size===+b.dataset.size)return;size=+b.dataset.size;loadGame();});$$('[data-level]').forEach(b=>b.onclick=()=>{if(level===b.dataset.level)return;level=b.dataset.level;loadGame();});$$('[data-tool]').forEach(b=>b.onclick=()=>{tool=b.dataset.tool;syncControls();});
$('#undo').onclick=()=>undo();$('#redo').onclick=()=>undo(true);$('#pause').onclick=togglePause;$('#resume').onclick=togglePause;
$('#reset').onclick=()=>{if(!ensureToday()||solved)return;requestChange('처음부터 다시 풀까요?','이 퍼즐의 선과 × 표시, 시간 및 힌트 기록을 초기화해요. 데일리 완료 표시는 유지돼요.',()=>{state.fill(0);history=[];future=[];elapsed=0;hints=0;highlight=-1;started=false;solved=false;paused=false;$('#pause-cover').hidden=true;$('#pause').textContent='Ⅱ';$('#pause').setAttribute('aria-label','일시 정지');lastTick=Date.now();$('#timer').textContent='00:00';render();save();});};
$('#hint').onclick=()=>{if(!ensureToday()||solved||paused)return;recordTime();const mismatch=state.findIndex((v,e)=>(v===1&&puzzle.solution[e]!==1)||(v===2&&puzzle.solution[e]===1));let e=mismatch;
 if(e<0)e=state.findIndex((v,i)=>v===0&&puzzle.solution[i]===1);if(e<0)return;hints++;change(e,puzzle.solution[e]===1?1:2);highlight=e;render();save();};
$('#help').onclick=()=>$('#help-dialog').showModal();$$('.dialog-close,.dialog-close-action').forEach(b=>b.onclick=()=>b.closest('dialog').close());
$('#confirm-no').onclick=()=>{$('#confirm-dialog').close();confirmAction=null;};$('#confirm-yes').onclick=()=>{$('#confirm-dialog').close();const action=confirmAction;confirmAction=null;action?.();};$('#confirm-dialog').addEventListener('cancel',()=>{confirmAction=null;});
$('#win-next').onclick=()=>{if(!ensureToday())return;const next=nextChallenge();if(!next)return;$('#win-dialog').close();shape=next.grid;size=next.size;level=next.level;loadGame();};
function shareStatus(message){$$('[data-share-status]').forEach(el=>el.textContent=message);}
function nextChallenge(){return nextDailyChallenge(dailyRecords(day(),'square'),dailyRecords(day(),'hex'),shape);}
function showWin(){if(!ensureToday()||!solved)return;const next=nextChallenge();$('#win-next').disabled=!next;$('#win-next').textContent=next?(next.grid===shape?'다음 데일리 풀기':`${GRID_LABELS[next.grid]} 데일리 도전`):'오늘의 18개 모두 완료';$('#win-detail').textContent=`${GRID_LABELS[shape]} ${size} × ${size} · ${formatTime(elapsed)} · ${hints?`힌트 ${hints}회`:'힌트 없이 완성'}`;$('#win-dialog').showModal();}
$('#share-result').onclick=showWin;
async function shareResult(copyOnly=false){
 if(!ensureToday()||!solved)return;
 const link={size,level,grid:shape,date:gameDate},url=puzzleUrl(link);
 const text=shareText({...link,elapsed,hints,records:dailyRecords(gameDate)});
 if(navigator.share&&!copyOnly){
  shareStatus('기기의 공유 창에서 보낼 곳을 선택하세요. 결과 복사도 사용할 수 있어요.');
  try{await navigator.share({title:'Slitherlink 완성 기록',text:text.slice(0,-url.length).trimEnd(),url});shareStatus('공유 창을 닫았습니다.');return;}
  catch(error){if(error.name==='AbortError'){shareStatus('공유를 취소했어요.');return;}}
 }
 try{await navigator.clipboard.writeText(text);shareStatus('결과를 복사했어요. 친구에게 붙여넣어 보내세요.');}
 catch{$('#share-text').value=text;$('#share-dialog').showModal();$('#share-text').focus();$('#share-text').select();}
}
$$('[data-share]').forEach(button=>button.onclick=()=>shareResult());
$('#copy-result').onclick=()=>shareResult(true);
$('#copy-share').onclick=async()=>{try{await navigator.clipboard.writeText($('#share-text').value);$('#manual-share-status').textContent='복사했어요. 친구에게 붙여넣어 보내세요.';}catch{$('#share-text').focus();$('#share-text').select();$('#manual-share-status').textContent='위 내용을 길게 누르거나 Ctrl/Cmd+C로 복사해 주세요.';}};
document.addEventListener('keydown',event=>{if(document.querySelector('dialog[open]'))return;if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==='z'){event.preventDefault();undo(event.shiftKey);}});
document.addEventListener('visibilitychange',()=>{if(!ensureToday())return;recordTime();save();});
window.addEventListener('pagehide',()=>{recordTime();save();});
window.addEventListener('pageshow',()=>{if(puzzle&&ensureToday()){recordTime();save();}});
setInterval(()=>{if(!ensureToday())return;recordTime();if(started&&!paused&&!solved)save();},1000);
try{const response=await fetch('./puzzles.json');if(!response.ok)throw Error('퍼즐 파일을 불러오지 못했어요.');const squares=await response.json();const hexResponse=await fetch('./hex-puzzles.json');if(!hexResponse.ok)throw Error('육각형 퍼즐을 불러오지 못했어요.');bank=[...squares,...await hexResponse.json()];loadGame();if(hadPuzzleLink&&!incomingPuzzle){$('#link-notice').hidden=false;$('#link-notice').textContent='연습 또는 종료된 날짜의 링크는 오늘의 데일리 챌린지로 연결됩니다.';}}catch(error){$('#loading').textContent='퍼즐을 불러오지 못했어요. 새로고침해 주세요.';$('#status').textContent=error.message;$$('button').forEach(b=>{if(!['help','theme-toggle'].includes(b.id))b.disabled=true;});}
