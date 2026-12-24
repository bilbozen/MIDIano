import { getPlayer } from "../player/Player.js"
import { getFinger } from "../theory/FingeringStore.js"
import { getNoteName, spellNote } from "../theory/Keys.js"
import { openDialog } from "./ConfirmDialog.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createSelect, createText } from "./Screen.js"

/**
 * Lets the user choose the finger for each of the given notes.
 */
export class FingerDialog {
	constructor(notes, onChange) {
		const content = DomHelper.createDiv()
		notes.forEach(note => {
			const midiNote = note.noteNumber + 21
			content.appendChild(
				createSelect(
					getNoteName(midiNote, "Sharps") + spellNote(midiNote, 2).octave,
					[{ text: "Automatic", value: "" }, 1, 2, 3, 4, 5],
					getPlayer().song.fingering[note.id] || "",
					value => {
						getPlayer().setFinger(note, parseInt(value))
						onChange()
					}
				)
			)
			content.appendChild(
				createText("small", "Now: " + (getFinger(note) || "-"), "hint")
			)
		})
		const buttons = DomHelper.createDivWithClass("dialogButtons")
		const dialog = openDialog("Fingering", [content, buttons])
		buttons.append(createButton("Done", () => dialog.close(), "primary"))
	}
}
