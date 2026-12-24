import {
	getHotkeyForKey,
	getHotkeyForMidiNote,
	getNoteBindings,
	normalizeKey
} from "./input/KeyBindings.js"
import { runHotkey } from "./input/Hotkeys.js"
import { closeTopScreen } from "./ui/Screen.js"
import { isDialogOpen } from "./ui/ConfirmDialog.js"
import { getMidiHandler } from "./MidiInputHandler.js"
import { getPlayer } from "./player/Player.js"
import { getSetting } from "./settings/Settings.js"

export class InputListeners {
	constructor(ui, render) {
		this.grabSpeed = []
		this.pressedKeys = {}
		this.ui = ui
		this.render = render

		this.addCanvasListeners()
		this.addProgressBarListeners()
		this.addKeyboardListeners()

		getMidiHandler().setKeyBindingCallback(midiNote => {
			const hotkey = getHotkeyForMidiNote(midiNote)
			if (hotkey) runHotkey(hotkey, this.ui)
		})

		let player = getPlayer()
		render.setPianoInputListeners(
			noteNumber => {
				player.prepareInput()
				player.addInputNoteOn(noteNumber)
			},
			noteNumber => player.addInputNoteOff(noteNumber)
		)
	}

	/********* SCROLLING THROUGH THE SONG *********/

	addCanvasListeners() {
		const body = document.body
		body.addEventListener("wheel", ev => this.onWheel(ev), { passive: true })
		body.addEventListener("pointerdown", ev => this.onPointerDown(ev))
		window.addEventListener("pointermove", ev => this.onPointerMove(ev))
		;["pointerup", "pointercancel"].forEach(type =>
			window.addEventListener(type, ev => this.onPointerUp(ev))
		)
		//The page itself should never scroll or zoom while the song is moved
		body.addEventListener(
			"touchmove",
			ev => {
				if (ev.target == body) ev.preventDefault()
			},
			{ passive: false }
		)
	}
	canScroll() {
		return getPlayer().song && getPlayer().mode == "song"
	}
	onWheel(event) {
		if (event.target != document.body || !this.canScroll()) return
		if (event.deltaY == 0) return

		let alreadyScrolling = getPlayer().scrolling != 0
		getPlayer().scrolling += 0.5 * Math.sign(event.deltaY)
		if (!alreadyScrolling) {
			getPlayer().handleScroll()
		}
	}
	onPointerDown(ev) {
		if (
			ev.target != document.body ||
			this.grabPointer !== undefined ||
			!this.canScroll() ||
			!this.render.isOnMainCanvas({ x: ev.clientX, y: ev.clientY })
		) {
			return
		}
		this.grabPointer = ev.pointerId
		this.lastY = ev.clientY
		this.grabSpeed = []
		this.wasPaused = getPlayer().paused
		getPlayer().scrolling = 0
	}
	onPointerMove(ev) {
		this.render.setMouseCoords(ev.clientX, ev.clientY)
		if (ev.pointerId !== this.grabPointer) return
		const yChange =
			(getSetting("reverseNoteDirection") ? -1 : 1) * (this.lastY - ev.clientY)
		if (yChange == 0) return
		getPlayer().pause()
		getPlayer().setTime(
			getPlayer().getTime() - this.render.getTimeFromHeight(yChange)
		)
		this.grabSpeed.push(yChange)
		if (this.grabSpeed.length > 3) this.grabSpeed.shift()
		this.lastY = ev.clientY
	}
	onPointerUp(ev) {
		if (ev.pointerId !== this.grabPointer) return
		this.grabPointer = undefined
		if (this.grabSpeed.length) {
			getPlayer().scrolling = this.grabSpeed[this.grabSpeed.length - 1] / 50
			getPlayer().handleScroll()
		}
		if (!this.wasPaused) getPlayer().resume()
	}

	addProgressBarListeners() {
		const canvas = this.render.getProgressBarCanvas()
		canvas.style.touchAction = "none"
		let isGrabbed = false
		let wasPaused = true
		//The ends of the loop can be dragged, "start" or "end" while that happens
		let draggedEnd = null
		const getMeasure = ev => {
			const { song } = getPlayer()
			const ratio = ev.clientX / this.render.renderDimensions.windowWidth
			return song.getMeasureIndexAt(
				Math.max(0, Math.min(0.9999, ratio)) * (song.getEnd() / 1000)
			)
		}
		const dragLoop = ev => {
			const measure = getMeasure(ev)
			const { loop } = getPlayer()
			const start = draggedEnd == "start" ? Math.min(measure, loop.end) : loop.start
			const end = draggedEnd == "end" ? Math.max(measure, loop.start) : loop.end
			if (start == loop.start && end == loop.end) return
			getPlayer().changeLoop(l => l.setRange(start, end))
		}
		const seek = ev =>
			getPlayer().seek(
				(ev.clientX / this.render.renderDimensions.windowWidth) *
					(getPlayer().song.getEnd() / 1000)
			)
		canvas.addEventListener("pointerdown", ev => {
			if (!this.canScroll()) return
			canvas.setPointerCapture(ev.pointerId)
			draggedEnd = this.getLoopEndAt(ev)
			if (draggedEnd) return
			isGrabbed = true
			wasPaused = getPlayer().paused
			getPlayer().pause()
			seek(ev)
		})
		canvas.addEventListener("pointermove", ev => {
			if (draggedEnd) dragLoop(ev)
			else if (isGrabbed) seek(ev)
			else canvas.style.cursor = this.getLoopEndAt(ev) ? "ew-resize" : ""
		})
		;["pointerup", "pointercancel"].forEach(type =>
			canvas.addEventListener(type, () => {
				if (isGrabbed && !wasPaused) getPlayer().resume()
				isGrabbed = false
				draggedEnd = null
			})
		)
	}
	/**
	 * @returns {String} "start" or "end" if the pointer is on one of the ends of the loop in the progress bar
	 */
	getLoopEndAt(ev) {
		const { loop, song } = getPlayer()
		if (!this.canScroll() || !loop || !loop.enabled) return null
		const { startX, endX } = this.render.progressBarRender.getLoopPosition(
			song.getEnd(),
			loop
		)
		const tolerance = ev.pointerType == "touch" ? 16 : 6
		const toStart = Math.abs(ev.clientX - startX)
		const toEnd = Math.abs(ev.clientX - endX)
		if (Math.min(toStart, toEnd) > tolerance) return null
		//Short loops are only a few pixels wide, so the side of the pointer decides
		return ev.clientX < (startX + endX) / 2 ? "start" : "end"
	}

	/********* KEYBOARD *********/

	addKeyboardListeners() {
		window.addEventListener("keydown", ev => this.onKeyDown(ev))
		window.addEventListener("keyup", ev => this.onKeyUp(ev))
		window.addEventListener("blur", () => this.releaseAllKeys())
	}
	onKeyDown(ev) {
		if (isDialogOpen()) return
		if (ev.key == "Escape" && (closeTopScreen() || this.ui.closePanel())) return
		if (
			ev.ctrlKey ||
			ev.metaKey ||
			ev.altKey ||
			isTextField(ev.target) ||
			this.ui.isScreenOpen()
		) {
			return
		}
		const key = normalizeKey(ev.key)
		const noteNumber = getNoteBindings()[key]
		const hotkey = getHotkeyForKey(key)
		if (noteNumber !== undefined || hotkey) ev.preventDefault()

		if (noteNumber !== undefined && !ev.repeat) {
			//Remembers the code, because the character can change while the key is held
			this.pressedKeys[ev.code] = noteNumber
			getPlayer().prepareInput()
			getPlayer().addInputNoteOn(noteNumber)
		}
		if (hotkey && (!ev.repeat || hotkey.startsWith("speed"))) {
			runHotkey(hotkey, this.ui)
		}
	}
	onKeyUp(ev) {
		if (!this.pressedKeys.hasOwnProperty(ev.code)) return
		getPlayer().addInputNoteOff(this.pressedKeys[ev.code])
		delete this.pressedKeys[ev.code]
	}
	releaseAllKeys() {
		Object.values(this.pressedKeys).forEach(noteNumber =>
			getPlayer().addInputNoteOff(noteNumber)
		)
		this.pressedKeys = {}
	}
}

const isTextField = element =>
	element.tagName == "SELECT" ||
	element.tagName == "TEXTAREA" ||
	(element.tagName == "INPUT" &&
		["text", "number", "search"].includes(element.type))
