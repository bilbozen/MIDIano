const LETTERS = ["F", "C", "G", "D", "A", "E", "B"]
const ACCIDENTALS = { "-2": "bb", "-1": "b", 0: "", 1: "#", 2: "##" }

export const MAJOR_KEYS = {
	"-7": "Cb",
	"-6": "Gb",
	"-5": "Db",
	"-4": "Ab",
	"-3": "Eb",
	"-2": "Bb",
	"-1": "F",
	0: "C",
	1: "G",
	2: "D",
	3: "A",
	4: "E",
	5: "B",
	6: "F#",
	7: "C#"
}

//How strongly each scale degree is represented in major / minor (Krumhansl-Kessler profiles)
const MAJOR_PROFILE = [
	6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88
]
const MINOR_PROFILE = [
	6.33, 2.68, 3.52, 5.38, 2.6, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17
]

const mod = (value, n) => ((value % n) + n) % n

/**
 * Spells a midi note in the given key.
 *
 * @param {Number} midiNote
 * @param {Number} key  amount of sharps (positive) or flats (negative)
 * @returns {{ letter: String, accidental: String, octave: Number }}
 */
export const spellNote = (midiNote, key) => {
	const pitchClass = mod(midiNote, 12)
	//Position on the circle of fifths (F = -1, C = 0, G = 1...)
	const lowest = key - 3
	const fifths = lowest + mod(pitchClass * 7 - lowest, 12)
	const accidental = Math.floor((fifths + 1) / 7)
	return {
		letter: LETTERS[mod(fifths + 1, 7)],
		accidental: ACCIDENTALS[accidental],
		octave: Math.floor((midiNote - accidental) / 12) - 1
	}
}

/**
 * @param {Number} midiNote
 * @param {String} mode "Sharps", "Flats" or "Song key"
 * @param {Number} key
 */
export const getNoteName = (midiNote, mode, key = 0) => {
	const usedKey = mode == "Sharps" ? 2 : mode == "Flats" ? -2 : key
	const { letter, accidental } = spellNote(midiNote, usedKey)
	return letter + accidental
}

export const transposeKey = (key, semitones) => {
	if (semitones % 12 == 0) return key
	return mod(key + semitones * 7 + 5, 12) - 5
}

/**
 * Finds the most likely key for a list of notes.
 */
export const estimateKey = (notes, transpose = 0) => {
	const weights = new Array(12).fill(0)
	notes.forEach(note => {
		weights[mod(note.noteNumber + 21 - transpose, 12)] += Math.min(
			2000,
			note.duration || 0
		)
	})
	let best = { score: -Infinity, key: 0, isMinor: false }
	for (let tonic = 0; tonic < 12; tonic++) {
		;[MAJOR_PROFILE, MINOR_PROFILE].forEach((profile, index) => {
			const score = correlate(
				weights,
				weights.map((_, pitchClass) => profile[mod(pitchClass - tonic, 12)])
			)
			if (score > best.score) {
				const isMinor = index == 1
				const majorTonic = isMinor ? tonic + 3 : tonic
				best = { score, isMinor, key: mod(majorTonic * 7 + 5, 12) - 5 }
			}
		})
	}
	return { key: best.key, isMinor: best.isMinor }
}

function correlate(a, b) {
	const mean = list => list.reduce((sum, value) => sum + value, 0) / list.length
	const meanA = mean(a)
	const meanB = mean(b)
	let top = 0
	let sumA = 0
	let sumB = 0
	a.forEach((value, i) => {
		top += (value - meanA) * (b[i] - meanB)
		sumA += (value - meanA) ** 2
		sumB += (b[i] - meanB) ** 2
	})
	return sumA && sumB ? top / Math.sqrt(sumA * sumB) : 0
}
