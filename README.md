# GateCraft — Digital Logic Workbench (Script Wars 2026)

A fixed-grid digital circuit simulator built with pure Vanilla HTML, CSS, JavaScript, and SVG for **Script Wars 2026 (Task #05)**. Place and wire logic gates, simulate feedback circuits like an SR-Latch without stack overflows using a double-buffered tick engine, and export/import circuits as JSON—with zero external dependencies or build tools.

**Live Demo:** https://scriptwars-gatelogic.vercel.app/
**Repository:** https://github.com/narayan0105/Scriptwars-Gatelogic

## Demo Video

https://github.com/user-attachments/assets/9817996e-7eb9-452a-ab2d-0885af512a6a

## Screenshots
<img width="1917" height="966" alt="Screenshot 2026-12-20 231644" src="https://github.com/user-attachments/assets/f7419f84-043d-4fe8-ba8f-c784b1e3a73c" />
<img width="1915" height="950" alt="Screenshot 2026-12-20 231547" src="https://github.com/user-attachments/assets/6f3c7543-2b75-4822-9682-51566b9f9b06" />
<img width="1916" height="967" alt="Screenshot 2026-12-20 231533" src="https://github.com/user-attachments/assets/07774861-7235-4087-aedb-dfa54814137a" />
<img width="1917" height="970" alt="Screenshot 2026-12-20 231749" src="https://github.com/user-attachments/assets/5a27981e-88a0-49e2-a271-2d4c9afd8bc9" />
<img width="1911" height="962" alt="Screenshot 2026-12-20 231704" src="https://github.com/user-attachments/assets/e466511f-b96e-4c2f-885c-649e4d289ba2" />

### 1. Half Adder Preset (Default State: A=0, B=0)
Clean dark workbench with the 1200×720 SVG grid, gate library (`AND`, `OR`, `NOT`, `XOR`, `Toggle input`, `LED output`), simulation controls (`Play`, `Pause`, `Step`, `Tick speed`), and Half Adder loaded.

### 2. Half Adder Active (A=1, B=0 → SUM=1, CARRY=0)
Toggling input `A` HIGH propagates green (`#62eac3`) signals through the `XOR` gate to light up the `SUM` LED while `CARRY` stays LOW.

### 3. SR-Latch Preset (Set State: S=1, R=0 → Q=1, Q bar=0)
Cross-coupled NOR feedback circuit (built with `OR` + `NOT` gates) running smoothly on the double-buffered tick loop, with fan-out to an extra LED output.

### 4. SR-Latch Reset State (R=1, S=0 → Q=0, Q bar=1)
Asserting `R` flips the feedback loop cleanly to `Q=0` and `Q bar=1` without recursion or stack overflows.

### 5. Clear Board State
Resetting the workspace cleanly (`Tick 0 · 0 components · 0 wires`, `Board cleared.`) with `localStorage` auto-save.

## Run Locally
Open `index.html` in a modern browser, or serve the folder locally:

```sh
python3 -m http.server 8000
```

Visit [http://localhost:8000](http://localhost:8000). A local server is recommended because browser `localStorage` behavior for `file://` URLs varies.

## Using the Workbench
1. Choose **AND**, **OR**, **NOT**, **XOR**, **Toggle input**, or **LED output** in the library and click an empty grid area.
2. Drag a component to move it. Positions snap to the 20-unit grid with overlap prevention.
3. Click an output pin and then an input pin to connect them. Each input accepts one wire; outputs can fan out.
4. Click a wire to remove it. Select a gate and press `Delete` / `Backspace` (or click **Delete selected gate**) to remove the gate and all attached wires.
5. Click a toggle to switch its value between `0` and `1`. Use **Play**, **Pause**, **Step**, and **Tick speed** (`1 Hz`–`20 Hz`) to advance the simulation.
6. Click **Half Adder** or **SR-Latch** to load a working preset (replaces the current board).
7. Use **Export JSON** / **Import JSON** to save and reload circuits. The current workspace auto-saves to `localStorage`.

Green indicates **HIGH (1)** and muted blue indicates **LOW (0)**. Unconnected inputs read `0`.

## Verify the Presets

**Half Adder** — Toggle `A` and `B` and allow at least three ticks for signals to propagate to the LEDs. `SUM` is `A XOR B` and `CARRY` is `A AND B`.

| A | B | SUM | CARRY |
|---|---|---|---|
| 0 | 0 | 0 | 0 |
| 0 | 1 | 1 | 0 |
| 1 | 0 | 1 | 0 |
| 1 | 1 | 0 | 1 |

**SR-Latch** — Load the preset, press **Play**, and turn `S` on for several ticks. Turn `S` off and observe `Q` remain HIGH. Turn `R` on for several ticks, then off, and observe `Q` remain LOW. `S` and `R` both HIGH is the invalid NOR-latch condition; simultaneously releasing both inputs from the invalid condition can produce oscillation in this discrete model.

## Simulation Design
`stepSimulation(board)` in `engine.js` uses a strict double-buffered two-phase loop:
1. **Phase 1 (Read & Evaluate):** Builds `inputsByGate` from the existing `wire.value` fields, evaluates each gate into `nextStates` (`Map`), and mutates zero wires or gates.
2. **Phase 2 (Commit & Publish):** Commits `gate.output = nextStates.get(gate.id)` for every gate, updates `wire.value = nextStates.get(wire.from)` for every wire, and increments `board.tick++`.

No gate evaluation calls another gate recursively, preventing `Maximum call stack size exceeded` on any feedback loop.

---

## README Questions

### Question 01 — Two Ticks of the SR-Latch & Why Double Buffering Matters
> Open your stepSimulation function and walk me through two ticks of an SR-Latch using your actual variables. What would break in your code if you updated the wire values directly instead of using a second buffer?

In `engine.js`, `stepSimulation(board)` runs in two separate phases:

```js
function stepSimulation(board) {
  // Phase 1 reads only old wire values. No gate or wire is mutated here.
  const inputsByGate = new Map(board.gates.map(g => [g.id, Array(TYPES[g.type]).fill(0)]));
  for (const wire of board.wires) inputsByGate.get(wire.to)[wire.pin] = wire.value;
  const nextStates = new Map();
  for (const gate of board.gates)
    nextStates.set(gate.id, evaluateGate(gate.type, inputsByGate.get(gate.id), gate.toggle));
  // Phase 2 commits gate outputs and publishes signals for the next tick.
  for (const gate of board.gates) gate.output = nextStates.get(gate.id);
  for (const wire of board.wires) wire.value = nextStates.get(wire.from);
  board.tick++;
}
```

In `preset('latch')`, `g1` is **R**, `g2` is **S**, `g3` is the upper **OR** feeding `g4` (**NOT**, driving **Q**), and `g5` is the lower **OR** feeding `g6` (**NOT**, driving **Q bar**). The preset starts seeded with `Q = 1` and `Q bar = 0`.

Setting `board.gates[0].toggle = 1` asserts **R**:

| Tick | `nextStates.get('g1')` | `nextStates.get('g3')` | `nextStates.get('g4')` | Explanation |
|---|---|---|---|---|
| **1** | `1` | `0` | `1` | `R` evaluates to `1` in `nextStates`, but `g3` (`OR`) still reads the old wire value `0` from `inputsByGate`. Phase 2 then publishes `R = 1` onto its outgoing wire. |
| **2** | `1` | `1` | `1` | `g3` (`OR`) now reads `R = 1` and evaluates to `1`. `g4` (`NOT`) still reads the previous tick's wire value (`0`) from `g3`, so it stays `1` until Tick 3. |

On Tick 3, `g4` becomes `0`, and subsequent ticks propagate that change across the cross-coupled feedback path.

**What would break without the second buffer (`nextStates`):**
If `wire.value` were updated directly inside the evaluation loop, gates positioned later in `board.gates` would read *new* values from the current tick while earlier gates read *old* values from the previous tick. Simulation results would depend on the arbitrary array order of `board.gates` instead of simultaneous discrete clock ticks, causing race conditions and breaking SR-Latch feedback behavior.

---

### Question 02 — Deleting a Gate with 3 Wires & Preventing ID Collisions After JSON Import
> When I delete a gate that has 3 wires attached, show me everything you clean up in your state and on the screen. Also, after I import a saved JSON file and place a new gate, how do you stop its ID from clashing with the imported ones?

**Deleting a gate with 3 attached wires:**
When you click **Delete selected gate** or press `Delete`/`Backspace`, `deleteSelected()` in `app.js` calls `E.removeGate(board, selected)` in `engine.js`:

```js
// engine.js
function removeGate(board, id) {
  board.gates = board.gates.filter(g => g.id !== id);
  board.wires = board.wires.filter(w => w.from !== id && w.to !== id);
}

// app.js
function deleteSelected() {
  if (!selected) return;
  E.removeGate(board, selected);
  selected = null;
  cancel();
  save();
  render();
  message('Component and attached wires removed.');
}
```
1. **State cleanup:** `board.gates` removes the gate itself, and `board.wires` filters out every wire where `w.from === id` or `w.to === id`—removing all 3 attached wires in one pass so no dangling references remain.
2. **UI & interaction cleanup:** `selected` is set to `null`, `cancel()` clears `tool`, `link`, `linkPoint`, and `drag`, `save()` persists the updated board to `localStorage`, and `render()` rebuilds the entire `<svg id="board">` DOM from the remaining `board.gates` and `board.wires`, instantly erasing the gate, its pins, and all 3 wires from the screen.

**Preventing ID clashes after importing JSON:**
First, `validateBoard(raw)` in `engine.js` checks every imported gate and wire ID against a `used` `Set` and rejects any duplicates. Second, whenever you place a new gate or wire, `nextId(board, prefix)` scans all existing IDs across **both** `board.gates` and `board.wires` and picks the first unused number:

```js
function nextId(board, prefix) {
  const used = new Set([...board.gates, ...board.wires].map(x => x.id));
  let n = 1;
  while (used.has(prefix + n)) n++;
  return prefix + n;
}
```
Because it dynamically checks the live `board` instead of relying on a separate counter that resets on import, a newly placed gate can never collide with an imported ID.

---

## JSON Format

| Field | Meaning |
|---|---|
| `version` | Schema version, currently `1` |
| `tick` | Completed simulation ticks |
| `gates` | Array of gate objects (`id`, `type`, `x`, `y`, `label`, `output`, `toggle`) |
| `wires` | Array of directed wire objects (`id`, `from`, `to`, `pin`, `value`) |

Import validates IDs, types (`AND`, `OR`, `NOT`, `XOR`, `TOGGLE`, `LED`), coordinates, signal bits (`0`/`1`), endpoints, and input occupancy before replacing the current board. Auto-save uses the `localStorage` key `gatecraft.workspace.v1`.

## Automated Tests

```sh
node test.js
```

The dependency-free test script verifies the Half Adder truth table, SR-Latch set/reset/hold, JSON round-trip, deletion cleanup, ID uniqueness, invalid import rejection, and **100,000 ticks** of a self-connected `NOT` feedback oscillator without stack overflow.

## Files
- `index.html` — interface and simulation controls
- `style.css` — responsive dark workbench styling
- `engine.js` — pure circuit model, double-buffered tick engine, presets, and validation
- `app.js` — SVG rendering, pointer drag/wiring interactions, and persistence
- `test.js` — automated engine tests

## License
MIT License
````[cite: 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15]
