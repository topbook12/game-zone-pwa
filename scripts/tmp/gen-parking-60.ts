/**
 * Phase 7 (v3 Day 61–70) — generate parking levels 41–60 (fast A* edition).
 *
 * Usage: bun scripts/tmp/gen-parking-60.ts <lo> <hi> <seedBase>
 *   hunts 2 boards per par for every par in [lo..hi]; prints TS lines.
 *
 * Speed vs the old BFS edition:
 *  - state key = one char per vehicle (positions only; len/dir fixed per index)
 *  - child keys derived by single-char replacement (no array copies)
 *  - A* with admissible heuristic (X exit distance + distinct row-2 blockers)
 *    + pop budget → deep jams resolve fast, hopeless boards bail early.
 */

interface Vehicle {
  id: string
  x: number
  y: number
  len: number
  dir: 'h' | 'v'
}

type Dir = 'h' | 'v'

const LO = Number(process.argv[2] ?? 22)
const HI = Number(process.argv[3] ?? 31)
const SEED_BASE = Number(process.argv[4] ?? 4_000_000)
const PER_PAR = 2
const POP_BUDGET = 150_000
const PAR_CAP = HI + 3 // bail once we know par exceeds this

/* ------------------------------ core ------------------------------ */

function cellsOf(v: Vehicle): Array<[number, number]> {
  const out: Array<[number, number]> = []
  for (let i = 0; i < v.len; i++) {
    out.push(v.dir === 'h' ? [v.x + i, v.y] : [v.x, v.y + i])
  }
  return out
}

function occupiedSet(vs: Vehicle[]): Set<string> {
  const s = new Set<string>()
  for (const v of vs) for (const [x, y] of cellsOf(v)) s.add(`${x},${y}`)
  return s
}

function isWin(vs: Vehicle[]): boolean {
  const x = vs.find((v) => v.id === 'X')!
  return x.x + x.len >= 6
}

/** All legal one-slide moves as (vehicle index → new x,y). */
function legalSlideMoves(vs: Vehicle[]): Array<{ vi: number; x: number; y: number }> {
  const occ = occupiedSet(vs)
  const moves: Array<{ vi: number; x: number; y: number }> = []
  for (let vi = 0; vi < vs.length; vi++) {
    const v = vs[vi]
    for (const step of [-1, 1]) {
      for (let dist = 1; dist < 6; dist++) {
        const leadX = v.dir === 'h' ? (step === 1 ? v.x + v.len - 1 + dist : v.x - dist) : v.x
        const leadY = v.dir === 'v' ? (step === 1 ? v.y + v.len - 1 + dist : v.y - dist) : v.y
        if (leadX < 0 || leadX > 5 || leadY < 0 || leadY > 5) break
        if (occ.has(`${leadX},${leadY}`)) break
        moves.push({
          vi,
          x: v.dir === 'h' ? v.x + step * dist : v.x,
          y: v.dir === 'v' ? v.y + step * dist : v.y,
        })
      }
    }
  }
  return moves
}

/** Compact key: one char per vehicle (6*6=36 cells → A..). Order = vehicle order. */
function stateKey(vs: Vehicle[]): string {
  let k = ''
  for (let i = 0; i < vs.length; i++) k += String.fromCharCode(65 + vs[i].y * 6 + vs[i].x)
  return k
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const LETTERS = 'ABCDEFGHIJKL'.split('')

function randomDense(rng: () => number, minPlaced: number): Vehicle[] | null {
  const vs: Vehicle[] = []
  const occ = new Set<string>()
  const fits = (len: number, dir: Dir, x: number, y: number): boolean => {
    for (let i = 0; i < len; i++) {
      const cx = dir === 'h' ? x + i : x
      const cy = dir === 'h' ? y : y + i
      if (cx > 5 || cy > 5) return false
      if (occ.has(`${cx},${cy}`)) return false
    }
    return true
  }
  const place = (id: string, len: number, dir: Dir, x: number, y: number) => {
    const v: Vehicle = { id, x, y, len, dir }
    vs.push(v)
    for (const [cx, cy] of cellsOf(v)) occ.add(`${cx},${cy}`)
  }

  // X on row 2, left bias: long escapes + many blockers → deep pars
  const xr = rng()
  const xX = process.env.XZERO === '1' ? 0 : xr < 0.55 ? 0 : xr < 0.85 ? 1 : 2
  place('X', 2, 'h', xX, 2)

  const letters = [...LETTERS]
  for (let i = letters.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[letters[i], letters[j]] = [letters[j], letters[i]]
  }
  let next = 0
  const takeId = (): string | null => (next < letters.length ? letters[next++] : null)

  // PASS 1 — force vertical blockers across row 2 right of X (difficulty driver)
  for (let cx = xX + 2; cx < 6; cx++) {
    if (rng() > (Number(process.env.BPROB ?? 0.62))) continue // leave breathing room — 4/4 makes par 40+
    const id = takeId()
    if (!id) break
    // variants covering (cx, 2), longest first (long cars jam harder)
    const variants: Array<[number, number, Dir]> = [
      [3, 0, 'v'],
      [3, 1, 'v'],
      [3, 2, 'v'],
      [2, 1, 'v'],
      [2, 2, 'v'],
    ]
    // shuffle variant order slightly but keep length preference
    if (rng() < 0.35) {
      const i = 1 + Math.floor(rng() * 2)
      ;[variants[0], variants[i]] = [variants[i], variants[0]]
    }
    for (const [len, y, dir] of variants) {
      if (fits(len, dir, cx, y)) {
        place(id, len, dir, cx, y)
        break
      }
    }
  }

  // PASS 2 — dense random packing of the rest
  let placed = vs.length - 1
  for (let attempt = 0; attempt < 400 && placed < letters.length; attempt++) {
    const id = letters[placed]
    const len = rng() < 0.42 ? 3 : 2
    const dir: Dir = rng() < 0.62 ? 'v' : 'h'
    const x = Math.floor(rng() * 6)
    const y = Math.floor(rng() * 6)
    if (dir === 'h' && y === 2 && x + len > xX) continue
    if (!fits(len, dir, x, y)) continue
    place(id, len, dir, x, y)
    placed++
  }
  if (placed < minPlaced) return null
  const maxVeh = Number(process.env.MAXVEH ?? 0)
  if (maxVeh > 0 && vs.length - 1 > maxVeh) return null
  return vs
}
/* ------------------------------ A* exact par ------------------------------ */

/** Binary min-heap on f (then g). */
class Heap {
  private a: Array<{ k: string; vs: Vehicle[]; g: number; f: number }> = []
  get size(): number {
    return this.a.length
  }
  peek(): { f: number } | undefined {
    return this.a.length > 0 ? this.a[0] : undefined
  }
  push(n: { k: string; vs: Vehicle[]; g: number; f: number }): void {
    const a = this.a
    a.push(n)
    let i = a.length - 1
    while (i > 0) {
      const p = (i - 1) >> 1
      if (a[p].f <= a[i].f) break
      ;[a[p], a[i]] = [a[i], a[p]]
      i = p
    }
  }
  pop(): { k: string; vs: Vehicle[]; g: number; f: number } | undefined {
    const a = this.a
    if (a.length === 0) return undefined
    const top = a[0]
    const last = a.pop()!
    if (a.length > 0) {
      a[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1
        const r = l + 1
        let m = i
        if (l < a.length && a[l].f < a[m].f) m = l
        if (r < a.length && a[r].f < a[m].f) m = r
        if (m === i) break
        ;[a[m], a[i]] = [a[i], a[m]]
        i = m
      }
    }
    return top
  }
}

/** Admissible lower bound: X needs ≥1 slide (if not home) + one move per
 *  distinct vehicle occupying row-2 cells right of X. Slides move any
 *  distance, so counting cells would OVERESTIMATE and break A*. */
function heuristic(vs: Vehicle[]): number {
  const x = vs.find((v) => v.id === 'X')!
  const need = x.x + x.len >= 6 ? 0 : 1
  const blockers = new Set<string>()
  for (const v of vs) {
    if (v.id === 'X') continue
    if (v.y <= 2 && v.y + v.len - 1 >= 2) {
      // occupies row 2 — check overlap with cells right of X
      for (let cx = x.x + 2; cx < 6; cx++) {
        if (v.dir === 'h' && v.y === 2 && cx >= v.x && cx < v.x + v.len) blockers.add(v.id)
        if (v.dir === 'v' && v.x === cx && 2 >= v.y && 2 < v.y + v.len) blockers.add(v.id)
      }
    }
  }
  return need + blockers.size
}

/** Exact optimal par via A*, or null if the par exceeds PAR_CAP / unsolvable. */
function exactPar(start: Vehicle[]): number | null {
  if (isWin(start)) return 0
  const h0 = heuristic(start)
  if (h0 > PAR_CAP) return null
  const open = new Heap()
  const startKey = stateKey(start)
  open.push({ k: startKey, vs: start.map((v) => ({ ...v })), g: 0, f: h0 })
  const bestG = new Map<string, number>([[startKey, 0]])
  let pops = 0
  while (open.size > 0 && pops < POP_BUDGET) {
    // A* early exit: every remaining path costs more than PAR_CAP already
    const top = open.peek()!
    if (top.f > PAR_CAP) return null
    const cur = open.pop()!
    pops++
    if (isWin(cur.vs)) return cur.g
    const g = bestG.get(cur.k)
    if (g === undefined || cur.g > g) continue // stale entry
    for (const m of legalSlideMoves(cur.vs)) {
      const moved = cur.vs.map((v, i) => (i === m.vi ? { ...v, x: m.x, y: m.y } : v))
      const k = stateKey(moved)
      const ng = cur.g + 1
      if ((bestG.get(k) ?? Infinity) <= ng) continue
      bestG.set(k, ng)
      const h = heuristic(moved)
      if (ng + h > PAR_CAP) continue
      open.push({ k, vs: moved, g: ng, f: ng + h })
    }
  }
  return null // budget exhausted (too hard) or open empty (unsolvable)
}

/** BENCH-only: same A* with a much higher cap to map the deep band. */
function exactParHigh(start: Vehicle[]): number | null {
  if (isWin(start)) return 0
  const open = new Heap()
  const startKey = stateKey(start)
  open.push({ k: startKey, vs: start.map((v) => ({ ...v })), g: 0, f: heuristic(start) })
  const bestG = new Map<string, number>([[startKey, 0]])
  let pops = 0
  const CAP = 44
  while (open.size > 0 && pops < POP_BUDGET) {
    const top = open.peek()!
    if (top.f > CAP) return null
    const cur = open.pop()!
    pops++
    if (isWin(cur.vs)) return cur.g
    const g = bestG.get(cur.k)
    if (g === undefined || cur.g > g) continue
    for (const m of legalSlideMoves(cur.vs)) {
      const moved = cur.vs.map((v, i) => (i === m.vi ? { ...v, x: m.x, y: m.y } : v))
      const k = stateKey(moved)
      const ng = cur.g + 1
      if ((bestG.get(k) ?? Infinity) <= ng) continue
      bestG.set(k, ng)
      const h = heuristic(moved)
      if (ng + h > CAP) continue
      open.push({ k, vs: moved, g: ng, f: ng + h })
    }
  }
  return null
}

/* ------------------------------ hunt ------------------------------ */

const wanted = new Map<number, Vehicle[][]>()
for (let p = LO; p <= HI; p++) wanted.set(p, [])
const seen = new Set<string>()
let scanned = 0
const t0 = Date.now()
const TIME_BUDGET_MS = 400_000
const BENCH = process.env.BENCH === '1'
const VERIFY = process.env.VERIFY === '1'

// VERIFY mode: A* must reproduce the exact par of all 40 shipped levels.
if (VERIFY) {
  const { LEVELS } = await import('../../src/lib/parking/levels')
  let bad = 0
  const t0 = Date.now()
  LEVELS.forEach((lv, i) => {
    const vs: Vehicle[] = lv.vehicles.map((v) => ({ id: v.id, x: v.x, y: v.y, len: v.len, dir: v.dir as 'h' | 'v' }))
    // validity: in-bounds + no overlaps + X present on row 2
    const occ = new Map<string, string>()
    let valid = true
    for (const v of vs) {
      for (const [cx, cy] of cellsOf(v)) {
        if (cx < 0 || cx > 5 || cy < 0 || cy > 5) valid = false
        const key = `${cx},${cy}`
        if (occ.has(key)) valid = false
        occ.set(key, v.id)
      }
    }
    const x = vs.find((v) => v.id === 'X')
    if (!x || x.y !== 2 || x.dir !== 'h' || x.len !== 2) valid = false
    if (!valid) {
      bad++
      console.error(`level ${i + 1}: INVALID BOARD`)
      return
    }
    const got = exactPar(vs)
    if (got !== lv.par) {
      bad++
      console.error(`level ${i + 1}: shipped par=${lv.par} computed=${got} MISMATCH`)
    }
  })
  console.log(VERIFY_RESULT(bad, LEVELS.length, Date.now() - t0))
  process.exit(0)
}

function VERIFY_RESULT(bad: number, total: number, ms: number): string {
  return bad === 0 ? `VERIFY OK: all ${total} shipped pars reproduced in ${ms}ms` : `VERIFY FAILED: ${bad}/${total} mismatches`
}

// BENCH mode: report the par distribution of everything scanned for 20 s
if (BENCH) {
  const dist = new Map<number, number>()
  const tb = Date.now() + 20_000
  let fast = 0
  let slow = 0
  for (let i = 0; Date.now() < tb; i++) {
    const minPlaced = i % 2 === 0 ? 9 : 10
    const rng = mulberry32(SEED_BASE + i * 104_729)
    const vs = randomDense(rng, minPlaced)
    if (!vs) continue
    const key = stateKey(vs)
    if (seen.has(key)) continue
    seen.add(key)
    const tA = performance.now()
    const par = process.env.BENCH_CAP ? exactParHigh(vs) : exactPar(vs)
    if (performance.now() - tA > 50) slow++
    else fast++
    if (par !== null) dist.set(par, (dist.get(par) ?? 0) + 1)
    else dist.set('over-cap', (dist.get('over-cap') ?? 0) + 1)
  }
  console.log(`fast=${fast} slow=${slow}`)
  console.log([...dist.entries()].sort((a, b) => Number(a[0]) - Number(b[0])).map(([p, n]) => `${p}:${n}`).join('  '))
  process.exit(0)
}

outer: for (let i = 0; ; i++) {
  if (Date.now() - t0 > TIME_BUDGET_MS) break
  let allFull = true
  for (let p = LO; p <= HI; p++) if (wanted.get(p)!.length < PER_PAR) allFull = false
  if (allFull) break

  const minPlaced = i % 2 === 0 ? 9 : 10
  const rng = mulberry32(SEED_BASE + i * 104_729)
  const vs = randomDense(rng, minPlaced)
  if (!vs) continue
  const key = stateKey(vs)
  if (seen.has(key)) continue
  seen.add(key)

  const par = exactPar(vs)
  if (par === null || par < LO || par > HI) continue
  scanned++

  const arr = wanted.get(par)!
  if (arr.length >= PER_PAR) continue
  // avoid near-duplicate boards (share >70% positions)
  const sigOf = (list: Vehicle[]) => list.map((v) => `${v.x},${v.y},${v.len},${v.dir}`).sort().join('|')
  const a = new Set(sigOf(vs).split('|'))
  let dup = false
  for (const p of arr) {
    const b = new Set(sigOf(p).split('|'))
    let shared = 0
    for (const s of a) if (b.has(s)) shared++
    if (shared > Math.floor(0.7 * a.size)) dup = true
  }
  if (!dup) {
    arr.push(vs)
    console.error(`[seed ${SEED_BASE}] par ${par} #${arr.length} (i=${i}, ${((Date.now() - t0) / 1000).toFixed(0)}s)`)
    if (arr.length >= PER_PAR) continue outer
  }
}

const lines: string[] = []
for (let p = LO; p <= HI; p++) {
  for (const vs of wanted.get(p) ?? []) {
    const emit = vs
      .map((v) => `v('${v.id}',${v.x},${v.y},${v.len},'${v.dir === 'h' ? 'h' : 'v'}')`)
      .join(', ')
    lines.push(`  { par: ${p}, vehicles: [${emit}] },`)
  }
}
console.log(lines.join('\n'))
console.error(`done: scanned=${scanned} boards, ${((Date.now() - t0) / 1000).toFixed(0)}s`)
