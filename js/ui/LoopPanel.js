import { getPlayer } from "../player/Player.js"
import { getSettingDefinition } from "../settings/Settings.js"
import { DomHelper } from "./DomHelper.js"
import { SettingUI } from "./SettingUI.js"
import { createButton, createText } from "./Screen.js"

const LOOP_SETTINGS = [
	"loopAutoReset",
	"loopDelayBeats",
	"loopCountIn",
	"loopMuteOutside"
]

/**
 * Content of the menu in which the looped measures are chosen.
 */
export const createLoopPanel = () => {
	const { loop } = getPlayer()
	const panel = DomHelper.createDiv()
	if (!loop) return panel
	const change = callback => getPlayer().changeLoop(callback)

	const enable = SettingUI.createSettingDiv({
		type: "checkbox",
		label: "Enable looping",
		value: loop.enabled,
		onChange: ev => change(l => (l.enabled = ev.target.checked))
	})
	const createMeasureSlider = (label, value, onChange) =>
		SettingUI.createSettingDiv({
			type: "slider",
			id: label.replace(/ /g, ""),
			label: label + " (measure)",
			value: value + 1,
			min: 1,
			max: loop.getLast() + 1,
			step: 1,
			onChange: newValue => onChange(parseInt(newValue) - 1)
		})
	const start = createMeasureSlider("Loop start", loop.start, value =>
		change(l => l.setRange(value, Math.max(value, l.end)))
	)
	const end = createMeasureSlider("Loop end", loop.end, value =>
		change(l => l.setRange(Math.min(value, l.start), value))
	)
	const buttons = DomHelper.createDivWithClass("buttonList")
	buttons.append(
		createButton("← Move", () => change(l => l.move(-1))),
		createButton("Move →", () => change(l => l.move(1))),
		createButton("Current measure", () => {
			const { song } = getPlayer()
			const measure = song.getMeasureIndexAt(Math.max(0, getPlayer().getTime()))
			change(l => {
				l.setRange(measure, measure + l.end - l.start)
				l.enabled = true
			})
		})
	)

	const update = () => {
		enable.querySelector("input").checked = loop.enabled
		;[
			[start, loop.start],
			[end, loop.end]
		].forEach(([element, value]) => {
			element.querySelector("input").value = value + 1
			element.querySelector(".sliderVal").innerHTML = value + 1
		})
	}
	panel.update = update

	DomHelper.appendChildren(panel, [
		createText("h2", "Loop", "panelTitle"),
		enable,
		start,
		end,
		buttons,
		...LOOP_SETTINGS.map(id =>
			SettingUI.createSettingDiv(getSettingDefinition(id))
		)
	])
	return panel
}
