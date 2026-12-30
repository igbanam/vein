/*
 * vein_editor_upload.js: the rich-text editor's uploads for Vein apps. Protocol: contracts 19,
 * "Direct uploads v1", then the embeds route; form: contracts 20, "The third script and the
 * vendored editor".
 *
 * It stands in for @rails/activestorage, which the vendored Lexxy imports, and exports only
 * class DirectUpload. create(callback) hashes the file with SHA-256, asks the editor's upload URL
 * for a target, sends the bytes there, trades the blob's signed id at the embeds route for the
 * embed's reference and address, and calls callback(null, blob), or callback(error) on any
 * failure. It imports nothing: vein_upload.js would run its start(). One ES2017 module, no
 * dependencies, no build step.
 */

// The most bytes the server stores (100 MiB, contracts 19); a larger file is never read.
const MAX_BYTES = 104857600
// vein.richtext.EMBEDS_PATH (W5-6).
const EMBEDS_PATH = "/vein/richtext/embeds"
const JSON_HEADERS = { "Content-Type": "application/json", "Accept": "application/json" }
const CREATE = "directUploadWillCreateBlobWithXHR"
const STORE = "directUploadWillStoreFileWithXHR"

export class DirectUpload {
  constructor(file, url, delegate) {
    this.file = file
    this.url = url
    // Lexxy assigns its own delegate after constructing, so it is read at each call.
    this.delegate = delegate
  }

  create(callback) {
    run(this).then((blob) => callback(null, blob), (error) => callback(error))
  }
}

async function run(upload) {
  const file = upload.file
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
  const answer = JSON.parse(await send(upload, "POST", upload.url, JSON_HEADERS, request, CREATE))
  const target = answer.upload
  if (target.method === "POST") {
    const form = new FormData()
    for (const [name, value] of Object.entries(target.fields || {})) form.append(name, value)
    form.append("file", file)
    await send(upload, "POST", target.url, {}, form, STORE)
  } else {
    await send(upload, "PUT", target.url, target.headers || {}, file, STORE)
  }
  const trade = JSON.stringify({ signed_id: answer.signed_id })
  const embed = JSON.parse(await send(upload, "POST", EMBEDS_PATH, JSON_HEADERS, trade, null))
  if (typeof embed.ref !== "string" || typeof embed.url !== "string") {
    throw failure(0, "no embed in the answer")
  }
  return {
    signed_id: embed.url,
    attachable_sgid: embed.ref,
    filename: file.name,
    content_type: file.type,
    byte_size: file.size,
    previewable: false
  }
}

function send(upload, method, url, headers, body, hook) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open(method, url)
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value)
    if (new URL(url, location.href).origin === location.origin) {
      xhr.setRequestHeader("X-CSRF-Token", csrfToken())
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
    const delegate = upload.delegate
    if (hook && delegate && typeof delegate[hook] === "function") delegate[hook](xhr)
    xhr.send(body)
  })
}

function csrfToken() {
  const meta = document.querySelector("meta[name=csrf-token]")
  return meta ? meta.getAttribute("content") || "" : ""
}

function failure(status, message) {
  return Object.assign(new Error(message), { status })
}

function hex(buffer) {
  return Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("")
}
