export const points = { bell: 3, ornament: 5, snowflake: 7, gingerbread: 10, star: 15 }

export function drawPickup(index, bag, random) {
  if (index < 3) return index === 2 ? 'ornament' : 'bell'
  if (!bag.length) {
    bag.push(
      'bell',
      index >= 23 ? 'snowflake' : 'bell',
      'ornament',
      index >= 43 ? 'gingerbread' : 'bell',
      'gingerbread',
      'snowflake',
      'ornament',
      'snowflake',
      'star',
      index >= 73 ? 'star' : 'bell',
    )
  }
  const position = Math.floor(random() * bag.length)
  return bag.splice(position, 1)[0]
}
