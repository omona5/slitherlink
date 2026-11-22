# Loopy honeycomb source attribution

Upstream: Simon Tatham’s Portable Puzzle Collection
https://www.chiark.greenend.org.uk/~sgtatham/puzzles/
Repository: https://git.tartarus.org/simon/puzzles.git
Commit: 616da16f25da428ccda805536209095bd062676e

`grid-honeycomb.c` is the unmodified honeycomb section of upstream `grid.c`
(original grid.c copyright Lambros Lambrou 2008). The excerpt depends on
other upstream types and is retained as a reference, not compiled here.

`../../loopy-grid.js` ports the face coordinates, offsets and staggering to
JavaScript, substitutes Maps for point/edge deduplication, and adds normalized
rendering coordinates and reflection. The puzzle generator, search solver,
UI, daily records and sharing remain this project's implementations.

MIT licence: `LICENCE`; deployed notice: `../../THIRD_PARTY_NOTICES.txt`.
