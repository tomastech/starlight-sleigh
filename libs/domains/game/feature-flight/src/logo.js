export function drawLogo(canvas) {
  canvas.width = 2350
  const bleed = 100
  canvas.height = 500 + 2 * bleed
  const p = canvas.getContext('2d')
  p.translate(0, bleed)
  const s = 'Starlight Sleigh'
  p.font = '400 300px "Berkshire Swash"'
  p.textBaseline = 'alphabetic'
  p.lineJoin = 'round'
  const m = p.measureText(s)
  const scale = 2060 / m.width
  const letters = []
  let x = 0
  for (const c of s) {
    const q = p.measureText(c).width
    const u = (x + q / 2) / m.width - 0.5
    letters.push([
      c,
      145 + (x + q / 2) * scale,
      324 + 170 * u * u - 47 * u,
      Math.atan((340 * u - 47) / 2060),
    ])
    x += q
  }
  function draw(fill, stroke, width, dy) {
    p.fillStyle = fill
    p.strokeStyle = stroke
    p.lineWidth = width
    p.textAlign = 'center'
    for (const [ch, cx, cy, r] of letters) {
      p.save()
      p.translate(cx, cy + dy)
      p.rotate(r)
      p.transform(scale, 0, -0.116, 1, 0, 0)
      if (width) p.strokeText(ch, 0, 0)
      p.fillText(ch, 0, 0)
      p.restore()
    }
  }
  p.shadowColor = '#080a2f'
  p.shadowBlur = 40
  p.shadowOffsetY = 16
  draw('#071431', '#081535', 36, 20)
  p.shadowBlur = 0
  p.shadowOffsetY = 0
  draw('#452047', '#47203a', 30, 19)
  draw('#6f2d13', '#994617', 21, 15)
  draw('#d17924', '#d67924', 17, 12)
  draw('#ad601b', '#ffde76', 15, 6)
  draw('#ffe9a8', '#8c470f', 12, 3)
  draw('#fff', '#ffe997', 9, 0)
  const g = p.createLinearGradient(0, -201, 0, 44)
  for (const [pos, c] of [
    [0, '#fffefa'],
    [0.26, '#fffbd9'],
    [0.52, '#ffe792'],
    [0.64, '#ffd567'],
    [0.68, '#ffc251'],
    [0.9, '#ffec9e'],
    [1, '#ffcf60'],
  ])
    g.addColorStop(pos, c)
  draw(g, '#fffcd6', 3, 0)
  const star = (x, y, r) => {
    p.save()
    p.translate(x, y)
    p.shadowColor = '#ffd473'
    p.shadowBlur = 17
    p.fillStyle = '#ffde71'
    p.beginPath()
    for (let i = 0; i < 4; i++) {
      p.moveTo(0, -r * 1.35)
      p.quadraticCurveTo(r * 0.1, -r * 0.12, r, 0)
      p.quadraticCurveTo(r * 0.1, r * 0.14, 0, r * 1.35)
      p.rotate(Math.PI / 2)
    }
    p.fill()
    p.fillStyle = '#fffef0'
    p.scale(0.67, 0.94)
    p.beginPath()
    p.moveTo(-r, 0)
    p.quadraticCurveTo(0, 0, 0, -r)
    p.quadraticCurveTo(0, 0, r, 0)
    p.quadraticCurveTo(0, 0, 0, r)
    p.quadraticCurveTo(0, 0, -r, 0)
    p.fill()
    p.restore()
  }
  for (const [x, y, r] of [
    [97, 246, 39],
    [167, 131, 18],
    [318, 130, 34],
    [729, 221, 17],
    [1182, 107, 30],
    [1895, 66, 21],
    [2208, 114, 50],
    [2281, 207, 18],
    [2231, 333, 22],
    [923, 340, 20],
  ])
    star(x, y, r)
}
