import { readFileSync } from 'node:fs'

function percentiles(sample) {
  sample.sort((a, b) => a - b)
  const at = (q) => sample[Math.ceil(sample.length * q) - 1]
  return { p95Ms: at(0.95), p99Ms: at(0.99) }
}

export function pacing(text, refreshHz = 60) {
  if (![60, 120].includes(refreshHz)) throw Error('Specify a 60 or 120 Hz display')
  const intervals = text
    .trim()
    .split(/\r?\n/)
    .map((line, i) => {
      const ms = Number(line)
      if (!/^\d+(?:\.\d+)?$/.test(line) || !Number.isFinite(ms) || ms <= 0 || ms >= 60000)
        throw Error('Expected a positive frame interval below 60000 ms at line ' + (i + 1))
      return ms
    })

  let duration = 0
  let first = 0
  const minutes = []
  for (const [index, ms] of intervals.entries()) {
    duration += ms
    const boundary = (minutes.length + 1) * 60000
    const time = Math.round(duration * 1000) / 1000
    if (time < boundary) continue
    const end = time === boundary ? index + 1 : index
    const sample = intervals.slice(first, end)
    minutes.push({ fps: sample.length / 60, ...percentiles(sample) })
    first = end
  }

  const overall = percentiles(intervals)
  const averageFps = (intervals.length * 1000) / duration
  const worst = intervals.at(-1)
  const flags = []
  if (minutes.length < 20) flags.push('Collect at least 20 minutes of active flight')
  if (minutes.some(({ fps }) => fps < 59)) flags.push('Full minute below 59 fps')
  const windows = [{ fps: averageFps, ...overall }, ...minutes]
  if (windows.some(({ fps }) => fps > refreshHz * 1.01))
    flags.push('Frame count exceeds the display refresh rate. Check units and duplicate frames')
  if (windows.some(({ p95Ms, p99Ms }) => p95Ms > 18 || p99Ms > 33.4))
    flags.push('Frame time exceeds the proposed percentile budget')
  if (worst >= 100) flags.push('Visible stall of at least 100 ms')
  return {
    frames: intervals.length,
    activeSeconds: duration / 1000,
    refreshHz,
    averageFps,
    minutes,
    ...overall,
    worstMs: worst,
    over110Ms: intervals.filter((ms) => ms > 110).length,
    flags,
  }
}

if (import.meta.main) {
  const report = pacing(readFileSync(0, 'utf8'), Number(process.argv[2] ?? 60))
  console.log(JSON.stringify(report, null, 2))
  if (report.flags.length) process.exitCode = 1
}
