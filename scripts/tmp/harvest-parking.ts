/**
 * Phase 7 harvester — fills the last gaps (pars 26-30) using two tricks:
 *
 * 1. PATH HARVEST: every position along an OPTIMAL solution path of a
 *    par-31 board has EXACT par = its depth (a shorter solution there
 *    would shorten the original board's solution — contradiction).
 * 2. LOCAL SEARCH: perturb harvested positions with random legal slides
 *    and A*-verify; pars shift by ±1-3, ideal for topping up a par.
 *
 * Emits the 20 final LEVEL_DATA lines (22..31, 2 each).
 */

interface Vehicle {
  id: string
  x: number
  y: number
  len: number
  dir: 'h' | 'v'
}

type Dir = 'h' | 'v'

/* ------------------------------ core (same rules as levels.ts) ------------------------------ */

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

function stateKey(vs: Vehicle[]): string {
  let k = ''
  for (let i = 0; i < vs.length; i++) k += String.fromCharCode(65 + vs[i].y * 6 + vs[i].x)
  return k
}

function boardSig(vs: Vehicle[]): string {
  return vs
    .map((v) => `${v.id}${v.x},${v.y},${v.len},${v.dir}`)
    .sort()
    .join('|')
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

/* ------------------------------ A* with path reconstruction ------------------------------ */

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

function heuristic(vs: Vehicle[]): number {
  const x = vs.find((v) => v.id === 'X')!
  const need = x.x + x.len >= 6 ? 0 : 1
  const blockers = new Set<string>()
  for (const v of vs) {
    if (v.id === 'X') continue
    if (v.y <= 2 && v.y + v.len - 1 >= 2) {
      for (let cx = x.x + 2; cx < 6; cx++) {
        if (v.dir === 'h' && v.y === 2 && cx >= v.x && cx < v.x + v.len) blockers.add(v.id)
        if (v.dir === 'v' && v.x === cx && 2 >= v.y && 2 < v.y + v.len) blockers.add(v.id)
      }
    }
  }
  return need + blockers.size
}

interface SolveResult {
  par: number
  path: Vehicle[][] | null // optimal path: path[i] has exact par i
}

function solve(start: Vehicle[], cap = 40, budget = 400_000): SolveResult {
  if (isWin(start)) return { par: 0, path: [start.map((v) => ({ ...v }))] }
  const open = new Heap()
  const startKey = stateKey(start)
  open.push({ k: startKey, vs: start.map((v) => ({ ...v })), g: 0, f: heuristic(start) })
  const bestG = new Map<string, number>([[startKey, 0]])
  const prev = new Map<string, { key: string; vs: Vehicle[] }>()
  let pops = 0
  while (open.size > 0 && pops < budget) {
    const top = open.peek()!
    if (top.f > cap) return { par: -1, path: null }
    const cur = open.pop()!
    pops++
    if (isWin(cur.vs)) {
      // reconstruct
      const path: Vehicle[][] = []
      let k: string | undefined = cur.k
      let vs: Vehicle[] | undefined = cur.vs
      while (k && vs) {
        path.push(vs)
        const p = prev.get(k)
        k = p?.key
        vs = p?.vs
      }
      path.reverse()
      return { par: cur.g, path }
    }
    const g = bestG.get(cur.k)
    if (g === undefined || cur.g > g) continue
    for (const m of legalSlideMoves(cur.vs)) {
      const moved = cur.vs.map((v, i) => (i === m.vi ? { ...v, x: m.x, y: m.y } : v))
      const k = stateKey(moved)
      const ng = cur.g + 1
      if ((bestG.get(k) ?? Infinity) <= ng) continue
      bestG.set(k, ng)
      prev.set(k, { key: cur.k, vs: cur.vs })
      const h = heuristic(moved)
      if (ng + h > cap) continue
      open.push({ k, vs: moved, g: ng, f: ng + h })
    }
  }
  return { par: -1, path: null }
}

/* ------------------------------ inventory (hunt results) ------------------------------ */

const FOUND: Record<number, Vehicle[][]> = {}

function add(par: number, vs: Vehicle[], seen: Set<string>): void {
  const sig = boardSig(vs)
  if (seen.has(sig)) return
  seen.add(sig)
  ;(FOUND[par] ??= []).push(vs)
}

function parseLine(line: string): { par: number; vs: Vehicle[] } | null {
  const m = line.match(/par: (\d+), vehicles: \[(.+)\]/)
  if (!m) return null
  const par = Number(m[1])
  const vs: Vehicle[] = []
  const re = /v\('([^']+)',(\d+),(\d+),(\d+),'([hv])'\)/g
  let mm: RegExpExecArray | null
  while ((mm = re.exec(m[2]))) {
    vs.push({ id: mm[1], x: Number(mm[2]), y: Number(mm[3]), len: Number(mm[4]), dir: mm[5] as Dir })
  }
  return { par, vs }
}

const seen = new Set<string>()
import { readdirSync, readFileSync } from 'node:fs'
for (const f of readdirSync('scripts/tmp')) {
  if (!f.startsWith('out-') || !f.endsWith('.txt')) continue
  for (const line of readFileSync(`scripts/tmp/${f}`, 'utf8').split('\n')) {
    const parsed = parseLine(line)
    if (parsed) add(parsed.par, parsed.vs, seen)
  }
}

console.log(
  'inventory:',
  Object.keys(FOUND)
    .map(Number)
    .sort((a, b) => a - b)
    .map((p) => `${p}:${FOUND[p].length}`)
    .join('  ')
)

/* ------------------------------ harvest ------------------------------ */

const NEED: Record<number, number> = { 22: 2, 23: 2, 24: 2, 25: 2, 26: 2, 27: 2, 28: 2, 29: 2, 30: 2, 31: 2 }
const MISSING = Object.keys(NEED)
  .map(Number)
  .filter((p) => (FOUND[p]?.length ?? 0) < NEED[p])
console.log('missing pars:', MISSING.join(', '))

// 1) PATH HARVEST from the deepest board's optimal solution
const deepest = Math.max(...Object.keys(FOUND).map(Number))
const deepBoard = FOUND[deepest][0]
const sol = solve(deepBoard)
console.log(`deepest board par=${deepest} → solved ${sol.par}, path length ${sol.path?.length}`)
if (sol.path) {
  sol.path.forEach((pos, i) => {
    // path[i] is reached after i optimal moves from START — the moves still
    // NEEDED to win from there define its puzzle par: sol.par - i.
    const par = sol.par - i
    if (par > 0 && NEED[par] && (FOUND[par]?.length ?? 0) < NEED[par]) add(par, pos, seen)
  })
}
console.log(
  'after path harvest:',
  Object.keys(FOUND)
    .map(Number)
    .sort((a, b) => a - b)
    .map((p) => `${p}:${FOUND[p].length}`)
    .join('  ')
)

// 2) LOCAL SEARCH — perturb harvested/known positions to top up remaining gaps
const rng = mulberry32(777_777)
const pool: Vehicle[][] = Object.values(FOUND).flat()
const t0 = Date.now()
for (let iter = 0; Date.now() - t0 < 300_000; iter++) {
  const stillMissing = Object.keys(NEED)
    .map(Number)
    .filter((p) => (FOUND[p]?.length ?? 0) < NEED[p])
  if (stillMissing.length === 0) break

  const base = pool[Math.floor(rng() * pool.length)].map((v) => ({ ...v }))
  // apply 1-3 random legal slides
  const nSlides = 1 + Math.floor(rng() * 3)
  for (let s = 0; s < nSlides; s++) {
    const moves = legalSlideMoves(base)
    if (moves.length === 0) break
    const m = moves[Math.floor(rng() * moves.length)]
    const vi = base.findIndex((v) => v.id === undefined ? false : true) // placeholder
    void vi
    const target = m.vi
    base[target] = { ...base[target], x: m.x, y: m.y }
  }
  if (isWin(base)) continue
  const { par } = solve(base)
  if (par > 0 && NEED[par] && (FOUND[par]?.length ?? 0) < NEED[par]) {
    add(par, base, seen)
    pool.push(base)
    console.log(`[iter ${iter}] harvested par ${par} (${FOUND[par].length}/${NEED[par]})`)
  }
}

console.log(
  'FINAL:',
  Object.keys(FOUND)
    .map(Number)
    .sort((a, b) => a - b)
    .map((p) => `${p}:${FOUND[p].length}`)
    .join('  ')
)

// 3) emit — 2 per par, ascending
const lines: string[] = []
for (const par of Object.keys(NEED).map(Number).sort((a, b) => a - b)) {
  for (const vs of (FOUND[par] ?? []).slice(0, NEED[par])) {
    const emit = vs
      .map((v) => `v('${v.id}',${v.x},${v.y},${v.len},'${v.dir === 'h' ? 'h' : 'v'}')`)
      .join(', ')
    lines.push(`  { par: ${par}, vehicles: [${emit}] },`)
  }
}
console.log('--- paste below ---')
console.log(lines.join('\n'))
console.log(`total boards: ${lines.length}`)
