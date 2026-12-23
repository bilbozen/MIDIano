import { getNoteName } from "./Keys.js"

//Intervals above the root. The first matching entry wins for equal scores.
const CHORD_TYPES = [
	["", [0, 4, 7]],
	["m", [0, 3, 7]],
	["7", [0, 4, 7, 10]],
	["maj7", [0, 4, 7, 11]],
	["m7", [0, 3, 7, 10]],
	["dim", [0, 3, 6]],
	["aug", [0, 4, 8]],
	["sus4", [0, 5, 7]],
	["sus2", [0, 2, 7]],
	["m7b5", [0, 3, 6, 10]],
	["dim7", [0, 3, 6, 9]],
	["6", [0, 4, 7, 9]],
	["m6", [0, 3, 7, 9]],
	["add9", [0, 2, 4, 7]],
	["9", [0, 2, 4, 7, 10]],
	["maj9", [0, 2, 4, 7, 11]],
	["m9", [0, 2, 3, 7, 10]],
	//without fifth
	["7", [0, 4, 10]],
	["maj7", [0, 4, 11]],
	["m7", [0, 3, 10]],
	//without third
	["7sus", [0, 7, 10]],
	["5", [0, 7]]
]

const CHORD_WINDOW_MS = 40

/**
 * @param {Number[]} midiNotes
 * @returns {String|null} the chord name or null if the notes don't form a known chord
 */
export const getChordName = (midiNotes, noteNameMode, key) => {
	const sorted = midiNotes.slice(0).sort((a, b) => a - b)
	const pitchClasses = Array.from(new Set(sorted.map(note => note % 12)))
	if (pitchClasses.length < 2) return null
	const bass = sorted[0] % 12

	let best = null
	pitchClasses.forEach(root => {
		const intervals = pitchClasses.map(pc => (pc - root + 12) % 12)
		const typeIndex = CHORD_TYPES.findIndex(
			([, chord]) =>
				chord.length == intervals.length &&
				chord.every(interval => intervals.includes(interval))
		)
		if (typeIndex == -1) return
		const score = typeIndex + (root == bass ? 0 : 10)
		if (!best || score < best.score) {
			best = { score, root, suffix: CHORD_TYPES[typeIndex][0] }
		}
	})
	if (!best) return null
	const name = getNoteName(best.root + 60, noteNameMode, key) + best.suffix
	return best.root == bass
		? name
		: name + "/" + getNoteName(bass + 60, noteNameMode, key)
}

/**
 * Groups notes that start together.
 *
 * @param {Array} notes sorted by timestamp
 */
export const groupByOnset = (notes, windowMs = CHORD_WINDOW_MS) => {
	const groups = []
	notes.forEach(note => {
		const last = groups[groups.length - 1]
		if (last && note.timestamp - last[0].timestamp <= windowMs) {
			last.push(note)
		} else {
			groups.push([note])
		}
	})
	return groups
}

/**
 * Finds all chords in the notes of a track.
 *
 * @returns {Array} [{ timestamp, name, notes }]
 */
export const findChords = (notes, noteNameMode, getKeyAtTick) =>
	groupByOnset(notes)
		.filter(group => group.length > 1)
		.map(group => ({
			timestamp: group[0].timestamp,
			notes: group,
			name: getChordName(
				group.map(note => note.noteNumber + 21),
				noteNameMode,
				getKeyAtTick(group[0].tick)
			)
		}))
		.filter(chord => chord.name)
