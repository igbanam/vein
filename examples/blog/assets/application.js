// The app's entry module, named `application` in config/importmap.toml and imported by the layout.
import "@hotwired/turbo"
import { Application } from "@hotwired/stimulus"
import "vein/upload"
import "channels/comments"

window.Stimulus = Application.start()
