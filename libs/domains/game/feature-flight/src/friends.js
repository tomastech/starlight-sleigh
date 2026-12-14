import qrcode from 'qrcode-generator'
import { createFriends, friendsAPI, inviteRoom } from '@sleigh/data-access'

const errors = new Set(['taken', 'invalid', 'full', 'expired', 'missing', 'busy', 'changed'])

function drawQR(canvas, url) {
  const code = qrcode(0, 'M')
  code.addData(url)
  code.make()
  const size = code.getModuleCount()
  canvas.width = canvas.height = (size + 8) * 6
  const context = canvas.getContext('2d')
  context.fillStyle = 'white'
  context.fillRect(0, 0, canvas.width, canvas.height)
  context.fillStyle = '#08112d'
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++)
      if (code.isDark(y, x)) context.fillRect((x + 4) * 6, (y + 4) * 6, 6, 6)
}

export function renderRows(element, rows, t, local = false) {
  element.replaceChildren(
    ...rows.map(({ me, rank, name, score }) => {
      const row = document.createElement('div')
      row.className = 'row' + (me ? ' me' : '')
      const player = me && local && name === 'You' ? t('you') : me ? name + ' ' + t('me') : name
      for (const value of [rank, player, score]) {
        const cell = document.createElement('span')
        cell.textContent = value
        row.appendChild(cell)
      }
      return row
    }),
  )
}

export function friendsPanel({ $, show, label, on, store, notify, language }) {
  const { t } = language
  const key = document.querySelector('meta[name="sleigh-friends"]')?.content
  const rpc = friendsAPI(key, location.href)
  if (!rpc) return null
  const launchPath = location.pathname.replace(/\/index\.html$/, '/')
  let storageKey = 'sleigh.friends.' + launchPath
  if (launchPath !== location.pathname) {
    const legacy = 'sleigh.friends.' + location.pathname
    try {
      if (store.getItem(legacy)) storageKey = legacy
    } catch {}
  }
  let friends = createFriends(store, rpc, storageKey)
  let invitation = null
  let busy = false
  let selected = false
  show('boardTabs', true)
  show('boardLabel', false)

  function status(message) {
    label('friendStatus', message || (friends.saved ? '' : t('boardSession')))
  }
  function invite(visible) {
    show('invitePanel', visible)
    $('invite').setAttribute('aria-expanded', String(visible))
    if (visible) {
      const link = location.origin + launchPath + '#friends=' + friends.room
      $('inviteLink').value = link
      try {
        drawQR($('friendQR'), link)
        show('friendQR', true)
      } catch {
        show('friendQR', false)
      }
      $('invitePanel').scrollIntoView({ block: 'nearest' })
    } else {
      $('inviteLink').value = ''
      $('friendQR').width = 0
    }
  }
  function confirmLeave(visible) {
    show('leavePrompt', visible)
    show('leaveBoard', !visible)
    if (visible) {
      invite(false)
      $('keepBoard').focus()
    }
  }
  function render() {
    show('friendForm', !friends.room)
    show('joinedBoard', !!friends.room)
    if (!friends.room) {
      renderRows($('friendRows'), [], t)
      label('boardExpiry', '')
      invite(false)
      label('friendsHeading', invitation ? t('invited') : t('race'))
      label('friendsIntro', invitation ? t('joinIntro') : t('createIntro'))
      label('enterBoard', invitation ? t('join') : t('create'))
    } else if (friends.board) {
      const { me, rows, expires } = friends.board
      renderRows(
        $('friendRows'),
        rows.map(([name, score], i) => ({ rank: i + 1, name, score, me: name === me })),
        t,
      )
      label(
        'boardExpiry',
        t('expiry', {
          date: new Date(expires * 1000).toLocaleDateString(language.code, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          }),
        }),
      )
    }
  }
  function clearInvitation() {
    invitation = null
    if (location.hash.startsWith('#friends='))
      history.replaceState(null, '', location.pathname + location.search)
  }
  async function update(action) {
    if (busy) return
    busy = true
    const current = friends
    for (const id of ['enterBoard', 'refreshBoard', 'confirmLeave']) $(id).disabled = true
    status(t('connecting'))
    try {
      await action()
      if (friends !== current) return
      if (friends.room === invitation) clearInvitation()
      $('friendName').value = ''
      status(friends.room && invitation ? t('otherBoard') : '')
    } catch (error) {
      if (friends !== current) return
      if (error.message === 'expired' && !friends.room && invitation && !$('friendForm').hidden)
        clearInvitation()
      status(
        errors.has(error.message) ? t(error.message) : friends.pending ? t('retry') : t('unavailable'),
      )
    } finally {
      busy = false
      for (const id of ['enterBoard', 'refreshBoard', 'confirmLeave']) $(id).disabled = false
      confirmLeave(false)
      render()
    }
  }
  function select(active) {
    selected = active
    show('localBoard', !selected)
    show('friendsBoard', selected)
    $('localTab').setAttribute('aria-pressed', String(!selected))
    $('friendsTab').setAttribute('aria-pressed', String(selected))
    invite(false)
    confirmLeave(false)
    $('modal').scrollTop = 0
    if (!selected) return
    render()
    if (friends.room) update(() => friends.refresh())
    else status('')
  }
  on('localTab', () => select(false))
  on('friendsTab', () => select(true))
  $('friendForm').addEventListener('submit', (event) => {
    event.preventDefault()
    update(() => friends.enter($('friendName').value, invitation || undefined))
  })
  on('refreshBoard', () => update(() => friends.refresh()))
  on('invite', () => invite($('invitePanel').hidden))
  on('copyInvite', async () => {
    try {
      await navigator.clipboard.writeText($('inviteLink').value)
      status(t('linkCopied'))
    } catch {
      $('inviteLink').select()
      status(t('copyHint'))
    }
  })
  on('leaveBoard', () => confirmLeave(true))
  on('keepBoard', () => confirmLeave(false))
  on('confirmLeave', () => update(() => friends.leave()))
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return
    friends = createFriends(store, rpc, storageKey)
    renderRows($('friendRows'), [], t)
    label('boardExpiry', '')
    invite(false)
    if ($('modal').open && !$('board').hidden && selected) select(true)
  })
  return {
    acceptLink() {
      invitation = inviteRoom(location.hash)
      if (!invitation && selected && !friends.room) render()
      return !!invitation
    },
    open: (local) => select(!local && (!!friends.room || !!invitation)),
    async submit(score) {
      if (!friends.room) return
      try {
        await friends.submit(score)
      } catch (error) {
        notify(errors.has(error.message) ? t(error.message) : t('retryFriends'))
      }
      render()
    },
  }
}
