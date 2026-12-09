---
title: Warp divergence
---

The `warp` fence draws a GPU launch one warp per row. Every lane is coloured by the branch path its
thread takes, so a warp whose lanes disagree stands out: the hardware runs each path in turn with
the other lanes masked off.

## A bounds check

Two blocks of 64 threads guard `if (i < n)` with `n = 101`. Only the warp holding threads 96 to 127
has threads on both sides of the cutoff.

```warp
{
  "title": "if (i < n) with n = 101, launched <<<2, 64>>>",
  "note": "Three warps are uniform; one runs the body with 27 lanes idle",
  "threads": 128,
  "blockSize": 64,
  "paths": [{"label": "i < n: runs the body", "tone": "good", "threads": [[0, 100]]}]
}
```

## An if/else on lane parity

Even and odd lanes take different branches, so every warp runs both paths one after the other.

```warp
{
  "title": "if (threadIdx.x % 2 == 0) ... else ...",
  "threads": 32,
  "paths": [
    {"label": "even: if", "threads": [0, 2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30]},
    {"label": "odd: else", "threads": [1, 3, 5, 7, 9, 11, 13, 15, 17, 19, 21, 23, 25, 27, 29, 31]}
  ]
}
```
