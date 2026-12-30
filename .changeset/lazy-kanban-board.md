---
"@asteby/metacore-runtime-react": patch
---

`DynamicKanban` loads on first use, with a skeleton of lanes meanwhile, so hosts that ship the package index in their shell download less at startup. Same name and props; its pure helpers (`deriveStages`, `groupByStage`…) are still exported from the index.
