//Run with: node --test tests/*.mjs
import assert from "node:assert/strict"
import fs from "node:fs"
import path from "node:path"
import { test } from "node:test"

import { MidiLoader } from "../js/MidiLoader.js"
import { createMidiFile } from "../js/MidiWriter.js"
import { Scoring } from "../js/modes/Scoring.js"
import { computeTemporalData } from "../js/player/Timing.js"
import { createNotation } from "../js/sheet/Notation.js"
import { Song } from "../js/Song.js"
import { getChordName } from "../js/theory/Chords.js"
import { suggestFingerings } from "../js/theory/Fingering.js"
import { assignHands } from "../js/theory/Hands.js"
import { estimateKey, getNoteName, transposeKey } from "../js/theory/Keys.js"

const root = path.join(import.meta.dirname, "..")

const createSong = (notes, meta = [], ticksPerBeat = 480) => {
	const events = [...meta]
	notes.forEach(([midiNoteNumber, start, length]) => {
		const note = { channel: 0, midiNoteNumber, noteNumber: midiNoteNumber - 21, velocity: 80 }
		events.push({ ...note, type: "noteOn", tick: start })
		events.push({ ...note, type: "noteOff", tick: start + length })
	})
	const order = event => (event.type == "noteOn" ? 1 : 0)
	events.sort((a, b) => a.tick - b.tick || order(a) - order(b))
	let last = 0
	events.forEach(event => {
		event.deltaTime = event.tick - last
		last = event.tick
	})
	const midi = { header: { ticksPerBeat }, tracks: [events] }
	const song = new Song({ ...midi, temporalData: computeTemporalData(midi) }, "test")
	assignHands(song)
	return song
}
const loadMozart = () => {
	const file = fs.readFileSync(path.join(root, "mz_331_3.mid"))
	const song = new Song(
		MidiLoader.parse(new Uint8Array(file).buffer),
		"mz_331_3.mid"
	)
	assignHands(song)
	return song
}

test("tempo changes only affect what comes after them", () => {
	const song = createSong(
		[
			[60, 0, 480],
			[60, 480, 480],
			[60, 960, 480]
		],
		[
			{ type: "setTempo", microsecondsPerBeat: 500000, tick: 0 },
			{ type: "setTempo", microsecondsPerBeat: 1000000, tick: 480 }
		]
	)
	assert.deepEqual(
		song.getNoteSequence().map(note => note.timestamp),
		[0, 500, 1500]
	)
})

test("time signature changes start new measures", () => {
	const song = createSong(
		[[60, 0, 480 * 10]],
		[
			{ type: "timeSignature", numerator: 3, denominator: 4, tick: 0 },
			{ type: "timeSignature", numerator: 4, denominator: 4, tick: 480 * 6 }
		]
	)
	assert.deepEqual(
		song.getMeasures().map(measure => measure.startTick / 480),
		[0, 3, 6]
	)
	assert.equal(song.getMeasureIndexAt(1.5), 1)
})

test("recordings survive writing and reading", () => {
	const data = createMidiFile([
		{ noteNumber: 39, velocity: 90, start: 0, end: 500 },
		{ noteNumber: 43, velocity: 70, start: 1000, end: 4000 }
	])
	const notes = new Song(MidiLoader.parse(data), "recording").getNoteSequence()
	assert.deepEqual(
		notes.map(note => [note.noteNumber, note.velocity, Math.round(note.timestamp), Math.round(note.duration)]),
		[
			[39, 90, 0, 500],
			[43, 70, 1000, 3000]
		]
	)
})

test("chord names", () => {
	assert.equal(getChordName([60, 64, 67], "Sharps"), "C")
	assert.equal(getChordName([57, 60, 64], "Sharps"), "Am")
	assert.equal(getChordName([64, 67, 72], "Sharps"), "C/E")
	assert.equal(getChordName([55, 59, 62, 65], "Sharps"), "G7")
	assert.equal(getChordName([60, 67], "Sharps"), "C5")
	assert.equal(getChordName([60, 61, 62], "Sharps"), null)
})

test("keys and note names", () => {
	assert.equal(getNoteName(70, "Sharps"), "A#")
	assert.equal(getNoteName(70, "Flats"), "Bb")
	assert.equal(getNoteName(66, "Song key", 1), "F#")
	assert.equal(transposeKey(0, 2), 2)
	assert.equal(transposeKey(0, -1), 5)
	const gMajor = [55, 57, 59, 60, 62, 64, 66, 67, 55, 62, 59].map(note => ({
		noteNumber: note - 21,
		duration: 500
	}))
	assert.equal(estimateKey(gMajor).key, 1)
})

test("scale fingering uses the thumb under technique", () => {
	const song = createSong(
		[60, 62, 64, 65, 67, 69, 71, 72].map((note, i) => [note, i * 240, 240])
	)
	suggestFingerings(song)
	const fingers = song.getNoteSequence().map(note => note.suggestedFinger)
	assert.deepEqual(fingers, [1, 2, 3, 1, 2, 3, 4, 5])
})

test("every measure of the notation is completely filled", () => {
	const triplets = createSong([
		[60, 0, 160],
		[62, 160, 160],
		[64, 320, 160],
		[65, 480, 960],
		[67, 1680, 1440]
	])
	;[triplets, loadMozart()].forEach(song => {
		createNotation(song, () => true).forEach(({ staves, length, measure }) =>
			Object.values(staves).forEach(entries => {
				const sum = entries.reduce((total, entry) => total + entry.duration, 0)
				assert.ok(
					Math.abs(sum - length) < 0.01,
					`measure ${measure.index}: ${sum} instead of ${length}`
				)
			})
		)
	})
	const first = createNotation(triplets, () => true)[0].staves.treble
	assert.deepEqual(
		first.slice(0, 3).map(entry => [entry.noteDuration, entry.tuplet]),
		[
			["8", 0],
			["8", 0],
			["8", 0]
		]
	)
})

test("transposing moves notes and key", () => {
	const song = loadMozart()
	const before = song.getNoteSequence().map(note => note.noteNumber)
	song.setTranspose(2)
	assert.deepEqual(
		song.getNoteSequence().map(note => note.noteNumber),
		before.map(note => note + 2)
	)
	song.setTranspose(0)
	assert.deepEqual(
		song.getNoteSequence().map(note => note.noteNumber),
		before
	)
})

test("scoring", () => {
	const notes = [0, 1000, 2000, 3000].map(timestamp => ({
		noteNumber: 40,
		timestamp
	}))
	const scoring = new Scoring(notes, 1)
	assert.equal(scoring.onNotePlayed(40, 10), "perfect")
	assert.equal(scoring.onNotePlayed(40, 1100), "good")
	assert.equal(scoring.onNotePlayed(41, 1500), "wrong")
	assert.equal(scoring.onNotePlayed(40, 1800), "okay")
	scoring.update(Infinity)
	assert.equal(scoring.counts.missed, 1)
	assert.equal(scoring.getPercent(), 50)

	const perfect = new Scoring(notes, 0.5)
	notes.forEach(note => perfect.onNotePlayed(40, note.timestamp + 20))
	assert.equal(perfect.getPercent(), 100)
})

test("the offline file list is complete", () => {
	const list = JSON.parse(
		fs.readFileSync(path.join(root, "js/data/appFiles.json"))
	)
	list
		.filter(file => !file.endsWith("/"))
		.forEach(file => assert.ok(fs.existsSync(path.join(root, file)), file))

	const unused = ["js/jquery-3.3.1.js", "js/data/appFiles.json"]
	const missing = fs
		.readdirSync(path.join(root, "js"), { recursive: true })
		.map(file => "js/" + file.replaceAll("\\", "/"))
		.filter(file => /\.(js|json)$/.test(file) && !unused.includes(file))
		.filter(file => !list.includes("./" + file))
	assert.deepEqual(missing, [])
})
