async () => {
  const { newGame, spawnOf } = await import('/src/remicrack/partida.ts')
  const { scoringMoves, playMove, swapped, findMatches } =
    await import('/src/remicrack/remicrack.ts')
  const { rackTargets, placeFromRack } =
    await import('/src/remicrack/faristol.ts')
  const scenes = {}
  for (const seed of [1, 3, 7, 79, 85, 109]) {
    const level = seed < 75 ? 1 : seed - 60
    const g = newGame(
      { level, step: level - 1, fails: 0, best: 0, recent: [] },
      level,
      false,
      false,
      seed,
    )
    const { grid, cells, rack, layout } = g
    const save = { ...g, ...layout }
    delete save.layout
    const spawn = spawnOf(g)
    for (const [a, b] of scoringMoves(grid, layout.mask, cells)) {
      const r = playMove(grid, a, b, { ...g.rng }, spawn)
      const next = swapped(grid, a, b),
        lines = findMatches(next),
        line = lines[0]
      const scene = { save, a, b, lines, points: r.points, n: r.steps.length }
      if (level === 1) {
        if (!scenes.start && lines.length >= 2 && scene.n >= 3)
          scenes.start = scene
        if (!scenes.win && scene.n === 2)
          scenes.win = {
            ...scene,
            save: { ...save, score: Math.ceil(g.target * 1.6) - 1 },
          }
        if (lines.length !== 1 || scene.n > 2 || line.dir !== 'row') continue
        const pcs = line.cells.map((p) => next[p.row][p.col])
        if (
          pcs.some((p) => p.kind !== 'tile' || p.special) ||
          line.cells[0].col < 1 ||
          line.cells[0].col > 4 ||
          a.row < 2 ||
          a.row > 5
        )
          continue
        if (
          line.kind === 'escala' &&
          pcs.map((p) => p.value).join('') !== '123'
        )
          continue
        scenes[line.kind] ??= scene
      } else if (
        layout.elements.some((e) =>
          ['gel', 'cadena', 'teranyina'].includes(e),
        ) &&
        scene.n > 1
      ) {
        for (const e of layout.elements)
          if (['gel', 'cadena', 'teranyina'].includes(e)) scenes[e] ??= scene
      }
    }
    for (const [slot, tile] of rack.tiles.entries()) {
      for (const { pos: b, placement } of rackTargets(
        grid,
        tile,
        layout.mask,
        cells,
      )) {
        const joker = grid[b.row][b.col].special === 'comodi'
        if (!joker && (placement.value < 30 || scenes.rack)) continue
        const r = placeFromRack(grid, b, tile, { ...g.rng }, spawn, joker)
        if (!r.used) continue
        scenes[joker ? 'joker' : 'rack'] ??= {
          save: { ...save, rack: { ...rack, opened: joker } },
          slot,
          b,
          n: r.steps.length,
          placement,
        }
      }
    }
  }
  return scenes
}
