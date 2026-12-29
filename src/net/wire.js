// The connection to the rooms of Devs Listened, over the SDK that index.html loads. Every player sets two values: `n`, the
// number the game knows them by, and `s`, their state of 16 numbers. Small events go to everybody else.
// Our own kitchen needs no host from the SDK: the players settle that among themselves, see table.js.
export const AGAIN = [1000, 2000, 4000, 8000, 15000], EVENTS = 18, SEATS = 16, KITCHENS = 9
// Everybody is in one kitchen, so it has one fixed code and two who come at once can't open one each. When it is full there is
// a next one. Another code keeps pages with another protocol away, and previews of the game out of the real kitchen.
export const kitchen = (n = 1, host = globalThis.location?.hostname ?? '') => (host.split('.')[0].includes('--') ? 'SPIDERT' : 'SPIDER') + (n > 1 ? n : '')
const TOP = 899_999_999 // recorded rivals have the numbers above, see join.js
const KEY = 'spider-kitchen' // the friends' kitchen this tab is in, to find back there after a reload

// The clock on the server. A message can only be late, never early, so the least late of the last few is the one to believe.
// Small corrections are eased in. Returns how far it jumped, if it had to.
export function createClock(start = 0) {
  let offset = start, set = false; const seen = []
  return {get set() { return set }, at: now => now + offset, forget() { seen.length = 0 },
    hear(time, now) {
      seen.push(time - now); if (seen.length > 64) seen.shift()
      const best = Math.max(...seen), off = best - offset; if (!set || Math.abs(off) > 400) { set = true; offset = best; return off }
      offset += Math.max(-2, Math.min(2, off)); return 0
    }}
}

// The way in: to the kitchen of friends if there is one, or else to the open one. There is one door per page, and it adds
// "Play with friends" to the menu around the game. Friends who start that way get a kitchen of their own.
export function createDoor(sdk, {store, host} = {}) {
  if (!sdk) return null
  const options = {maxPlayers: SEATS, get name() { return sdk.name || 'Spider' }}
  try { store ??= sessionStorage } catch {}
  const memory = {get() { try { return store.getItem(KEY) } catch { return null } }, set(code) { try { code ? store.setItem(KEY, code) : store.removeItem(KEY) } catch {} }}
  const number = code => 1 + Array.from({length: KITCHENS}, (_, i) => kitchen(i + 1, host)).indexOf(code) // 0 for one of friends
  const door = {friends: null, arrived: () => {}, sdk, forget() { memory.set(null) }, find}
  let coming = !!sdk.invitedTo, waiting = []
  const settle = () => { coming = false; for (const go of waiting.splice(0)) go() }
  sdk.withFriends(options, room => {
    memory.set(number(room.code) ? null : room.code)
    door.friends = room; room.on('end', () => { if (door.friends === room) door.friends = null }); settle(); door.arrived(room)
  }, settle) // the site says why it didn't work, and then there is still the open kitchen
  // Gives {room, n}, n being the number of the open kitchen or 0 for one of friends. Throws what join() throws.
  async function find() {
    if (coming) await new Promise(go => waiting.push(go))
    const theirs = () => ({room: door.friends, n: number(door.friends.code)})
    if (door.friends) return theirs()
    const code = memory.get(); if (code) try { return {room: await sdk.join({...options, code, create: true}), n: 0} } catch (e) { if (e.reason === 'offline') throw e; memory.set(null) }
    const full = (await sdk.publicRooms()).filter(r => r.players >= r.maxPlayers).map(r => r.code)
    for (let n = 1; n <= KITCHENS; n++) {
      const code = kitchen(n, host); if (full.includes(code)) continue
      if (door.friends) return theirs() // opened while this was looking
      try { return {room: await sdk.join({...options, code, create: true}), n} } catch (e) {
        if (door.friends) return theirs()
        if (e.reason !== 'full') throw e
      }
    }
    throw Object.assign(new Error('Every kitchen is full'), {reason: 'full'})
  }
  return door
}

// on: {status(name, detail), message(m, now)}. Status is connecting, online, offline, or for good: full, elsewhere, refused.
export function createWire({door, on, clock = createClock(), now = () => performance.now()}) {
  let room = null, ready = false, tries = 0, over = false, timer = 0, turn = 0, me = 0, detail = ''; const sent = [], ids = new Map() // ids: the players the game knows, and their numbers
  const say = m => on.message(m, now()), online = () => ready && door.sdk.room === room
  const shown = p => !p.away && Array.isArray(p.s) && Number.isInteger(p.n) && p.n > 0 && p.n <= TOP
  const seen = p => ({id: p.n, name: String(p.name ?? '').slice(0, 24) || 'Spider', state: p.s})
  const finish = status => { over = true; hush(); on.status(status) }
  function hush() { ready = false; ids.clear() }
  function part(p) { const id = ids.get(p.id); if (id && ids.delete(p.id)) say({t: 'leave', id}) }
  // Somebody did something, or is new to the game. A page that was loaded again comes back with another number.
  function hear(p) {
    if (!ready || p.isMe || p.role === 'screen') return
    if (p.n === me && p.id < room.me.id) return greet(true) // both came in the same millisecond, so this one takes another number
    if (shown(p) && ids.get(p.id) === p.n) return say({t: 'snap', players: [[p.n, p.s]], jump: clock.hear(room.now(), now())})
    part(p); if (shown(p) && p.n !== me && ![...ids.values()].includes(p.n)) { ids.set(p.id, p.n); say({t: 'join', player: seen(p)}) }
  }
  // Numbers count up with the time, so whoever has the lowest has been here the longest.
  function greet(anew) {
    const others = room.others.filter(shown), taken = others.map(p => p.n)
    if (!me || anew) { me = 1 + Math.floor(room.now()) % TOP; while (taken.includes(me)) me = me % TOP + 1; room.set({n: me}) }
    ids.clear(); const players = []; for (const p of others) if (p.n !== me && ![...ids.values()].includes(p.n)) { ids.set(p.id, p.n); players.push(seen(p)) }
    ready = true; tries = 0; clock.forget(); on.status('online', detail)
    say({t: 'snap', players: [], jump: clock.hear(room.now(), now())}); say({t: 'welcome', id: me, room: room.code, players})
  }
  function enter(found, n) {
    room = found; me = 0; detail = n > 1 ? '~' + n : ''; const mine = run => (...a) => { if (room === found && !over) run(...a) }
    const list = () => { if (n && room.isHost) room.makePublic({kitchen: n}) }
    room.on('change', mine(hear)); room.on('away', mine(part)); room.on('leave', mine(part)); room.on('host', mine(list))
    room.on('event', mine((e, from) => { const id = ids.get(from.id); if (ready && id && typeof e === 'object' && e !== null && !Array.isArray(e)) say({t: 'event', from: id, e}) }))
    room.on('offline', mine(() => { hush(); on.status('offline') }))
    room.on('online', mine(() => queueMicrotask(mine(() => { if (door.sdk.room === room) greet() })))) // once the SDK has caught up with who is here
    room.on('end', mine(reason => {
      room = null; if (reason === 'removed') door.forget()
      if (reason === 'left' || reason === 'ended') { hush(); on.status('offline'); return later() }
      finish(reason === 'moved' ? 'elsewhere' : 'refused')
    }))
    list(); greet()
  }
  async function connect() {
    const mine = ++turn; clearTimeout(timer); on.status('connecting')
    try {
      const {room: found, n} = await door.find()
      if (over) { if (found !== door.friends) found.leave(); return }
      if (mine === turn && found !== room) enter(found, n)
    } catch (e) { if (!over && mine === turn) finish(e.reason === 'full' ? 'full' : 'refused') }
  }
  const later = () => { clearTimeout(timer); timer = setTimeout(connect, AGAIN[Math.min(tries++, AGAIN.length - 1)]) }
  return {clock, connect, get online() { return online() },
    state(s) { if (!online()) return false; room.set({s}); return true },
    // What is held back is sent again anyway.
    event(e) { const t = now(); while (sent.length && sent[0] <= t - 1000) sent.shift(); if (sent.length >= EVENTS || !online()) return false; room.send('event', e); sent.push(t); return true },
    // Leaves the table for now. A page that comes back finds its way in again by itself.
    leave() { room?.leave() },
    // To the friends who have just opened a kitchen of their own.
    move(found) { if (over || found === room) return; turn++; clearTimeout(timer); enter(found, 0) },
    close() { over = true; clearTimeout(timer); hush(); door.forget(); const was = room; room = null; was?.leave() }}
}
