import { getPlayer } from "../player/Player.js"
import { getFinger } from "../theory/FingeringStore.js"
import { getNoteName, spellNote } from "../theory/Keys.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createSelect, createText } from "./Screen.js"

/**
 * Lets the user choose the finger for each of the given notes.
 */
export class FingerDialog {
	constructor(notes, onChange) {
		const dialog = DomHelper.createDivWithClass("dialog")
		dialog.appendChild(createText("h2", "Fingering"))
		notes.forEach(note => {
			const midiNote = note.noteNumber + 21
			dialog.appendChild(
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
			dialog.appendChild(
				createText("small", "Now: " + (getFinger(note) || "-"), "hint")
			)
		})
		dialog.appendChild(createButton("Done", () => dialog.remove(), "primary"))
		document.querySelectorAll(".dialog").forEach(open => open.remove())
		document.body.appendChild(dialog)
	}
}
