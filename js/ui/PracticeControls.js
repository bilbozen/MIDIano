import { getKeyOfHotkey } from "../input/KeyBindings.js"
import { runHotkey } from "../input/Hotkeys.js"
import { getPlayer } from "../player/Player.js"
import { getSetting, setSetting } from "../settings/Settings.js"
import { DomHelper } from "./DomHelper.js"
import { createText } from "./Screen.js"

/**
 * Loop and metronome controls that are always visible in the toolbar.
 */
export class PracticeControls {
	/**
	 * @param {UI} ui
	 */
	constructor(ui) {
		this.element = DomHelper.createDivWithClass("practiceControls songOnly")
		this.loopButton = this.createToggle("loopButton", "repeat", "Loop", () =>
			runHotkey("loopToggle", ui)
		)
		this.startField = this.createMeasureField("Loop start", (loop, value) =>
			loop.setRange(value, Math.max(value, loop.end))
		)
		this.endField = this.createMeasureField("Loop end", (loop, value) =>
			loop.setRange(Math.min(value, loop.start), value)
		)
		const hereButton = DomHelper.createIconButton(
			"loopHere",
			"map-pin",
			() => getPlayer().loopCurrentMeasure()
		)
		hereButton.appendChild(createText("span", "Start here", "toggleLabel"))
		setLabel(hereButton, "Start the loop where the song is now")
		this.optionsButton = DomHelper.createIconButton(
			"loopOptions",
			"ellipsis-vertical",
			() => ui.togglePanel("loop")
		)
		setLabel(this.optionsButton, "Loop options")

		this.metronomeButton = this.createToggle(
			"metronomeButton",
			"metronome",
			"Metronome",
			() => runHotkey("metronome", ui)
		)
		this.volumeSlider = DomHelper.createSlider(
			"quickMetronomeVolume",
			getSetting("metronomeVolume"),
			0,
			1,
			0.1,
			ev => setSetting("metronomeVolume", parseFloat(ev.target.value))
		)
		//Otherwise the slider would keep the focus and the hotkeys wouldn't work
		this.volumeSlider.onchange = () => this.volumeSlider.blur()
		setLabel(this.volumeSlider, "Metronome volume")

		const loopGroup = DomHelper.createDivWithClass("loopControl")
		this.range = DomHelper.createDivWithClass("loopRange")
		this.range.append(
			this.startField.element,
			createText("small", "to"),
			this.endField.element,
			hereButton
		)
		loopGroup.append(this.loopButton, this.range, this.optionsButton)
		const metronomeGroup = DomHelper.createDivWithClass("metronomeControl")
		metronomeGroup.append(this.metronomeButton, this.volumeSlider)
		this.element.append(loopGroup, metronomeGroup)
	}
	createToggle(id, icon, label, onClick) {
		const button = DomHelper.createIconButton(id, icon, onClick)
		button.appendChild(createText("span", label, "toggleLabel"))
		return button
	}
	/**
	 * A measure number with buttons for the previous and the next measure. Measures are counted from 1.
	 *
	 * @param {String} label
	 * @param {Function} setMeasure gets the loop and the index of the measure
	 */
	createMeasureField(label, setMeasure) {
		const change = getMeasure =>
			getPlayer().changeLoop(loop => {
				setMeasure(loop, Math.max(0, Math.min(loop.getLast(), getMeasure(loop))))
				loop.enabled = true
			})
		const isStart = label == "Loop start"
		const getCurrent = loop => (isStart ? loop.start : loop.end)
		const createStep = (text, step) => {
			const button = DomHelper.createTextButton("", text, () =>
				change(loop => getCurrent(loop) + step)
			)
			setLabel(
				button,
				`${label}: 1 measure ${step < 0 ? "earlier" : "later"}`
			)
			return button
		}
		const input = DomHelper.createTextInput(ev => {
			const measure = parseInt(ev.target.value)
			if (measure > 0) change(() => measure - 1)
			this.update()
			ev.target.blur()
		})
		input.inputMode = "numeric"
		setLabel(input, label + " (measure)")
		const element = DomHelper.createDivWithClass("measureField")
		element.append(createStep("−", -1), input, createStep("+", 1))
		return { element, input }
	}
	update() {
		const { loop } = getPlayer()
		const isLooping = !!(loop && loop.enabled)
		this.loopButton.classList.toggle("selected", isLooping)
		this.loopButton.setAttribute("aria-pressed", isLooping)
		this.range.classList.toggle("inactive", !isLooping)
		if (loop) {
			this.startField.input.value = loop.start + 1
			this.endField.input.value = loop.end + 1
		}
		const hasMetronome = getSetting("enableMetronome")
		this.metronomeButton.classList.toggle("selected", hasMetronome)
		this.metronomeButton.setAttribute("aria-pressed", hasMetronome)
		this.volumeSlider.value = getSetting("metronomeVolume")
		setLabel(this.loopButton, "Loop" + getKeyHint("loopToggle"))
		setLabel(this.metronomeButton, "Metronome" + getKeyHint("metronome"))
	}
}

const getKeyHint = hotkey => {
	const key = getKeyOfHotkey(hotkey)
	return key ? ` (${key.toUpperCase()})` : ""
}

const setLabel = (element, label) => {
	element.title = label
	element.setAttribute("aria-label", label)
}
