# Bliss, alive: gotchas

Code traps found while building this world (17 Dec 2026). Each one has its fix in code, and the commit is named.

| # | Trap | Symptom | Fix | Commit |
|---|---|---|---|---|
| G1 | Rejection sampling with no cap. `buildSlots()` retried a perch slot until it landed outside the pond, always around the same patch. | With a larger flight area (1,000 flies), a patch sat wholly inside the pond. The loop never ended and the page never loaded ("Artifact took too long to load"). | Retries move to another patch after 8 misses and stop at 400. Any "retry until it fits" loop needs a cap. | `0fcd2b4` |
| G2 | GPU-only terrain term. The shader's `terrainH` adds an fbm roll that the JS twin `terrainH(x, z)` doesn't compute. | Raising the roll from 120 to 300 cm let the orbit camera sink into the Bliss hill, so the grass was seen from below. | Camera clamps use `groundClear()` (JS height + the roll's maximum). Roll back to 120 cm. Change both copies together, or add a margin. | `1f0af68` |
| G3 | Per-fly bone texture at scale. One 204-texel row per fly was re-uploaded every frame. | 1,000 flies meant 3.2 MB per frame. | Bone atlas: live rows for the 96 biggest-on-screen flies, shared baked rows for the rest (`LIVE_ROWS`, `writeAtlas`, `bakedRow`). | `9354890` |
| G4 | LOD by distance alone. Every fly near the camera chose a detailed mesh. | LOD2 is 8.4 k triangles: 1,000 flies made 8.4 M, and 17 M with shadows. | Per-tier caps fill the detail LODs nearest-first (`LOD_CAP`). Everything else is LOD3, a 200-triangle fly lofted from the LOD2 body. | `9354890` |
| G5 | Spawning a big flock in a tiny ring. | 1,000 overlapping wing fans in front of the camera on the first frame. | Spawn radius scales with the flight area. | `9354890` |
| G6 | Test harness workarounds. A test-only `__bootCount` flag made the boot hang (G1) look like test-machine slowness. | The bug shipped. | Flag removed. Tools clear their output and exit non-zero on timeout (`tools/`). Rule: a stall is a bug until it is bisected. | this branch |
| G7 | Camera layers for a mode switch. Hiding objects for the Specimen view would fight per-frame code that re-shows them (pond, grass tiers, pollen). | — | Flies and lights also live on layer 2. The camera renders only layer 2 in Specimen view. `updateSun()` re-applies the Specimen lights. | `9354890` |
