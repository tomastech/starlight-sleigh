import { snowLine } from '@sleigh/util'

export function flightJournal(host) {
  const treasures = new Set(host.treasures)
  let attempts = host.attempts
  let run
  let lowSteps = 0

  function start() {
    lowSteps = 0
    run = {
      close: 0,
      streak: 0,
      skims: 0,
      dodges: 0,
      surges: 0,
      items: new Set(),
      stops: new Set(),
      finds: [],
    }
    host.begin(treasures)
  }

  return {
    start,
    treasures,
    get unlocked() {
      return attempts >= 10
    },
    collect(index) {
      if (!run || attempts < 10 || treasures.has(index)) return
      treasures.add(index)
      run.finds.push(index)
    },
    visit(index) {
      run?.stops.add(index)
    },
    step(flight) {
      if (!run || flight.crashed) return
      if (flight.y < snowLine + 0.8) lowSteps++
      else if (lowSteps) {
        if (lowSteps >= 10 && flight.vy > 0) run.skims++
        lowSteps = 0
      }
      const toss = flight.toss
      if (toss?.kind === 'coal' && toss.x < -2.1 && toss.index !== run.lastDodge) {
        run.lastDodge = toss.index
        run.dodges++
      }
    },
    event(action, gate, flight) {
      if (!run) return
      if (action === 'pass' && gate.near) run.close++
      if (action === 'surge') run.surges++
      if (action === 'candy') run.items.add('candy')
      if (action === 'collect') {
        run.streak = Math.max(run.streak, flight.streak)
        run.items.add(gate.pickup)
      }
    },
    finish(flight) {
      if (!run) return
      const { items, stops, finds, close, streak, skims, dodges, surges } = run
      run = null
      if (!flight.impact && !flight.score && !finds.length) return
      attempts++
      host.finish({
        score: flight.score,
        gates: flight.passed,
        close,
        streak,
        skims,
        dodges,
        surges,
        items: [...items],
        stops: [...stops],
        finds,
      })
    },
  }
}
