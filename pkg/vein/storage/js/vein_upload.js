/*
 * vein_upload.js: direct uploads for Vein apps. Protocol: contracts 19, "Direct uploads v1".
 *
 * On submit, every file of an input[type=file][data-direct-upload-url] is uploaded first: its
 * SHA-256 is sent to the input's URL for a target, the bytes go to that target, and the form is
 * then submitted with a hidden field holding each blob's signed id (the file input is disabled).
 * Events bubble from the input: vein:upload:start, vein:upload:progress, vein:upload:end and
 * vein:upload:error. One ES2017 module, no dependencies, no build step.
 */

const FIELDS = "input[type=file][data-direct-upload-url]"
// The most bytes the server stores (100 MiB, contracts 19); a larger file is never read.
const MAX_BYTES = 104857600
const watched = new WeakSet()
const busy = new WeakSet()

export function start(root = document) {
  if (watched.has(root)) return
  watched.add(root)
  root.addEventListener("submit", onSubmit, true)
}

function onSubmit(event) {
  const form = event.target
  if (!(form instanceof HTMLFormElement)) return
  const inputs = Array.from(form.querySelectorAll(FIELDS)).filter(isPending)
  if (inputs.length === 0) return
  event.preventDefault()
  if (busy.has(form)) return
  busy.add(form)
  const submitter = event.submitter || null
  const held = holdButtons(form)
  uploadAll(inputs).then(
    () => {
      busy.delete(form)
      releaseButtons(held)
      if (form.requestSubmit) {
        form.requestSubmit(submitter)
      } else {
        form.submit()
      }
    },
    () => {
      busy.delete(form)
      releaseButtons(held)
    }
  )
}

function isPending(input) {
  return !input.disabled && input.files && input.files.length > 0
}

function holdButtons(form) {
  // form.elements also holds buttons outside the form that name it with form="id".
  const held = []
  for (const button of Array.from(form.elements)) {
    const submits = button.type === "submit" || button.type === "image"
    if (submits && !button.disabled) {
      button.disabled = true
      held.push(button)
    }
  }
  return held
}

function releaseButtons(held) {
  for (const button of held) button.disabled = false
}

async function uploadAll(inputs) {
  for (const input of inputs) {
    const ids = []
    for (const file of Array.from(input.files)) ids.push(await upload(input, file))
    for (const id of ids) addHidden(input, id)
    input.disabled = true
  }
}

async function upload(input, file) {
  dispatch(input, "vein:upload:start", { file })
  try {
    if (file.size > MAX_BYTES) throw failure(413, "file too large")
    if (!window.isSecureContext || !window.crypto || !window.crypto.subtle) {
      throw failure(0, "insecure context")
    }
    const digest = await window.crypto.subtle.digest("SHA-256", await file.arrayBuffer())
    const request = JSON.stringify({
      filename: file.name,
      content_type: file.type,
      byte_size: file.size,
      checksum: hex(digest)
    })
    const url = input.getAttribute("data-direct-upload-url")
    const headers = { "Content-Type": "application/json", "Accept": "application/json" }
    const answer = JSON.parse(await send("POST", url, headers, request, null))
    const target = answer.upload
    const progress = (loaded, total) => {
      dispatch(input, "vein:upload:progress", { file, loaded, total })
    }
    if (target.method === "POST") {
      const form = new FormData()
      for (const [name, value] of Object.entries(target.fields || {})) form.append(name, value)
      form.append("file", file)
      await send("POST", target.url, {}, form, progress)
    } else {
      await send("PUT", target.url, target.headers || {}, file, progress)
    }
    dispatch(input, "vein:upload:end", { file, key: answer.key, signed_id: answer.signed_id })
    return answer.signed_id
  } catch (error) {
    const status = error.status || 0
    const message = error.message || "upload failed"
    dispatch(input, "vein:upload:error", { file, status, message })
    throw error
  }
}

function send(method, url, headers, body, progress) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    if (new URL(url, location.href).origin === location.origin) {
      xhr.setRequestHeader("X-CSRF-Token", csrfToken())
    }
    if (progress) {
      xhr.upload.addEventListener("progress", (e) => progress(e.loaded, e.total))
    }
    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        resolve(xhr.responseText)
      } else {
        reject(failure(xhr.status, xhr.statusText || "upload refused"))
      }
    })
    xhr.addEventListener("error", () => reject(failure(0, "network error")))
    xhr.addEventListener("abort", () => reject(failure(0, "upload aborted")))
    xhr.addEventListener("timeout", () => reject(failure(0, "upload timed out")))
    xhr.send(body)
  })
}

function csrfToken() {
  const meta = document.querySelector("meta[name=csrf-token]")
  return meta ? meta.getAttribute("content") || "" : ""
}

function addHidden(input, value) {
  const hidden = document.createElement("input")
  hidden.type = "hidden"
  hidden.name = input.name
  hidden.value = value
  input.after(hidden)
}

function dispatch(input, name, detail) {
  input.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }))
}

function failure(status, message) {
  return Object.assign(new Error(message), { status })
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("")
}

start()
