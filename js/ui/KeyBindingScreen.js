import {
	addBindingChangeCallback,
	getKeyOfHotkey,
	getKeyOfNote,
	getMidiNoteOfHotkey,
	HOTKEYS,
	normalizeKey,
	resetBindings,
	setHotkey,
	setMidiHotkey,
	setNoteBinding
} from "../input/KeyBindings.js"
import { getMidiHandler } from "../MidiInputHandler.js"
import { getNoteName, spellNote } from "../theory/Keys.js"
import { confirmAction } from "./ConfirmDialog.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createText, Screen } from "./Screen.js"

const KEY_NAMES = {
	" ": "Space",
	ArrowUp: "↑",
	ArrowDown: "↓",
	ArrowLeft: "←",
	ArrowRight: "→"
}
const IGNORED_KEYS = ["Shift", "Control", "Alt", "Meta", "AltGraph", "CapsLock", "Tab", "Dead"]

const showKey = key => (key === undefined ? "–" : KEY_NAMES[key] || (key.length == 1 ? key.toUpperCase() : key))
const showNote = noteNumber =>
	getNoteName(noteNumber + 21, "Sharps") + spellNote(noteNumber + 21, 2).octave

/**
 * Lets the user choose the keys for all functions and for the on screen piano.
 */
export class KeyBindingScreen extends Screen {
	constructor(onClose) {
		super("Hotkeys and key bindings", { onClose })
		this.render()
		addBindingChangeCallback(() => this.render())
	}
	render() {
		this.stopListening()
		this.clear()
		this.add(
			createText(
				"p",
				"Select a field and press a key. Escape removes the key. A bound key of a MIDI keyboard still plays its note.",
				"hint"
			),
			this.createHotkeyTable(),
			createText("h2", "Notes on the computer keyboard"),
			this.createNoteTable(),
			createButton("Reset to defaults", () =>
				confirmAction(
					"Reset all keys?",
					"All keys you have chosen are replaced by the defaults.",
					"Reset",
					resetBindings
				)
			)
		)
	}
	createHotkeyTable() {
		const table = DomHelper.createDivWithClass("bindingTable")
		table.append(
			createText("b", "Function"),
			createText("b", "Computer key"),
			createText("b", "MIDI key")
		)
		HOTKEYS.forEach(({ id, label }) => {
			const midiNote = getMidiNoteOfHotkey(id)
			table.append(
				createText("span", label),
				this.createKeyField(showKey(getKeyOfHotkey(id)), key => setHotkey(id, key)),
				this.createMidiField(
					midiNote === undefined ? "–" : showNote(midiNote - 21),
					note => setMidiHotkey(id, note)
				)
			)
		})
		return table
	}
	createNoteTable() {
		const table = DomHelper.createDivWithClass("noteBindingTable")
		for (let noteNumber = 0; noteNumber < 88; noteNumber++) {
			const entry = DomHelper.createDivWithClass("noteBinding")
			entry.append(
				createText("span", showNote(noteNumber)),
				this.createKeyField(showKey(getKeyOfNote(noteNumber)), key =>
					setNoteBinding(noteNumber, key)
				)
			)
			table.appendChild(entry)
		}
		return table
	}
	createKeyField(text, onKey) {
		const button = createButton(text, () => {
			this.startListening(button)
			this.keyListener = ev => {
				ev.preventDefault()
				ev.stopPropagation()
				if (IGNORED_KEYS.includes(ev.key)) return
				onKey(ev.key == "Escape" ? null : normalizeKey(ev.key))
			}
			window.addEventListener("keydown", this.keyListener, true)
		})
		return button
	}
	createMidiField(text, onNote) {
		const button = createButton(text, async () => {
			this.startListening(button)
			this.keyListener = ev => {
				if (ev.key != "Escape") return
				ev.stopPropagation()
				onNote(null)
			}
			window.addEventListener("keydown", this.keyListener, true)
			await getMidiHandler().requestAccess()
			getMidiHandler().setRawNoteCallback(noteNumber => onNote(noteNumber + 21))
		})
		return button
	}
	startListening(button) {
		this.stopListening()
		this.activeButton = button
		button.classList.add("selected")
	}
	stopListening() {
		if (this.activeButton) this.activeButton.classList.remove("selected")
		window.removeEventListener("keydown", this.keyListener, true)
		getMidiHandler().setRawNoteCallback(null)
	}
	hide() {
		this.stopListening()
		super.hide()
	}
}
