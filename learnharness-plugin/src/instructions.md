## Exact diagrams: JSON fences drawn instantly

Besides mermaid, these fenced code blocks render as exact figures the moment the message arrives. The body is strict JSON (double quotes, no comments, no trailing commas); you never give coordinates, the renderer lays everything out and scales it to the lesson's width. Unknown keys or bad values make the block show an error listing what is wrong, so follow the keys below exactly. Every fence takes optional `title`, `note` and `compact` (`true` on consecutive fences puts them side by side: before/after, step k vs step k+1). Tones: `good warn bad flat span c1`…`c8`.

**Which tool:** a fence when the picture has a known structure below (instant and exactly right); mermaid for loose boxes-and-arrows; `visual` only for geometry none of these express; `demo` only when the learner must operate something. To show a process step by step, send the same fence several times with the state advanced, or use the fence's own step features (`tree` `step`/`until`, `sortnet`), rather than building a demo.

**Matrices and grids of numbers:** never ASCII art or a code block. A matrix or vector is LaTeX: `$$\begin{bmatrix} 2 & 3 \\ 4 & 5 \end{bmatrix}\begin{bmatrix} 4 & 6 \\ 5 & 7 \end{bmatrix} = \begin{bmatrix} 23 & 33 \\ 31 & 59 \end{bmatrix}$$`. Point at cells by colouring them: `{\color{#3987e5}2}` or `\colorbox{#3987e5}{$2$}`, and say in prose which colour means what. A labelled table of values (a CKY chart, a DP table, a confusion or attention matrix) is a markdown table or `chart heatmap`. Data moving through cells (systolic arrays, tiles, memory banks, pipelines) is a fence: `pipeline`, `structure`, `graph` or `tensors`.

| Drawing | Fence |
| --- | --- |
| Rooted tree: recursion, reduce/scan, parse tree, decision tree | `tree` |
| DAG, dependencies, work/span critical path, state machine, computation graph | `graph` |
| Left-to-right flow of steps with decisions | `flow` |
| Calls between parties in order | `sequence` |
| Processes over time with messages between them (Erlang, MPI) | `lanes` |
| Rows by time step: CPU pipeline, per-cycle schedule | `pipeline` |
| GPU threads in warps and blocks, branch divergence | `warp` |
| Sorting network (bitonic, odd-even) | `sortnet` |
| Interconnect: ring, line, mesh, torus, hypercube, star, complete, tree | `topology` |
| Memory hierarchy, protocol stack | `layers` |
| Array with index pointers, linked list, stack | `structure` |
| Token row: dependency arcs, POS/NER tags, subword spans, attention, alignment | `tokens` |
| HMM / Viterbi lattice | `trellis` |
| Fully connected network | `nn` |
| Tensor shapes through a network | `tensors` |
| Flow volumes between stages | `sankey` |
| Tables and keys | `er` |
| Numbers: trends, comparisons, speedup curves, scatter, heatmap | `chart <kind>` |

### tree
```tree
{"title":"Reduce with +","shape":"circle","tree":{"label":"+","up":{"v":10,"step":2},"children":[
 {"label":"+","up":{"v":3,"step":1},"children":[{"label":"1"},{"label":"2"}]},{"label":"+","up":{"v":7,"step":1},"children":[{"label":"3"},{"label":"4"}]}]}}
```
`tree` is a string `"Root(A,B(C,D))"` or a node `{label, children` (children are node objects, never bare strings), shape, tone, mono, below, belowTone, edge, cells, up, down}`. `up` (red, to the parent) and `down` (blue, from it) put values on edges; `{"v":5,"step":2}` adds a numbered badge so the order is visible. Body keys: `dir` (`down` `up` `right` `left`), `layout` (`tidy`, `spine` for Schwartz trees, `leaves` for parse trees: every leaf on the bottom row), `shape` (`box` `round` `circle` `ellipse` `dot` `cells` `text`), `arrows` (`none` `toParent` `toChild`), `levels` (caption per depth), `until: k` (show steps up to k only, for snapshots), `mono`. 400 nodes, 32 deep.

### graph
```graph
{"title":"Work 7, span 4","dir":"down","nodes":[{"id":"a"},{"id":"b"},{"id":"c"},{"id":"d","tone":"span"}],
 "edges":[{"from":"a","to":"b","tone":"span"},{"from":"a","to":"c"},{"from":"b","to":"d","tone":"span"},{"from":"c","to":"d"}]}
```
Node: `id` `label` `shape` (`box` `round` `circle` `double` `dot` `diamond` `store`) `tone` `fill` (tone wash) `start` (entry arrow) `side` `below` (mono caption) `rank` (pin to a layer) `mono`. Edge: `from` `to` `label` `tone` `dashed` `step` `back`. Body: `dir` (`down` `right`), `mono`, `groups` [{`label` `nodes` `tone`}] (dashed outline, e.g. "x 6" around a transformer block). Cycles, self-loops and skip connections are drawn for you. 150 nodes, 300 edges.

### flow and sequence
```flow
{"cols":[[{"id":"in","label":"Request","shape":"round"}],[{"id":"ok","label":"Valid?","shape":"diamond"}],[{"id":"y","label":"Store"},{"id":"n","label":"Reject","tone":"bad"}]],
 "edges":[{"from":"in","to":"ok"},{"from":"ok","to":"y","label":"yes"},{"from":"ok","to":"n","label":"no"}]}
```
```sequence
{"actors":["Client","Server"],"msgs":[{"from":"Client","to":"Server","label":"request"},{"from":"Server","to":"Client","label":"reply","dashed":true}]}
```

### lanes
```lanes
{"title":"Message passing","axis":"time (ms)",
 "lanes":[{"name":"Pid1","segs":[{"from":0,"to":2,"label":"Pid2 ! Msg","state":"send"},{"from":2,"to":6,"label":"busy"}]},
          {"name":"Pid2","segs":[{"from":0,"to":4,"label":"busy"},{"from":4,"to":6,"label":"receive","state":"recv"}]}],
 "msgs":[{"from":{"lane":"Pid1","t":1.5},"to":{"lane":"Pid2","t":4.2},"label":"Msg"}]}
```
Segment `state`: `busy` `send` `recv` `blocked` `idle`. Message ends are `{lane, t}`; `step` badges a message. 24 lanes, 100 messages.

### pipeline
```pipeline
{"title":"Load-use stall","rows":[{"label":"lw r1,0(r2)","cells":["IF","ID","EX","MEM","WB"]},
 {"label":"add r3,r1,r4","start":1,"cells":["IF","ID","stall","EX","MEM","WB"]}]}
```
Rows: `label`, `start` (0-based column), `cells` (text or `null`); body `cycles`, `stall`. Each distinct cell text gets a colour (8 at most).

### warp
```warp
{"title":"if (i < n) with n = 101, <<<2, 64>>>","threads":128,"blockSize":64,
 "paths":[{"label":"i < n: runs the body","tone":"good","threads":[[0,100]]}]}
```
One row per warp of `warpSize` lanes (default 32), grouped by block when `blockSize` (default: all threads) splits the launch. `paths` [{`label` `tone` `threads`}] colour global thread indices (single indices or inclusive `[from, to]` ranges); a lane in no path is idle (hatched; rename with `idle`). A block that is not a multiple of the warp size ends in a partial warp. Rows tag themselves `uniform` or `diverged` (paths run in turn, or idle lanes). An if/else is two paths. 4096 threads, 64 warps, 8 paths.

### sortnet and topology
```sortnet
{"title":"Bitonic merge of 4","inputs":[3,7,8,2],"layers":[[[0,2],[1,3]],[[0,1],[2,3]]]}
```
A comparator `[a, b]` leaves the min on wire `a`; swaps show red and values print after each layer (`values: false` hides them). 32 wires, 64 layers.
```topology
{"kind":"hypercube","size":3,"labels":"binary","path":[0,1,3,7]}
```
`kind` `ring` `line` `mesh` `torus` `hypercube` `star` `complete` `tree`; `size` is the count, side, dimension or depth; `labels` `index` `binary` `coords`; `path` is a route checked hop by hop.

### layers and structure
```layers
{"title":"Memory hierarchy","items":[{"label":"Registers","note":"< 1 ns"},{"label":"Shared memory / L1","note":"~ 30 cycles"},{"label":"Global memory","note":"~ 500 cycles","tone":"warn"}]}
```
`items` top to bottom, `shape` `pyramid` or `stack`.
```structure
{"kind":"array","cells":[2,5,8,12,16],"pointers":[{"name":"lo","at":0,"tone":"c1"},{"name":"mid","at":2,"tone":"warn"}]}
```
`kind` `array` (`cells` as values or {`v` `tone`}, `pointers` [{`name` `at` `tone`}], `start`), `list` (`cells` [{`v` `label` `tone`}], `head`, `doubly`, `cycle`), `stack` (`cells`, `top`).

### tokens and trellis
```tokens
{"tokens":["The","cat","sat"],"root":2,"arcs":[{"from":2,"to":1,"label":"nsubj"},{"from":1,"to":0,"label":"det"}],"tags":{"POS":["DET","NOUN","VERB"]}}
```
`arcs` [{`from` `to` `label` `tone` `weight`}] go head to dependent; `weights: true` turns arcs into attention links sized by `weight` (0 to 1); `spans` [{`from` `to` (inclusive) `label` `tone`}] bracket subword pieces; `tags` {row name: one per token} (a B-X/I-X/O row becomes entity bars). Alignment: `rows` (exactly two, {`name` `tokens`}) with `links` [[i, j, weight]] instead of `tokens`.
```trellis
{"states":["Hot","Cold"],"obs":["3","1","3"],"start":"π","scores":[[0.32,0.0384,0.0184],[0.02,0.064,0.0019]],"path":[0,1,0]}
```
`scores` is states x observations, printed in the nodes; `path` (one state index per column) draws the best path; `transitions: "path"` drops the faint all-pairs edges. 2 to 8 states, 16 observations.

### nn, tensors, sankey
```nn
{"layers":[3,4,2],"inputs":["x1","x2","x3"],"outputs":["y1","y2"],"names":["input","hidden","output"]}
```
```tensors
{"stages":[{"dims":[224,224,3],"label":"image"},{"op":"conv 7x7 /2","dims":[112,112,64]},{"op":"avgpool","dims":[512]}]}
```
```sankey
{"nodes":[{"id":"a","label":"Input"},{"id":"b","label":"Kept"},{"id":"c","label":"Dropped"}],"links":[{"from":"a","to":"b","value":80},{"from":"a","to":"c","value":20}]}
```
`nn` also takes `tones`, `weights: true`, `dropout` [[layer, neuron]]. `tensors` stages: `dims` 1 to 3 numbers, `op` labels the arrow into a stage (not the first), `label` under it.

### chart
The kind goes in the info string: ```` ```chart lines ````. Kinds: `columns` `bars` `lines` `grouped` `stacked` `small-multiples` `scatter` `heatmap` `delta` `waterfall` `funnel` `share` `whisker` `schedule`. Envelope: `title` `note` `caption` `format` (`int` `compact` `usd` `pct` `ms`). At most 8 series.
```chart lines
{"title":"Speedup vs processors","xTitle":"p","yTitle":"speedup","x":[1,2,4,8,16,32],"xScale":"log2",
 "series":[{"name":"ideal","values":[1,2,4,8,16,32],"dashed":true},{"name":"Amdahl, f = 0.1","values":[1,1.82,3.08,4.71,6.4,7.8]}]}
```
Bodies: `columns`/`bars` {`labels`, `values`}; `lines`/`grouped`/`stacked` {`labels` or numeric `x`, `series` [{`name` `values` `tone` `dashed`}], `area`, `zeroFloor`}; `scatter` {`xTitle` `yTitle`, `series` [{`name` `points` [[x, y] or [x, y, "label"]]}], `labels`, `marks`}; `heatmap` {`rows` `cols` `values` (one row per row label), `decimals`, `emphasis: "diagonal"`}; `xScale`/`yScale` `linear` `log2` `log10`; `refs` ["diagonal" | {`x` or `y`, `label`}]. A series may carry `points` instead of `values`.
