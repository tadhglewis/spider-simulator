// The two ways to play, in the menu: in the open kitchen with everybody who is there, or a hunt alone against the clock.
import {$, flow, show, swap} from './hud.js'

export const STORY = 'One kitchen, open to everybody.\nHunt flies. Mind the swatter.'
const OVER = {full: 'It is full right now', elsewhere: 'Open in another tab', refused: 'It could not be reached'}
// Who is there, in a few words. `net` is null for who hunts alone.
export function company(net) {
  if (!net) return ''
  if (net.status === 'connecting') return 'Opening the kitchen'
  if (net.status === 'offline') return 'Trying to reconnect'
  if (OVER[net.status]) return OVER[net.status]
  const n = net.here, bots = net.bots || 0, k = net.recorded - bots, some = (n, what) => `${n} ${what}${n === 1 ? '' : 's'}`
  if (!n && bots) return k > 0 ? `${k} recorded, ${some(bots, 'bot')}` : `You and ${some(bots, 'bot')}`
  if (!n && k) return some(k, 'recorded rival')
  return n === 0 ? 'Just you so far' : n === 1 ? '1 other here now' : `${n} others here now`
}
export const ended = net => !!OVER[net?.status]

// The game may sit in a frame that has no right to the clipboard, and there only this old way works.
async function copy(text) {
  const t = document.createElement('textarea'), from = document.activeElement; t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;left:0;top:0;opacity:0;font-size:16px'; document.body.append(t); t.select(); t.setSelectionRange(0, text.length)
  let done = false; try { done = document.execCommand('copy') } catch {} t.remove(); from?.focus?.({preventScroll: true})
  return done || !!await navigator.clipboard?.writeText(text).then(() => true, () => false)
}

// screen() names the one that is open, net() is the kitchen, change(true) goes there, change(false) leaves it. start() begins, and halt()
// ends what is being played, back at the menu. `door` is the way in, see net/wire.js, and without it there is only the timed hunt.
export function createTogether({door, able, screen, net, change, start, halt}) {
  const alone = $('#story').textContent, hunt = $('#label').textContent; let busy = false, last = 0, why = '', copied = 0
  $('#table').hidden = !able; if (able) { $('#story').textContent = STORY; $('#label').textContent = 'Play'; $('#togetherLabel').textContent = 'Timed hunt'; show($('#invite'), true) } // while it loads nobody sees them change
  function draw() {
    if (!able) return
    const at = net() || busy && {status: 'connecting'}; swap($('#company'), at ? company(at) : why); swap($('#togetherLabel'), at ? 'Timed hunt' : 'Open kitchen'); show($('#invite'), !!at)
    if (screen() !== 'menu') return
    const text = at ? STORY : alone; if ($('#story').textContent !== text) flow($('#menu'), () => { swap($('#story'), text); swap($('#label'), at ? 'Play' : hunt) })
  }
  async function go(there) {
    why = ''; busy = there; draw()
    try { await change(there) } catch (e) { console.error(e); why = OVER.refused } finally { busy = false }
    draw(); return !why
  }
  async function invite() {
    if (door.sdk.invite()) return // the site has a sheet with the link, a code and a QR code
    const link = door.sdk.room?.link; if (!link) return
    clearTimeout(copied); const done = await copy(link)
    if (done) { swap($('#inviteLabel'), 'Link copied'); copied = setTimeout(() => swap($('#inviteLabel'), 'Invite a friend'), 2200) } else if (screen() === 'menu') flow($('#menu'), () => swap($('#story'), link)) // to copy by hand
  }
  // The other way to play, at once.
  $('#together').onclick = async () => { if (!busy && await go(!net())) start() }; $('#invite').onclick = invite
  // Play with friends, in the menu around the game. While it loads, open() goes there by itself.
  if (able) door.arrived = async room => {
    if (screen() === 'loading') return
    if (net()) { net().wire.move(room); return }
    if (busy) return
    if (await go(true) && screen() !== 'menu') halt()
  }
  return {
    draw,
    open: async () => { if (able) await go(true) },
    // Looks now and then. A kitchen that is gone for good is left when nobody is hunting in it, and Play is the timed hunt again.
    step(real) {
      if (!able || (last += real) < .4 || busy || screen() === 'play' || screen() === 'pause' || screen() === 'loading') return; last = 0
      if (ended(net())) { why = company(net()); change(false); draw() }
      if (net()) swap($('#company'), company(net()))
    }
  }
}
