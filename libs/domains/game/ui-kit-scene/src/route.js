import { smooth } from '@sleigh/util-math'

export const leg = 60

export const route = [
  {
    name: 'Zermatt',
    flag: 'ch',
    house: 'chalet',
    rail: 'stone',
    sky: 0x266e78,
    glow: 0x135c40,
    sunset: 0xffb771,
    relief: 1,
  },
  {
    name: 'Marrakech',
    landmark: 'palms',
    house: 'terrace',
    rail: 'trestle',
    sky: 0xa05166,
    glow: 0x782c32,
    sunset: 0xffaf50,
    relief: 0.62,
  },
  {
    name: 'Nairobi',
    landmark: 'city',
    house: 'veranda',
    rail: 'girder',
    sky: 0x514b86,
    glow: 0x913453,
    sunset: 0xff8962,
    relief: 0.37,
  },
  {
    name: 'Jaipur',
    house: 'pavilion',
    rail: 'stone',
    sky: 0x803e79,
    glow: 0x8c4754,
    sunset: 0xffc96a,
    relief: 0.55,
  },
  {
    name: 'Kyoto',
    flag: 'jp',
    landmark: 'pagoda',
    house: 'tiled',
    rail: 'truss',
    sky: 0x414993,
    glow: 0x613885,
    sunset: 0xff8e9b,
    relief: 0.89,
  },
  {
    name: 'Wellington',
    landmark: 'lighthouse',
    house: 'veranda',
    rail: 'girder',
    sky: 0x216d91,
    glow: 0x176f83,
    sunset: 0xffb78f,
    relief: 0.52,
  },
  {
    name: 'McMurdo',
    house: 'station',
    rail: 'trestle',
    sky: 0x224e84,
    glow: 0x23a17f,
    sunset: 0x8bd8ef,
    relief: 1.14,
  },
  {
    name: 'Valparaíso',
    landmark: 'palms',
    house: 'veranda',
    rail: 'truss',
    sky: 0x485c96,
    glow: 0x973b6e,
    sunset: 0xff9461,
    relief: 0.68,
  },
  {
    name: 'Cusco',
    flag: 'pe',
    house: 'adobe',
    rail: 'stone',
    sky: 0x315579,
    glow: 0x386694,
    sunset: 0xffcf88,
    relief: 1.24,
  },
  {
    name: 'Oaxaca',
    house: 'adobe',
    rail: 'trestle',
    sky: 0x8c446e,
    glow: 0x812d6b,
    sunset: 0xff9365,
    relief: 0.74,
  },
  {
    name: 'Québec',
    house: 'chalet',
    rail: 'truss',
    sky: 0x424a88,
    glow: 0x3943a1,
    sunset: 0xe9a1af,
    relief: 0.67,
  },
  {
    name: 'Bergen',
    landmark: 'lighthouse',
    house: 'veranda',
    rail: 'girder',
    sky: 0x226286,
    glow: 0x197e78,
    sunset: 0xffbb95,
    relief: 1.07,
  },
]

export function crossing(distance) {
  const progress = (distance / leg) % route.length
  const i = Math.floor(progress)
  return {
    progress,
    from: route[i],
    to: route[(i + 1) % route.length],
    blend: smooth((progress - i - 0.12) / 0.76),
  }
}

export function wrappedX(x, width) {
  return x - width * Math.floor(x / width + 0.5)
}
