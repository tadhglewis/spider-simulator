// A stand-in for the rooms of Devs Listened, for looking at the open kitchen without them: page.addInitScript(arcade, recordings).
// The kitchen is empty until window.friend(state) makes somebody come in; friend(null) makes them leave. An id and a
// name after it make more than one. What the game saves is in window.saved.
export function arcade(recordings) {
  window.saved = []; const friends = new Map(), hears = {}, from = Date.now() - performance.now()
  const emit = (e, ...a) => { for (const run of hears[e] || []) run(...a) }, me = {id: 'me', isMe: true, name: 'You'}
  const room = {code: 'SPIDER', link: 'https://table.test/join/SPIDER', isHost: true, me, get others() { return [...friends.values()] }, now: () => from + performance.now(), on(e, run) { (hears[e] ??= []).push(run) }, makePublic() {}, send() {}, leave() { window.DevsListened.room = null; emit('end', 'left') },
    // Inspect the same state a second browser would receive.
    set(v) { Object.assign(me, v); if (v.s) window.shared = v.s }}
  window.OWA = {ghosts: {list: async ({board}) => board.endsWith('-few') ? recordings.map((data, i) => ({rank: i + 1, name: ['Mara', 'Guest-17D1', 'Ines'][i % 3], ms: 1000 + i, verified: false, data})) : [], save: (...a) => { window.saved.push(a); return true }}}
  window.DevsListened = {name: 'You', invitedTo: null, room: null, withFriends() {}, invite: () => false, publicRooms: async () => [], join: () => new Promise(done => setTimeout(() => done(window.DevsListened.room = room), 60))}
  window.friend = (s, id = '2', name = 'Friend') => { let p = friends.get(id); if (!s) { friends.delete(id); if (p) emit('leave', p); return } if (!p) friends.set(id, p = {id, name, n: 1e6 + Number(id)}); p.s = s; emit('change', p) }
}
