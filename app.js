(function(){
'use strict';
const E=GateEngine, $=id=>document.getElementById(id), svg=$('board');
const names={AND:'AND',OR:'OR',NOT:'NOT',XOR:'XOR',TOGGLE:'Toggle input',LED:'LED output'};
const storageKey='gatecraft.workspace.v1';
let board=E.preset('half'),tool=null,selected=null,link=null,drag=null,timer=null,saveTimer=null;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function message(s){$('notice').textContent=s;}
try{const stored=localStorage.getItem(storageKey);if(stored) board=E.validateBoard(JSON.parse(stored));}catch(e){message('Saved workspace could not be restored. Opened the demo.');}
function save(){
  $('saved').textContent='Saving…';
  clearTimeout(saveTimer);
  saveTimer=setTimeout(()=>{try{localStorage.setItem(storageKey,JSON.stringify(board));$('saved').textContent='Saved locally';}catch(e){$('saved').textContent='Storage unavailable';}},150);
}
function pinPos(g,p){return {x:g.x,y:g.y+(E.TYPES[g.type]===1?40:25+p*30)};}
function outPos(g){return {x:g.x+E.WIDTH,y:g.y+40};}
function wirePath(a,b){
  const d=Math.max(35,Math.abs(b.x-a.x)*0.45);
  return 'M '+a.x+' '+a.y+' C '+(a.x+d)+' '+a.y+', '+(b.x-d)+' '+b.y+', '+b.x+' '+b.y;
}
const color=v=>v?'#62eac3':'#586c86';
function render(){
  const lookup=new Map(board.gates.map(g=>[g.id,g]));
  let html='<defs><pattern id="grid" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M 20 0 L 0 0 0 20" fill="none" stroke="#263447" stroke-width="1"/></pattern></defs><rect width="1200" height="720" fill="#111923"/><rect width="1200" height="720" fill="url(#grid)"/>';
  for(const w of board.wires){
    const a=outPos(lookup.get(w.from)),b=pinPos(lookup.get(w.to),w.pin),d=wirePath(a,b);
    html+='<path d="'+d+'" fill="none" stroke="'+color(w.value)+'" stroke-width="4" pointer-events="none"/><path class="wirehit" data-wire="'+w.id+'" d="'+d+'"><title>Click to delete wire</title></path>';
  }
  if(link&&lookup.has(link)){
    const a=outPos(lookup.get(link));
    html+='<path d="'+wirePath(a,linkPoint||{x:a.x+60,y:a.y})+'" stroke="#8ef4da" stroke-width="3" stroke-dasharray="8 5" fill="none" pointer-events="none"/>';
  }
  for(const g of board.gates){
    const stroke=selected===g.id?'#75eed5':'#52647e';
    html+='<g class="gate" data-gate="'+g.id+'"><rect x="'+g.x+'" y="'+g.y+'" width="120" height="80" rx="10" fill="#202c3c" stroke="'+stroke+'" stroke-width="'+(selected===g.id?3:1.5)+'"/>';
    const title=g.label||names[g.type];
    html+='<text x="'+(g.x+60)+'" y="'+(g.y+23)+'" text-anchor="middle" fill="#edf4ff" font-size="15" font-weight="700" pointer-events="none">'+esc(title)+'</text>';
    if(g.type==='TOGGLE'){
      html+='<rect x="'+(g.x+29)+'" y="'+(g.y+34)+'" width="62" height="28" rx="14" fill="'+(g.toggle?'#278870':'#43526a')+'"/><circle cx="'+(g.x+(g.toggle?77:43))+'" cy="'+(g.y+48)+'" r="10" fill="#e5fff7"/>';
    }else if(g.type==='LED'){
      html+='<circle cx="'+(g.x+60)+'" cy="'+(g.y+48)+'" r="13" fill="'+color(g.output)+'" stroke="#a3b5cb"/>';
    }else{
      html+='<text x="'+(g.x+60)+'" y="'+(g.y+53)+'" text-anchor="middle" font-size="14" fill="#a9bdd5">'+g.type+' · '+g.output+'</text>';
    }
    html+='</g>';
    for(let p=0;p<E.TYPES[g.type];p++){
      const pos=pinPos(g,p),w=board.wires.find(w=>w.to===g.id&&w.pin===p);
      html+='<circle class="pin" data-input="'+g.id+'" data-pin="'+p+'" cx="'+pos.x+'" cy="'+pos.y+'" r="7" fill="'+color(w?w.value:0)+'" stroke="#b7c8dc" stroke-width="1.5"><title>Input '+(p+1)+'</title></circle>';
    }
    if(g.type!=='LED'){
      const pos=outPos(g);
      html+='<circle class="pin" data-output="'+g.id+'" cx="'+pos.x+'" cy="'+pos.y+'" r="7" fill="'+color(g.output)+'" stroke="'+(link===g.id?'#ffffff':'#b7c8dc')+'" stroke-width="2"><title>Output</title></circle>';
    }
  }
  svg.innerHTML=html;
  svg.classList.toggle('placing',!!tool);
  $('delete').disabled=!selected;
  $('stats').textContent='Tick '+board.tick+' · '+board.gates.length+' components · '+board.wires.length+' wires';
  document.querySelectorAll('[data-tool]').forEach(b=>b.classList.toggle('chosen',b.dataset.tool===tool));
}
let linkPoint=null;
function point(e){
  const p=svg.createSVGPoint();p.x=e.clientX;p.y=e.clientY;
  const m=svg.getScreenCTM();return m?p.matrixTransform(m.inverse()):{x:0,y:0};
}
function snap(v,max){return Math.max(0,Math.min(max,Math.round(v/E.GRID)*E.GRID));}
function overlaps(x,y,except){
  return board.gates.some(g=>g.id!==except&&x<g.x+E.WIDTH&&x+E.WIDTH>g.x&&y<g.y+E.HEIGHT&&y+E.HEIGHT>g.y);
}
function cancel(){tool=null;link=null;linkPoint=null;drag=null;}
for(const type of Object.keys(E.TYPES)){
  const b=document.createElement('button');b.dataset.tool=type;b.textContent=names[type];
  b.onclick=()=>{tool=tool===type?null:type;link=null;selected=null;render();message(tool?'Click an empty grid area to place '+names[tool]+'.':'Placement cancelled.');};
  $('palette').append(b);
}
svg.addEventListener('pointerdown',e=>{
  if(e.button!==0||drag)return;
  e.preventDefault();svg.focus();
  const t=e.target.closest('[data-output],[data-input],[data-wire],[data-gate]'),p=point(e);
  if(t&&t.dataset.output){
    tool=null;link=link===t.dataset.output?null:t.dataset.output;linkPoint=p;render();message(link?'Choose an input pin.':'Wiring cancelled.');return;
  }
  if(t&&t.dataset.input){
    if(!link){message('Choose an output pin first.');return;}
    try{E.connect(board,link,t.dataset.input,Number(t.dataset.pin));link=null;save();message('Wire connected.');}
    catch(err){message(err.message);}
    render();return;
  }
  if(t&&t.dataset.wire){
    board.wires=board.wires.filter(w=>w.id!==t.dataset.wire);link=null;save();render();message('Wire removed.');return;
  }
  if(tool){
    const x=snap(p.x-E.WIDTH/2,E.BOARD_W-E.WIDTH),y=snap(p.y-E.HEIGHT/2,E.BOARD_H-E.HEIGHT);
    if(overlaps(x,y)){message('That area is occupied.');return;}
    if(board.gates.length>=500){message('Component limit reached.');return;}
    selected=E.addGate(board,tool,x,y).id;tool=null;save();render();message('Component placed.');return;
  }
  if(t&&t.dataset.gate){
    const g=board.gates.find(g=>g.id===t.dataset.gate);
    selected=g.id;link=null;
    drag={id:g.id,pointer:e.pointerId,dx:p.x-g.x,dy:p.y-g.y,x:g.x,y:g.y,moved:false};
    svg.setPointerCapture(e.pointerId);render();return;
  }
  selected=null;link=null;render();
});
svg.addEventListener('pointermove',e=>{
  const p=point(e);
  if(drag&&drag.pointer===e.pointerId){
    const g=board.gates.find(g=>g.id===drag.id);if(!g)return;
    const x=snap(p.x-drag.dx,E.BOARD_W-E.WIDTH),y=snap(p.y-drag.dy,E.BOARD_H-E.HEIGHT);
    if((x!==drag.x||y!==drag.y)&&!overlaps(x,y,g.id)){g.x=x;g.y=y;drag.moved=true;render();}
  }else if(link){linkPoint=p;render();}
});
function finishDrag(e,cancelled){
  if(!drag||drag.pointer!==e.pointerId)return;
  const d=drag;drag=null;
  const g=board.gates.find(g=>g.id===d.id);
  if(g&&!cancelled&&!d.moved&&g.type==='TOGGLE'){g.toggle=1-g.toggle;message('Toggle set to '+g.toggle+'.');}
  save();render();
}
svg.addEventListener('pointerup',e=>finishDrag(e,false));
svg.addEventListener('pointercancel',e=>finishDrag(e,true));
svg.addEventListener('lostpointercapture',e=>finishDrag(e,true));
function tick(){E.stepSimulation(board);render();save();}
function pause(){if(timer!==null){clearInterval(timer);timer=null;}$('play').classList.remove('chosen');$('pause').classList.add('chosen');}
function play(){pause();timer=setInterval(tick,Number($('speed').value));$('play').classList.add('chosen');$('pause').classList.remove('chosen');}
$('play').onclick=play;$('pause').onclick=pause;$('step').onclick=()=>{pause();tick();};
$('speed').onchange=()=>{if(timer!==null)play();};
function replaceBoard(b){pause();cancel();selected=null;board=b;save();render();}
$('half').onclick=()=>{replaceBoard(E.preset('half'));message('Half Adder loaded. Toggle A and B, then step or play.');};
$('latch').onclick=()=>{replaceBoard(E.preset('latch'));message('SR-Latch loaded. Play, pulse S or R, then return it to 0.');};
$('clear').onclick=()=>{if(board.gates.length&&!confirm('Clear the current board? Export it first if you want to keep it.'))return;replaceBoard(E.createBoard());message('Board cleared.');};
function deleteSelected(){
  if(!selected)return;
  E.removeGate(board,selected);selected=null;cancel();save();render();message('Component and attached wires removed.');
}
$('delete').onclick=deleteSelected;
document.addEventListener('keydown',e=>{
  if(['INPUT','SELECT','TEXTAREA'].includes(e.target.tagName))return;
  if(e.key==='Escape'){cancel();selected=null;render();message('Selection cancelled.');}
  if((e.key==='Delete'||e.key==='Backspace')&&selected){
    e.preventDefault();deleteSelected();
  }
});
$('export').onclick=()=>{
  const blob=new Blob([JSON.stringify(board,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='gatecraft-circuit.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
};
$('import').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];if(!f)return;
  try{
    if(f.size>2000000)throw Error('File is too large');
    const b=E.validateBoard(JSON.parse(await f.text()));
    replaceBoard(b);message('Circuit imported successfully.');
  }catch(err){message('Import failed: '+err.message);}
  finally{e.target.value='';}
};
window.addEventListener('pagehide',()=>{try{localStorage.setItem(storageKey,JSON.stringify(board));}catch(e){}});
pause();render();
})();
