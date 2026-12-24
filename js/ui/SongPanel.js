import { getPlayer } from "../player/Player.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createText } from "./Screen.js"
import { createTrackDivs } from "./TrackUI.js"

/**
 * Content of the menu with everything that is saved for the current song.
 */
export const createSongPanel = ui => {
	const { song } = getPlayer()
	const panel = DomHelper.createDiv()

	const transpose = DomHelper.createDivWithClass("settingContainer stepper")
	const value = createText("b", "")
	const update = () => {
		const { transpose: semitones } = getPlayer().song
		value.textContent = semitones > 0 ? "+" + semitones : semitones
	}
	const changeTranspose = step => {
		getPlayer().setTranspose(getPlayer().song.transpose + step)
		update()
	}
	const createStep = (text, label, step) => {
		const button = createButton(text, () => changeTranspose(step))
		button.setAttribute("aria-label", label)
		return button
	}
	transpose.append(
		createText("span", "Transpose (semitones)"),
		createStep("−", "Transpose down", -1),
		value,
		createStep("+", "Transpose up", 1)
	)
	update()

	const editButton = createButton("Edit fingerings", () => {
		const isEditing = !ui.sheet.isEditing
		ui.sheet.setEditing(isEditing)
		editButton.classList.toggle("selected", isEditing)
		if (isEditing && ui.sheet.mode == "off") ui.toggleSheet()
		if (isEditing) ui.closePanel()
	})
	editButton.classList.toggle("selected", ui.sheet.isEditing)
	const buttons = DomHelper.createDivWithClass("buttonList")
	buttons.append(
		editButton,
		createButton("Print / PDF", () => ui.sheet.print())
	)

	const tracks = DomHelper.createDiv()
	tracks.append(...createTrackDivs())
	//Hidden tracks are not part of the sheet music
	tracks.addEventListener("change", () => ui.sheet.refresh())

	panel.append(
		createText("h2", song.name, "panelTitle"),
		transpose,
		createText("h2", "Tracks", "panelTitle"),
		tracks,
		createText("h2", "Sheet music", "panelTitle"),
		buttons
	)
	return panel
}
