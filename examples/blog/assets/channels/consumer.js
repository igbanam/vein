// The page's one cable consumer (one WebSocket to /vein/cable/socket), shared by the channel
// modules under assets/channels/. It sends <meta name="vein-cable-token"> when the page has one.
import { createConsumer } from "vein/cable"

export default createConsumer()
