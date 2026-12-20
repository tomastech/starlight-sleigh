import assert from 'node:assert/strict'
import { copyFileSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

export const frames = ['title', 'flight', 'map', 'impact', 'podium', 'gift']

export async function compareFrames(browser, source, dir, viewport) {
  const portrait = viewport[0] < viewport[1]
  const page = await browser.newPage({
    offline: true,
    viewport: { width: portrait ? 1240 : 1092, height: 500 },
  })
  await page.setContent(
    `<style>body{display:grid;grid-template-columns:repeat(${portrait ? 6 : 2},1fr);gap:10px;background:#0a0f29;color:#fdebbe;font:600 16px system-ui} img{width:100%;display:block;margin-top:6px}</style>`,
  )
  const differences = {}
  for (const name of frames) {
    const file = 'ios-' + name + '.png'
    copyFileSync(join(source, file), join(dir, file))
    const url = (platform) =>
      'data:image/png;base64,' + readFileSync(join(dir, platform + '-' + name + '.png'), 'base64')
    const { size, delta } = await page.evaluate(
      async ({ scene, urls }) => {
        async function sample(platform) {
          const image = new Image()
          image.src = urls[platform]
          await image.decode()
          const canvas = document.createElement('canvas')
          const w = (canvas.width = Math.round(image.width / 24))
          const h = (canvas.height = Math.round(image.height / 24))
          const ctx = canvas.getContext('2d')
          ctx.imageSmoothingQuality = 'high'
          ctx.drawImage(image, 0, 0, w, h)
          const size = [image.width, image.height]
          const pair = document.createElement('div')
          pair.append((platform === 'web' ? 'Web' : 'iOS') + ' · ' + scene, image)
          document.body.append(pair)
          return { size, rgb: ctx.getImageData(0, 0, w, h).data.filter((_, i) => i % 4 !== 3) }
        }
        const web = await sample('web')
        const ios = await sample('ios')
        const sum = web.rgb.reduce((total, x, i) => total + Math.abs(x - ios.rgb[i]), 0)
        return { size: [web.size, ios.size], delta: sum / web.rgb.length / 255 }
      },
      { scene: name, urls: { web: url('web'), ios: url('ios') } },
    )
    assert.deepEqual(size, [viewport, viewport])
    differences[name] = Number(delta.toFixed(4))
  }
  await page.screenshot({ path: join(dir, 'comparison.png'), fullPage: true })
  await page.close()
  return differences
}
