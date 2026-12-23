import { getPlayer, MODE_PITCH } from "../player/Player.js"
import { getNoteName, spellNote } from "../theory/Keys.js"
import { DomHelper } from "../ui/DomHelper.js"
import { createButton, createSelect, createText, Screen } from "../ui/Screen.js"

const TONICS = ["C", "Db", "D", "Eb", "E", "F", "F#", "G", "Ab", "A", "Bb", "B"]
const SCALES = {
	Major: [0, 2, 4, 5, 7, 9, 11],
	Minor: [0, 2, 3, 5, 7, 8, 10],
	"Major pentatonic": [0, 2, 4, 7, 9],
	Chromatic: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
}
const NOTE_LENGTH = 0.6
const PAUSE_BETWEEN_ROUNDS = 1000
//Largest distance between two notes of a sequence, to keep it singable
const MAX_INTERVAL = 12

/**
 * Notes of the scale within the range.
 */
export const getScaleNotes = (tonic, scale, lowest, highest) => {
	const notes = []
	for (let noteNumber = lowest; noteNumber <= highest; noteNumber++) {
		if (SCALES[scale].includes((noteNumber + 21 - tonic + 120) % 12)) {
			notes.push(noteNumber)
		}
	}
	return notes
}

export const createSequence = (notes, length, random = Math.random) => {
	const sequence = []
	while (sequence.length < length) {
		const last = sequence[sequence.length - 1]
		const candidates = notes.filter(
			note =>
				last === undefined ||
				(note != last && Math.abs(note - last) <= MAX_INTERVAL)
		)
		//Only possible if the range is a single note
		if (!candidates.length) candidates.push(last)
		sequence.push(candidates[Math.floor(random() * candidates.length)])
	}
	return sequence
}

/**
 * Plays a sequence of notes that the user has to repeat.
 */
export class PitchPractice {
	/**
	 * @param {Function} onExit
	 * @param {Function} onNotesChange called with the range of notes { min, max } that is practiced
	 */
	constructor(onExit, onNotesChange) {
		this.onExit = onExit
		this.onNotesChange = onNotesChange
		this.options = { tonic: 0, scale: "Major", octave: 4, octaves: 1, length: 3 }
		this.timeouts = []
		this.bar = DomHelper.createDivWithClass("modeBar")
		this.status = createText("span", "", "modeStatus")
		this.streakText = createText("b", "")
		this.bar.append(
			this.status,
			this.streakText,
			createButton("Listen again", () => this.playSequence()),
			createButton("Show notes", () => this.reveal()),
			createButton("Options", () => this.showStart())
		)
	}
	showStart() {
		this.stop()
		const { options } = this
		this.screen = new Screen("Pitch practice", { onClose: this.onExit })
		const addSelect = (label, values, key, parse = value => value) =>
			this.screen.add(
				createSelect(
					label,
					values,
					options[key],
					value => (options[key] = parse(value))
				)
			)
		this.screen.add(
			createText("p", "Listen to the notes and repeat them on the piano. You always start with the note that is marked.")
		)
		addSelect(
			"Key",
			TONICS.map((text, value) => ({ text, value })),
			"tonic",
			parseInt
		)
		addSelect("Scale", Object.keys(SCALES), "scale")
		addSelect("Lowest octave", [2, 3, 4, 5], "octave", parseInt)
		addSelect("Octaves", [1, 2, 3], "octaves", parseInt)
		addSelect("Number of notes", [2, 3, 4, 5, 6, 7, 8], "length", parseInt)
		this.screen.add(createButton("Start", () => this.start(), "primary"))
		this.screen.open()
	}
	async start() {
		this.screen.hide()
		const player = getPlayer()
		player.setMode(MODE_PITCH)
		this.isActive = true
		this.streak = 0
		this.removeListener = player.addInputListener({
			onNoteOn: noteNumber => this.onNoteOn(noteNumber)
		})
		document.body.appendChild(this.bar)
		const { tonic, scale, octave, octaves } = this.options
		const lowest = (octave + 1) * 12 + tonic - 21
		this.notes = getScaleNotes(tonic, scale, lowest, Math.min(87, lowest + octaves * 12))
		this.onNotesChange({ min: this.notes[0], max: this.notes[this.notes.length - 1] })
		await player.prepareInput()
		if (this.isActive) this.startRound()
	}
	startRound() {
		this.sequence = createSequence(this.notes, this.options.length)
		this.playSequence()
	}
	playSequence() {
		this.clearTimeouts()
		this.position = 0
		this.isListening = false
		this.setStatus("Listen")
		getPlayer().stopSounds()
		this.sequence.forEach((noteNumber, index) =>
			getPlayer().playSingleNote(noteNumber, 0.1 + index * NOTE_LENGTH, NOTE_LENGTH)
		)
		this.timeouts.push(
			window.setTimeout(() => {
				this.isListening = true
				this.setStatus(`Your turn: start with ${this.getName(this.sequence[0])}`)
			}, (0.1 + this.sequence.length * NOTE_LENGTH) * 1000)
		)
	}
	onNoteOn(noteNumber) {
		if (!this.isListening) return
		if (noteNumber != this.sequence[this.position]) {
			this.streak = 0
			this.isListening = false
			this.setStatus("Not quite. Listen again")
			this.timeouts.push(
				window.setTimeout(() => this.playSequence(), PAUSE_BETWEEN_ROUNDS)
			)
			return
		}
		this.position++
		if (this.position < this.sequence.length) {
			this.setStatus(`${this.position} of ${this.sequence.length} correct`)
			return
		}
		this.streak++
		this.isListening = false
		this.setStatus("Correct!")
		this.timeouts.push(
			window.setTimeout(() => this.startRound(), PAUSE_BETWEEN_ROUNDS)
		)
	}
	reveal() {
		this.streak = 0
		this.setStatus(this.sequence.map(note => this.getName(note)).join("  "))
	}
	getName(noteNumber) {
		const midiNote = noteNumber + 21
		return getNoteName(midiNote, "Sharps") + spellNote(midiNote, 2).octave
	}
	setStatus(text) {
		this.status.textContent = text
		this.streakText.textContent = "Streak " + this.streak
	}
	clearTimeouts() {
		this.timeouts.forEach(timeout => window.clearTimeout(timeout))
		this.timeouts = []
	}
	stop() {
		if (!this.isActive) return
		this.isActive = false
		this.clearTimeouts()
		getPlayer().stopSounds()
		this.removeListener()
		this.bar.remove()
	}
}
