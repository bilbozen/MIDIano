import { getSetting } from "../settings/Settings.js"
import { getMidiHandler } from "../MidiInputHandler.js"
import { isTrackRequiredToPlay } from "./Tracks.js"

//Notes that start within this time are treated as a chord
const CHORD_WINDOW_MS = 40

/**
 * Lets the song wait until the user pressed the notes of the playalong tracks.
 */
export class Playalong {
	constructor() {
		this.reset()
	}
	reset() {
		this.setLights([])
		this.waitingFor = []
		this.hitNotes = new Set()
	}
	isRequired(note) {
		return isTrackRequiredToPlay(note.track) && isKeyAvailable(note.noteNumber)
	}
	/**
	 * Has to be called when the first note of the sequence is reached and required.
	 *
	 * @param {Array} noteSequence upcoming notes
	 * @param {Object} activeKeys currently pressed keys
	 * @returns {Boolean} true if the user pressed everything needed to continue
	 */
	canContinue(noteSequence, activeKeys) {
		if (!this.waitingFor.length) {
			this.waitingFor = this.getNextChord(noteSequence)
			this.setLights(this.waitingFor)
		}
		const requiredKeys = this.waitingFor.map(note => note.noteNumber)
		const pressedKeys = Object.keys(activeKeys)
			.map(key => parseInt(key))
			.filter(key => !activeKeys[key].wasUsed)

		if (
			getSetting("playalongStrict") &&
			pressedKeys.some(key => !requiredKeys.includes(key))
		) {
			return false
		}
		pressedKeys
			.filter(key => requiredKeys.includes(key))
			.forEach(key => this.hitNotes.add(key))

		const isComplete = getSetting("playalongRequireChords")
			? requiredKeys.every(key => pressedKeys.includes(key))
			: requiredKeys.every(key => this.hitNotes.has(key))
		if (isComplete) {
			//Every repetition of a note needs a new key press
			requiredKeys
				.filter(key => activeKeys[key])
				.forEach(key => (activeKeys[key].wasUsed = true))
			this.setLights([])
		}
		return isComplete
	}
	/**
	 * Very short key presses can start and end between two updates of the player.
	 */
	onKeyPressed(noteNumber) {
		if (
			!getSetting("playalongStrict") &&
			this.waitingFor.some(note => note.noteNumber == noteNumber)
		) {
			this.hitNotes.add(noteNumber)
		}
	}
	/**
	 * Returns the notes the song waited for and stops waiting for them.
	 */
	takeWaitingNotes() {
		const notes = this.waitingFor
		this.waitingFor = []
		this.hitNotes.clear()
		return notes
	}
	getNextChord(noteSequence) {
		const chord = []
		for (const note of noteSequence) {
			if (note.timestamp - noteSequence[0].timestamp > CHORD_WINDOW_MS) break
			if (this.isRequired(note)) chord.push(note)
		}
		return chord
	}
	getMissingKeys() {
		return this.waitingFor
			.map(note => note.noteNumber)
			.filter(
				key => getSetting("playalongRequireChords") || !this.hitNotes.has(key)
			)
	}
	setLights(notes) {
		const midiHandler = getMidiHandler()
		;(this.litKeys || []).forEach(key => midiHandler.setKeyLight(key, false))
		this.litKeys = getSetting("midiLightKeys")
			? notes.map(note => note.noteNumber)
			: []
		this.litKeys.forEach(key => midiHandler.setKeyLight(key, true))
	}
}

function isKeyAvailable(noteNumber) {
	if (noteNumber < 0 || noteNumber > 87) return false
	if (!getSetting("playalongRestrictRange")) return true
	return (
		noteNumber + 1 >= getSetting("playalongMinKey") &&
		noteNumber + 1 <= getSetting("playalongMaxKey")
	)
}
