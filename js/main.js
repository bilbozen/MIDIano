import { InputListeners } from "./InputListeners.js"
import { getMidiHandler } from "./MidiInputHandler.js"
import { getPlayerState } from "./player/Player.js"
import { Render } from "./Rendering/Render.js"
import { registerServiceWorker } from "./storage/OfflineCache.js"
import { UI } from "./ui/UI.js"

window.onload = () => {
	const render = new Render()
	const ui = new UI(render)
	new InputListeners(ui, render)

	const renderLoop = () => {
		const state = getPlayerState()
		render.render(state)
		ui.onFrame(state.time)
		window.requestAnimationFrame(renderLoop)
	}
	renderLoop()

	ui.showMainMenu()
	getMidiHandler().restoreDevices()
	registerServiceWorker()
}
