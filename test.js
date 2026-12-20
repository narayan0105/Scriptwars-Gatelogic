const assert=require('node:assert/strict');
const E=require('./engine.js');
const settle=(b,n=12)=>{for(let i=0;i<n;i++)E.stepSimulation(b);};
for(const [a,c] of [[0,0],[0,1],[1,0],[1,1]]){
  const b=E.preset('half');b.gates[0].toggle=a;b.gates[1].toggle=c;settle(b);
  assert.equal(b.gates[4].output,a^c);assert.equal(b.gates[5].output,a&c);
}
const latch=E.preset('latch');
const outputs=()=>[latch.gates[6].output,latch.gates[7].output];
settle(latch);assert.deepEqual(outputs(),[1,0]);
latch.gates[0].toggle=1;settle(latch);assert.deepEqual(outputs(),[0,1]);
latch.gates[0].toggle=0;settle(latch);assert.deepEqual(outputs(),[0,1]);
latch.gates[1].toggle=1;settle(latch);assert.deepEqual(outputs(),[1,0]);
latch.gates[1].toggle=0;settle(latch);assert.deepEqual(outputs(),[1,0]);
const copy=E.validateBoard(JSON.parse(JSON.stringify(latch)));
assert.deepEqual(copy,latch);
const removed=copy.gates[2].id;
E.removeGate(copy,removed);assert(!copy.wires.some(w=>w.from===removed||w.to===removed));
const added=E.addGate(copy,'NOT',800,300);
assert.equal(new Set([...copy.gates,...copy.wires].map(x=>x.id)).size,copy.gates.length+copy.wires.length);
assert(added);
assert.throws(()=>E.validateBoard({...latch,wires:[{id:'w999',from:'missing',to:'g1',pin:0,value:0}]}));
const oscillator=E.createBoard(),not=E.addGate(oscillator,'NOT',100,100);
E.connect(oscillator,not.id,not.id,0);settle(oscillator,100000);
assert.equal(oscillator.tick,100000);
console.log('PASS: half adder truth table, latch set/reset/hold, JSON round-trip, deletion, IDs, validation, 100k feedback ticks');
