# Postdraft diagrams for LearnHarness

A LearnHarness community plugin that draws postdraft's JSON diagram and chart fences
(`tree`, `graph`, `flow`, `sequence`, `lanes`, `pipeline`, `warp`, `sortnet`, `topology`,
`layers`, `structure`, `tokens`, `trellis`, `nn`, `tensors`, `sankey`, `er`, `chart <kind>`)
inside lessons, with postdraft's own renderer, and teaches the teacher, prober and practice
agents how to write them (`src/instructions.md`).

```sh
npm install
npm run sdk                     # LearnHarness plugin API types from ~/tools/learnharness
npm test                        # every example in the instructions must render
npm run install:local -- "$HOME/Library/Application Support/LearnHarness Dev/data/plugins"
```

Then enable it in Settings → Community plugins (or `plugins-state.json`) and restart the app.
