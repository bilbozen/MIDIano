import { getMidiHandler } from "../MidiInputHandler.js"
import { getPlayer } from "../player/Player.js"
import { getSetting, setSetting } from "../settings/Settings.js"
import { getNoteName, spellNote } from "../theory/Keys.js"
import { iOS } from "../Util.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createText, Screen } from "./Screen.js"

const getName = noteNumber =>
	getNoteName(noteNumber + 21, "Sharps") + spellNote(noteNumber + 21, 2).octave

/**
 * Selects the MIDI devices and finds out which keys the keyboard has.
 */
export class MidiSetupScreen extends Screen {
	constructor(onClose) {
		super("MIDI keyboard setup", { onClose })
		getMidiHandler().addDeviceChangeCallback(() => {
			if (!this.isPickingRange) this.render()
		})
	}
	open() {
		super.open()
		this.prepare()
		return this
	}
	async prepare() {
		const midi = getMidiHandler()
		if (!midi.isSupported()) {
			this.clear()
			this.add(
				createText(
					"p",
					iOS()
						? "Safari on iPhone and iPad can't connect to MIDI keyboards. You can open this app in a browser app that supports Web MIDI instead."
						: "This browser can't connect to MIDI keyboards. Chrome, Edge, Opera and Firefox can."
				),
				createText(
					"p",
					"You can still use the on screen piano or your computer keyboard for all modes."
				)
			)
			return
		}
		const hasAccess = await midi.requestAccess()
		if (hasAccess) {
			this.render()
			return
		}
		this.clear()
		this.add(
			createText(
				"p",
				"The browser didn't allow access to MIDI devices. Check the permissions of this page and try again."
			),
			createButton("Try again", () => this.prepare())
		)
	}
	render() {
		const midi = getMidiHandler()
		this.clear()
		this.add(
			createText("h2", "Input"),
			createText("p", "The keyboard you play on", "hint"),
			this.createDeviceList(midi.getAvailableInputDevices(), {
				isActive: device => midi.isDeviceActive(device),
				add: device => midi.addInput(device),
				remove: device => midi.clearInput(device)
			}),
			createText("h2", "Output"),
			createText(
				"p",
				"Songs are played by this device instead of the browser",
				"hint"
			),
			this.createDeviceList(midi.getAvailableOutputDevices(), {
				isActive: device => midi.isOutputDeviceActive(device),
				add: device => midi.addOutput(device),
				remove: device => midi.clearOutput(device)
			}),
			createText("h2", "Range"),
			createText("p", this.getRangeText(), "hint")
		)
		if (midi.isInputActive()) {
			this.add(createButton("Set lowest and highest key", () => this.pickRange()))
		}
		if (getSetting("playalongRestrictRange")) {
			this.add(
				createButton("Use all 88 keys", () => {
					setSetting("playalongRestrictRange", false)
					this.render()
				})
			)
		}
	}
	getRangeText() {
		if (!getSetting("playalongRestrictRange")) {
			return "Songs wait for all 88 keys of a piano."
		}
		const lowest = getName(getSetting("playalongMinKey") - 1)
		const highest = getName(getSetting("playalongMaxKey") - 1)
		return `Songs only wait for keys from ${lowest} to ${highest}.`
	}
	createDeviceList(devices, { isActive, add, remove }) {
		const list = DomHelper.createDivWithClass("deviceList")
		if (!devices.length) {
			list.appendChild(createText("p", "No devices found"))
		}
		devices.forEach(device => {
			const button = createButton(device.name || "Unknown device", () => {
				if (isActive(device)) remove(device)
				else add(device)
				getPlayer().prepareInput()
				this.render()
			})
			button.classList.toggle("selected", isActive(device))
			list.appendChild(button)
		})
		return list
	}
	pickRange() {
		this.isPickingRange = true
		this.clear()
		const text = createText("p", "Press the lowest key of your keyboard", "bigText")
		this.add(text, createButton("Cancel", () => this.endPicking()))
		let lowest = null
		getMidiHandler().setRawNoteCallback(noteNumber => {
			if (lowest === null) {
				lowest = noteNumber
				text.textContent = "Press the highest key of your keyboard"
				return
			}
			if (noteNumber <= lowest) return
			setSetting("playalongMinKey", Math.max(1, lowest + 1))
			setSetting("playalongMaxKey", Math.min(88, noteNumber + 1))
			setSetting("playalongRestrictRange", true)
			this.endPicking()
		})
	}
	endPicking() {
		this.isPickingRange = false
		getMidiHandler().setRawNoteCallback(null)
		this.render()
	}
	hide() {
		this.isPickingRange = false
		getMidiHandler().setRawNoteCallback(null)
		super.hide()
	}
}
