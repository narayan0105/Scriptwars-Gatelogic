/* Pure circuit model. A wire stores the signal from the previous tick. */
(function(root){
'use strict';
const TYPES = Object.freeze({AND:2,OR:2,NOT:1,XOR:2,TOGGLE:0,LED:1});
const WIDTH=120, HEIGHT=80, GRID=20, BOARD_W=1200, BOARD_H=720;
function evaluateGate(type, inputs, toggle=0){
  const a=inputs[0]||0,b=inputs[1]||0;
  switch(type){
    case 'AND':return a & b;
    case 'OR':return a | b;
    case 'NOT':return 1-a;
    case 'XOR':return a ^ b;
    case 'TOGGLE':return toggle ? 1 : 0;
    case 'LED':return a;
    default:return 0;
  }
}
function createBoard(){return {version:1,tick:0,gates:[],wires:[]};}
function nextId(board,prefix){
  const used=new Set([...board.gates,...board.wires].map(x=>x.id));
  let n=1;while(used.has(prefix+n)) n++;
  return prefix+n;
}
function addGate(board,type,x,y,label=''){
  if(!Object.hasOwn(TYPES,type)) throw Error('Unknown component');
  const gate={id:nextId(board,'g'),type,x,y,label,output:0,toggle:0};
  board.gates.push(gate);return gate;
}
function connect(board,from,to,pin){
  const source=board.gates.find(g=>g.id===from), target=board.gates.find(g=>g.id===to);
  if(!source||!target||source.type==='LED'||!Number.isInteger(pin)||pin<0||pin>=TYPES[target.type]) throw Error('Invalid connection');
  if(board.wires.some(w=>w.to===to&&w.pin===pin)) throw Error('Input already connected');
  const wire={id:nextId(board,'w'),from,to,pin,value:source.output};
  board.wires.push(wire);return wire;
}
function stepSimulation(board){
  // Phase 1 reads only old wire values. No gate or wire is mutated here.
  const inputsByGate=new Map(board.gates.map(g=>[g.id,Array(TYPES[g.type]).fill(0)]));
  for(const wire of board.wires) inputsByGate.get(wire.to)[wire.pin]=wire.value;
  const nextStates=new Map();
  for(const gate of board.gates)
    nextStates.set(gate.id,evaluateGate(gate.type,inputsByGate.get(gate.id),gate.toggle));
  // Phase 2 commits gate outputs and publishes signals for the next tick.
  for(const gate of board.gates) gate.output=nextStates.get(gate.id);
  for(const wire of board.wires) wire.value=nextStates.get(wire.from);
  board.tick++;
}
function removeGate(board,id){
  board.gates=board.gates.filter(g=>g.id!==id);
  board.wires=board.wires.filter(w=>w.from!==id&&w.to!==id);
}
function validateBoard(raw){
  if(!raw||raw.version!==1||!Array.isArray(raw.gates)||!Array.isArray(raw.wires)||raw.gates.length>500||raw.wires.length>1000) throw Error('Invalid circuit format');
  const ids=new Set(), gates=[], wires=[], pins=new Set();
  function idCheck(id){if(typeof id!=='string'||! /^[a-zA-Z0-9_-]{1,64}$/.test(id)||ids.has(id)) throw Error('Invalid or duplicate ID');ids.add(id);}
  function bit(v){if(v!==0&&v!==1) throw Error('Invalid signal');return v;}
  for(const g of raw.gates){
    if(!g||!Object.hasOwn(TYPES,g.type)||!Number.isFinite(g.x)||!Number.isFinite(g.y)||g.x<0||g.y<0||g.x>BOARD_W-WIDTH||g.y>BOARD_H-HEIGHT) throw Error('Invalid gate');
    idCheck(g.id);
    gates.push({id:g.id,type:g.type,x:g.x,y:g.y,label:typeof g.label==='string'?g.label.slice(0,24):'',output:bit(g.output??0),toggle:bit(g.toggle??0)});
  }
  const lookup=new Map(gates.map(g=>[g.id,g]));
  for(const w of raw.wires){
    if(!w) throw Error('Invalid wire');
    idCheck(w.id);
    const a=lookup.get(w.from),b=lookup.get(w.to),key=w.to+':'+w.pin;
    if(!a||!b||a.type==='LED'||!Number.isInteger(w.pin)||w.pin<0||w.pin>=TYPES[b.type]||pins.has(key)) throw Error('Invalid wire connection');
    pins.add(key);wires.push({id:w.id,from:w.from,to:w.to,pin:w.pin,value:bit(w.value??0)});
  }
  return {version:1,tick:Number.isSafeInteger(raw.tick)&&raw.tick>=0?raw.tick:0,gates,wires};
}
function preset(kind){
  const b=createBoard();
  if(kind==='half'){
    const a=addGate(b,'TOGGLE',80,200,'A'), c=addGate(b,'TOGGLE',80,440,'B');
    const x=addGate(b,'XOR',440,160,'Sum'), y=addGate(b,'AND',440,440,'Carry');
    const s=addGate(b,'LED',840,160,'SUM'),t=addGate(b,'LED',840,440,'CARRY');
    connect(b,a.id,x.id,0);connect(b,c.id,x.id,1);connect(b,a.id,y.id,0);connect(b,c.id,y.id,1);
    connect(b,x.id,s.id,0);connect(b,y.id,t.id,0);
  }else{
    const r=addGate(b,'TOGGLE',40,120,'R'),s=addGate(b,'TOGGLE',40,520,'S');
    const o1=addGate(b,'OR',320,120),n1=addGate(b,'NOT',560,120);
    const o2=addGate(b,'OR',320,520),n2=addGate(b,'NOT',560,520);
    const q=addGate(b,'LED',960,120,'Q'),nq=addGate(b,'LED',960,520,'Q bar');
    connect(b,r.id,o1.id,0);connect(b,n2.id,o1.id,1);connect(b,o1.id,n1.id,0);
    connect(b,s.id,o2.id,0);connect(b,n1.id,o2.id,1);connect(b,o2.id,n2.id,0);
    connect(b,n1.id,q.id,0);connect(b,n2.id,nq.id,0);
    // Seed a valid stored state, Q=1 and Q bar=0.
    n1.output=1;o2.output=1;q.output=1;
    for(const w of b.wires) w.value=b.gates.find(g=>g.id===w.from).output;
  }
  return b;
}
const api={TYPES,WIDTH,HEIGHT,GRID,BOARD_W,BOARD_H,createBoard,nextId,addGate,connect,stepSimulation,removeGate,validateBoard,preset,evaluateGate};
if(typeof module!=='undefined'&&module.exports) module.exports=api;
else root.GateEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this);
