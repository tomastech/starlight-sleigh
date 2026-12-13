import qrcode from 'qrcode-generator'
import { createFriends, friendsAPI, inviteRoom } from '@sleigh/data-access'

const errors = {
  taken: 'That nickname is taken. Try another.',
  invalid: 'Check the invite and use only letters A–Z and digits.',
  full: 'This board already has 16 players.',
  expired: 'That board expired or no longer exists.',
  missing: 'Your entry is no longer on this board.',
  busy: 'No room for a new board right now. Try again later.',
  changed: 'Your board changed in another tab. Reopen Friends.',
}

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

export function renderRows(element, rows) {
  element.replaceChildren(
    ...rows.map(({ me, rank, name, score }) => {
      const row = document.createElement('div')
      row.className = 'row' + (me ? ' me' : '')
      for (const value of [rank, name + (me && name !== 'You' ? ' (you)' : ''), score]) {
        const cell = document.createElement('span')
        cell.textContent = value
        row.appendChild(cell)
      }
      return row
    }),
  )
}

export function friendsPanel({ $, show, label, on, store, notify }) {
  const key = document.querySelector('meta[name="sleigh-friends"]')?.content
  const rpc = friendsAPI(key, location.href)
  if (!rpc) return null
  const storageKey = 'sleigh.friends.' + location.pathname
  let friends = createFriends(store, rpc, storageKey)
  let invitation = null
  let busy = false
  let selected = false
  show('boardTabs', true)
  show('boardLabel', false)

  function status(message) {
    label(
      'friendStatus',
      message || (friends.saved ? '' : 'Storage unavailable. This board is open for this tab only.'),
    )
  }
  function invite(visible) {
    show('invitePanel', visible)
    $('invite').setAttribute('aria-expanded', String(visible))
    if (visible) {
      const link = location.origin + location.pathname + '#friends=' + friends.room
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
      renderRows($('friendRows'), [])
      label('boardExpiry', '')
      invite(false)
      label('friendsHeading', invitation ? 'You’re invited!' : 'Race your friends')
      label(
        'friendsIntro',
        invitation
          ? 'Join this board and see who can fly the farthest.'
          : 'Invite up to 15 friends with a QR code or link.',
      )
      label('enterBoard', invitation ? 'Join board' : 'Create board')
    } else if (friends.board) {
      const { me, rows, expires } = friends.board
      renderRows(
        $('friendRows'),
        rows.map(([name, score], i) => ({ rank: i + 1, name, score, me: name === me })),
      )
      label(
        'boardExpiry',
        'Current expiry · ' +
          new Date(expires * 1000).toLocaleDateString(undefined, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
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
    status('Connecting…')
    try {
      await action()
      if (friends !== current) return
      if (friends.room === invitation) clearInvitation()
      $('friendName').value = ''
      status(
        friends.room && invitation ? 'You’re on another board. Leave it first to use your invite.' : '',
      )
    } catch (error) {
      if (friends !== current) return
      if (error.message === 'expired' && !friends.room && invitation && !$('friendForm').hidden)
        clearInvitation()
      status(
        errors[error.message] ||
          (friends.pending
            ? 'Score not sent. Refresh to retry.'
            : 'Could not reach the board. Try again.'),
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
      status('Invite link copied.')
    } catch {
      $('inviteLink').select()
      status('Copy the selected link to share it.')
    }
  })
  on('leaveBoard', () => confirmLeave(true))
  on('keepBoard', () => confirmLeave(false))
  on('confirmLeave', () => update(() => friends.leave()))
  window.addEventListener('storage', (event) => {
    if (event.key !== storageKey && event.key !== null) return
    friends = createFriends(store, rpc, storageKey)
    renderRows($('friendRows'), [])
    label('boardExpiry', '')
    invite(false)
    if ($('modal').open && selected) select(true)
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
        notify(errors[error.message] || 'Score not sent. Open Friends to retry.')
      }
      render()
    },
  }
}
