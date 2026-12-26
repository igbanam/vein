// The Comments channel's page module, written by `vein generate channel` (the app's own code) and
// grown by hand (Task 17). Pinned in config/importmap.toml ("channels/comments") and imported by
// assets/application.js on every page.
//
// On a post page with <section id="comments" data-comments-post="ID"> (a signed-in reader's), it
// subscribes to that post's comments, writes each comment it receives as a list item (as text,
// never markup), and sends the section's form as a comment. The socket opens on the first such
// page, not at import, so it carries that page's <meta name="vein-cable-token">; it is kept across
// Turbo visits (reload the page after signing in as someone else).
import { createConsumer } from "vein/cable"

let consumer = null
let current = null

function follow() {
  const section = document.querySelector("section#comments[data-comments-post]")
  const post = section ? Number(section.getAttribute("data-comments-post")) : 0
  if (current && current.section === section) return
  if (current) {
    current.subscription.unsubscribe()
    current = null
  }
  if (!post) return
  if (!consumer) consumer = createConsumer()
  const list = section.querySelector("ul.comments")
  const subscription = consumer.subscribe("Comments", { post }, {
    connected() {
      console.log("Comments: connected")
    },
    received(data) {
      const item = document.createElement("li")
      item.textContent = String(data.by) + ": " + String(data.text)
      list.append(item)
    },
    rejected(reason) {
      console.log("Comments: rejected,", reason)
    },
    disconnected() {
      console.log("Comments: disconnected")
    }
  })
  current = { post, section, subscription }
}

// Sends the comment form over the socket. Listens in the capture phase so Turbo never submits it.
function send(event) {
  const form = event.target
  if (!(form instanceof HTMLFormElement) || !form.hasAttribute("data-comments-form")) return
  event.preventDefault()
  if (!current) return
  const field = form.elements.namedItem("text")
  const text = field ? field.value.trim() : ""
  if (!text) return
  current.subscription.send({ post: current.post, text })
  field.value = ""
}

document.addEventListener("turbo:load", follow)
document.addEventListener("submit", send, true)
