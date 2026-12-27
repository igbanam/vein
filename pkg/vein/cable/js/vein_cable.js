/*
 * vein_cable.js: WebSocket channels for Vein apps. Protocol: contracts 20, "Cable wire protocol
 * v1" (subprotocol vein-cable-v1).
 *
 * createConsumer(url) opens one socket to the app (default /vein/cable/socket), sending the token
 * of <meta name="vein-cable-token"> as the token parameter, read again at each (re)connect so a
 * page Turbo has replaced sends its own token. It remembers the token it connected with: on
 * subscribe and on turbo:load, a different token in the page (another user, or none after
 * sign-out) closes the socket and opens a new one at once. consumer.subscribe(channel, params,
 * callbacks) answers { send(data), unsubscribe() }; the callbacks are connected, received,
 * rejected and disconnected. After a close or an error the socket reconnects (0.5 s doubling to
 * 30 s, 20 % jitter, reset only after 10 s connected); 10 s without a ping means it is dead;
 * every live subscription is sent again after each welcome; reconnect: false stops it. One
 * ES2017 module, no dependencies, no build step. It never writes to the page.
 */

const PROTOCOL = "vein-cable-v1"
const FIRST_DELAY = 500
const LAST_DELAY = 30000
const STALE_AFTER = 10000
const MAX_FRAME = 65536

export function createConsumer(url = "/vein/cable/socket") {
  return new Consumer(url)
}

function pageToken() {
  const meta = document.querySelector("meta[name=vein-cable-token]")
  return (meta && meta.getAttribute("content")) || ""
}

function socketUrl(path) {
  const target = new URL(path, location.href)
  if (target.protocol === "https:") target.protocol = "wss:"
  if (target.protocol === "http:") target.protocol = "ws:"
  const token = pageToken()
  if (token) target.searchParams.set("token", token)
  return target.toString()
}

function isObject(value) {
  return value !== null && typeof value === "object" && !Array.isArray(value)
}

class Consumer {
  constructor(path) {
    this.path = path
    this.subs = new Map()
    this.count = 0
    this.delay = FIRST_DELAY
    this.stopped = false
    this.socket = null
    this.welcomed = false
    this.retry = 0
    this.watch = 0
    this.stable = 0
    this.token = ""
    document.addEventListener("turbo:load", () => this.refresh())
    this.open()
  }

  subscribe(channel, params = {}, callbacks = {}) {
    if (!isObject(params)) throw new TypeError("params must be an object")
    const id = "s" + (this.count + 1)
    frameText({ op: "subscribe", id, channel, params })
    this.refresh()
    this.count += 1
    const sub = { id, channel, params, callbacks, confirmed: false }
    this.subs.set(sub.id, sub)
    if (this.welcomed) this.sendSubscribe(sub)
    return {
      send: (data) => this.sendMessage(sub, data),
      unsubscribe: () => this.drop(sub)
    }
  }

  refresh() {
    if (this.stopped || pageToken() === this.token) return
    const socket = this.socket
    this.detach()
    clearTimeout(this.retry)
    if (socket) socket.close()
    this.open()
  }

  open() {
    if (this.stopped) return
    this.token = pageToken()
    const socket = new WebSocket(socketUrl(this.path), PROTOCOL)
    this.socket = socket
    this.welcomed = false
    socket.onmessage = (event) => this.onMessage(socket, event)
    socket.onclose = () => this.onClose(socket)
    socket.onerror = () => socket.close()
    this.watchPings()
    clearTimeout(this.stable)
    this.stable = setTimeout(() => {
      if (socket === this.socket) this.delay = FIRST_DELAY
    }, STALE_AFTER)
  }

  onMessage(socket, event) {
    if (socket !== this.socket) return
    let msg
    try {
      msg = JSON.parse(event.data)
    } catch (error) {
      return
    }
    if (!isObject(msg)) return
    switch (msg.op) {
      case "welcome":
        this.welcomed = true
        this.watchPings()
        for (const sub of this.subs.values()) {
          try {
            this.sendSubscribe(sub)
          } catch (error) {
            this.reject(sub.id, "too large")
          }
        }
        break
      case "ping":
        this.watchPings()
        this.write({ op: "pong" })
        break
      case "confirm":
        this.confirm(msg.id)
        break
      case "reject":
        this.reject(msg.id, msg.reason)
        break
      case "message":
        this.notify(this.subs.get(msg.id), "received", msg.data)
        break
      case "close":
        if (msg.reconnect === false) this.stopped = true
        break
    }
  }

  onClose(socket) {
    if (socket !== this.socket) return
    this.detach()
    if (this.stopped) return
    const jitter = 0.8 + Math.random() * 0.4
    this.retry = setTimeout(() => this.open(), this.delay * jitter)
    this.delay = Math.min(this.delay * 2, LAST_DELAY)
  }

  detach() {
    this.socket = null
    this.welcomed = false
    clearTimeout(this.watch)
    clearTimeout(this.stable)
    for (const sub of this.subs.values()) {
      if (sub.confirmed) {
        sub.confirmed = false
        this.notify(sub, "disconnected")
      }
    }
  }

  watchPings() {
    clearTimeout(this.watch)
    const socket = this.socket
    this.watch = setTimeout(() => {
      if (socket !== this.socket) return
      socket.close()
      this.onClose(socket)
    }, STALE_AFTER)
  }

  sendSubscribe(sub) {
    this.write({ op: "subscribe", id: sub.id, channel: sub.channel, params: sub.params })
  }

  sendMessage(sub, data) {
    if (!isObject(data)) throw new TypeError("data must be an object")
    if (!this.subs.has(sub.id) || !sub.confirmed) return false
    return this.write({ op: "message", id: sub.id, data })
  }

  drop(sub) {
    if (this.subs.delete(sub.id)) this.write({ op: "unsubscribe", id: sub.id })
  }

  confirm(id) {
    const sub = this.subs.get(id)
    if (!sub) return
    sub.confirmed = true
    this.notify(sub, "connected")
  }

  reject(id, reason) {
    const sub = this.subs.get(id)
    if (!sub) return
    this.subs.delete(id)
    this.notify(sub, "rejected", reason)
  }

  notify(sub, name, value) {
    if (!sub) return
    const callback = sub.callbacks[name]
    if (typeof callback === "function") callback.call(sub.callbacks, value)
  }

  write(frame) {
    const socket = this.socket
    if (!socket || !this.welcomed || socket.readyState !== WebSocket.OPEN) return false
    socket.send(frameText(frame))
    return true
  }
}

function frameText(frame) {
  const text = JSON.stringify(frame)
  if (new TextEncoder().encode(text).length > MAX_FRAME) throw new RangeError("frame over 64 KiB")
  return text
}
