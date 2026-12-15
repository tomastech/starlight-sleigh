export function createPassport(store, route, host = null) {
  const keys = route.map(({ name }) => 'sleigh.passport.v1.' + name)
  const stamps = new Set()
  const session = new Set()
  let saved = !!(store || host)

  function refresh() {
    if (host) {
      for (const index of host.stamps) {
        if (Number.isInteger(index) && keys[index]) stamps.add(index)
      }
    } else {
      try {
        const values = keys.map((key) => store?.getItem(key))
        stamps.clear()
        values.forEach((value, index) => {
          if (value === '1') session.delete(index)
          if (value === '1' || session.has(index)) stamps.add(index)
        })
        saved = !!store && session.size === 0
      } catch {
        saved = false
      }
    }
  }
  refresh()

  return {
    get saved() {
      return saved
    },
    get count() {
      return stamps.size
    },
    has: (index) => stamps.has(index),
    refresh,
    async visit(place) {
      const index = route.indexOf(place)
      if (index < 0 || stamps.has(index)) return false
      stamps.add(index)
      try {
        if (host) {
          if (!(await host.visit(index))) throw Error()
        } else store.setItem(keys[index], '1')
      } catch {
        if (host) stamps.delete(index)
        else session.add(index)
        saved = false
      }
      return stamps.has(index)
    },
  }
}
