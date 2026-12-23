import { groupByOnset } from "./Chords.js"

const MIDDLE_C = 60
const MAX_HAND_SPAN = 16

/**
 * Sets note.hand to "right" or "left" for all notes of a song. Tracks belong to one hand, unless the
 * whole piece is in a single track.
 */
export const assignHands = song => {
	const tracks = song.activeTracks.filter(track => track.notes[0].channel != 9)
	if (tracks.length == 1) {
		splitTrack(tracks[0].notes)
		return
	}
	const pitches = tracks.map(track => getAveragePitch(track.notes))
	tracks.forEach((track, index) => {
		let isRight = pitches[index] >= MIDDLE_C
		if (tracks.length == 2) {
			isRight =
				pitches[index] == pitches[1 - index]
					? index == 0
					: pitches[index] > pitches[1 - index]
		}
		const name = (track.name || "").toLowerCase()
		if (/\bleft\b|links/.test(name)) isRight = false
		if (/\bright\b|rechts/.test(name)) isRight = true
		track.notes.forEach(note => (note.hand = isRight ? "right" : "left"))
	})
}

const getAveragePitch = notes =>
	notes.reduce((sum, note) => sum + note.midiNoteNumber, 0) / notes.length

function splitTrack(notes) {
	groupByOnset(notes).forEach(group => {
		const sorted = group.slice(0).sort((a, b) => a.midiNoteNumber - b.midiNoteNumber)
		const lowest = sorted[0].midiNoteNumber
		const highest = sorted[sorted.length - 1].midiNoteNumber
		let split = MIDDLE_C
		if (highest - lowest <= MAX_HAND_SPAN) {
			//One hand can play everything
			split = (lowest + highest) / 2 >= MIDDLE_C ? lowest : highest + 1
		}
		group.forEach(
			note => (note.hand = note.midiNoteNumber >= split ? "right" : "left")
		)
	})
}
