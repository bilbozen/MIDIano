import { computeTemporalData } from "./player/Timing.js"
import { CONST } from "./data/CONST.js"

const TICKS_PER_BEAT = 480
const DEFAULT_VELOCITY = 80
const STEPS = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
const TEMPO_BEAT_UNITS = { whole: 4, half: 2, quarter: 1, eighth: 0.5, "16th": 0.25 }

/**
 * Reads MusicXML (.musicxml / .xml) and compressed MusicXML (.mxl) files and turns them into the same
 * structure the MidiLoader creates. Every staff becomes its own track.
 */
export class MusicXmlLoader {
	static async parse(arrayBuffer) {
		const bytes = new Uint8Array(arrayBuffer)
		const text = isZip(bytes)
			? await getScoreFromArchive(bytes)
			: decodeText(bytes)
		return parseScore(parseXml(text))
	}
	static isMusicXml(arrayBuffer) {
		const bytes = new Uint8Array(arrayBuffer)
		return isZip(bytes) || decodeText(bytes.slice(0, 400)).trim().startsWith("<")
	}
}

function decodeText(bytes) {
	const isUtf16 =
		(bytes[0] == 0xff && bytes[1] == 0xfe) ||
		(bytes[0] == 0xfe && bytes[1] == 0xff)
	return new TextDecoder(
		isUtf16 ? (bytes[0] == 0xff ? "utf-16le" : "utf-16be") : "utf-8"
	).decode(bytes)
}

function parseXml(text) {
	const xml = new DOMParser().parseFromString(text, "application/xml")
	if (xml.querySelector("parsererror")) {
		throw new Error("Not a valid MusicXML file")
	}
	return xml
}

/********* ZIP *********/
function isZip(bytes) {
	return bytes[0] == 0x50 && bytes[1] == 0x4b
}

async function getScoreFromArchive(bytes) {
	const files = getArchiveEntries(bytes)
	let path
	if (files["META-INF/container.xml"]) {
		const container = parseXml(
			decodeText(await files["META-INF/container.xml"]())
		)
		const rootFile = container.querySelector("rootfile")
		path = rootFile && rootFile.getAttribute("full-path")
	}
	if (!files[path]) {
		path = Object.keys(files).find(
			name => /\.(musicxml|xml)$/i.test(name) && !name.startsWith("META-INF")
		)
	}
	if (!path) throw new Error("No score found in the .mxl file")
	return decodeText(await files[path]())
}

function getArchiveEntries(bytes) {
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
	let end = bytes.length - 22
	while (end >= 0 && view.getUint32(end, true) != 0x06054b50) end--
	if (end < 0) throw new Error("Damaged .mxl file")

	const files = {}
	let pos = view.getUint32(end + 16, true)
	for (let i = 0; i < view.getUint16(end + 10, true); i++) {
		const method = view.getUint16(pos + 10, true)
		const size = view.getUint32(pos + 20, true)
		const nameLength = view.getUint16(pos + 28, true)
		const extraLength = view.getUint16(pos + 30, true)
		const commentLength = view.getUint16(pos + 32, true)
		const offset = view.getUint32(pos + 42, true)
		const name = decodeText(bytes.slice(pos + 46, pos + 46 + nameLength))
		files[name] = () => {
			const start =
				offset +
				30 +
				view.getUint16(offset + 26, true) +
				view.getUint16(offset + 28, true)
			const data = bytes.slice(start, start + size)
			return method == 0 ? data : inflate(data)
		}
		pos += 46 + nameLength + extraLength + commentLength
	}
	return files
}

async function inflate(data) {
	if (!window.DecompressionStream) {
		throw new Error(
			"This browser can't open compressed .mxl files. Please use an uncompressed .musicxml file."
		)
	}
	const stream = new Blob([data])
		.stream()
		.pipeThrough(new DecompressionStream("deflate-raw"))
	return new Uint8Array(await new Response(stream).arrayBuffer())
}

/********* SCORE *********/
const getChild = (element, name) =>
	Array.from(element.children).find(child => child.tagName == name)
const getText = (element, name) => {
	const child = getChild(element, name)
	return child ? child.textContent.trim() : null
}
const getNumber = (element, name, fallback) => {
	const value = parseFloat(getText(element, name))
	return isNaN(value) ? fallback : value
}

function parseScore(xml) {
	if (xml.documentElement.tagName != "score-partwise") {
		throw new Error("Only partwise MusicXML files are supported")
	}
	const globalEvents = []
	const tracks = []
	Array.from(xml.documentElement.children)
		.filter(element => element.tagName == "part")
		.forEach((part, partIndex) => {
			tracks.push(...parsePart(xml, part, partIndex, globalEvents))
		})

	const midiTracks = [globalEvents, ...tracks].map(toDeltaTimes)
	const midiData = {
		header: { format: 1, numTracks: midiTracks.length, ticksPerBeat: TICKS_PER_BEAT },
		tracks: midiTracks
	}
	return { ...midiData, temporalData: computeTemporalData(midiData) }
}

function toDeltaTimes(events) {
	const order = { noteOff: 0, noteOn: 2 }
	const getOrder = event => (order.hasOwnProperty(event.type) ? order[event.type] : 1)
	events.sort((a, b) => a.tick - b.tick || getOrder(a) - getOrder(b))
	let lastTick = 0
	return events.map(event => {
		event.deltaTime = event.tick - lastTick
		lastTick = event.tick
		return event
	})
}

function parsePart(xml, part, partIndex, globalEvents) {
	const { name, program, isPercussion } = getPartInfo(xml, part, partIndex)
	const channel = isPercussion ? 9 : partIndex % 9
	const staves = {}
	const getStaff = number => {
		if (!staves[number]) staves[number] = { events: [], tiedNotes: {} }
		return staves[number]
	}

	const state = { divisions: 1, transpose: 0, velocity: DEFAULT_VELOCITY }
	const measures = Array.from(part.children).filter(
		element => element.tagName == "measure"
	)
	const starts = []
	let tick = 0
	getPlayOrder(measures).forEach(measureIndex => {
		starts.push(tick)
		tick += parseMeasure(
			measures[measureIndex],
			tick,
			state,
			getStaff,
			channel,
			partIndex == 0 ? globalEvents : null
		)
	})

	return Object.keys(staves)
		.sort()
		.map((staffNumber, index, all) => {
			let label = name
			if (all.length == 2) label += index == 0 ? " (right hand)" : " (left hand)"
			return [
				{ type: "trackName", text: label, tick: 0, meta: true },
				{ type: "programChange", programNumber: program, channel, tick: 0 },
				...staves[staffNumber].events
			]
		})
}

function getPartInfo(xml, part, partIndex) {
	const scorePart = Array.from(xml.querySelectorAll("score-part")).find(
		element => element.getAttribute("id") == part.getAttribute("id")
	)
	const query = selector => {
		const element = scorePart && scorePart.querySelector(selector)
		return element ? element.textContent.trim() : null
	}
	const program = parseInt(query("midi-program")) - 1
	return {
		name: query("part-name") || "Part " + (partIndex + 1),
		program: CONST.INSTRUMENTS.BY_ID[program] ? program : 0,
		isPercussion: query("midi-channel") == "10"
	}
}

/**
 * Resolves simple repeats and first/second endings.
 */
function getPlayOrder(measures) {
	const order = []
	let repeatStart = 0
	let pass = 1
	let endings = null
	let index = 0
	while (index < measures.length && order.length < 5000) {
		const barlines = Array.from(measures[index].children).filter(
			element => element.tagName == "barline"
		)
		const repeats = barlines.map(bar => getChild(bar, "repeat")).filter(Boolean)
		const endingStart = barlines
			.map(bar => getChild(bar, "ending"))
			.filter(Boolean)
		if (
			repeats.some(repeat => repeat.getAttribute("direction") == "forward") &&
			repeatStart != index
		) {
			repeatStart = index
			pass = 1
		}
		const start = endingStart.find(
			ending => ending.getAttribute("type") == "start"
		)
		if (start) {
			endings = start
				.getAttribute("number")
				.split(/[ ,]+/)
				.map(number => parseInt(number))
		}
		const isSkipped = endings && !endings.includes(pass)
		if (!isSkipped) order.push(index)

		const isEndingOver = endingStart.some(ending =>
			["stop", "discontinue"].includes(ending.getAttribute("type"))
		)
		const backward = repeats.find(
			repeat => repeat.getAttribute("direction") == "backward"
		)
		if (isEndingOver) endings = null
		if (backward && !isSkipped) {
			const times = parseInt(backward.getAttribute("times")) || 2
			if (pass < times) {
				pass++
				index = repeatStart
				continue
			}
			repeatStart = index + 1
			pass = 1
		}
		index++
	}
	return order
}

function parseMeasure(measure, startTick, state, getStaff, channel, globalEvents) {
	const toTicks = duration =>
		Math.round((duration / state.divisions) * TICKS_PER_BEAT)
	let position = 0
	let length = 0
	let lastNoteStart = 0

	Array.from(measure.children).forEach(element => {
		const tick = startTick + position
		switch (element.tagName) {
			case "attributes":
				parseAttributes(element, tick, state, globalEvents)
				break
			case "direction":
			case "sound":
				parseDirection(element, tick, state, getStaff, channel, globalEvents)
				break
			case "backup":
				position = Math.max(0, position - toTicks(getNumber(element, "duration", 0)))
				break
			case "forward":
				position += toTicks(getNumber(element, "duration", 0))
				break
			case "note": {
				if (getChild(element, "grace") || getChild(element, "cue")) break
				const duration = toTicks(getNumber(element, "duration", 0))
				const isChord = !!getChild(element, "chord")
				const start = isChord ? lastNoteStart : position
				lastNoteStart = start
				addNote(
					element,
					startTick + start,
					startTick + start + duration,
					state,
					getStaff(getNumber(element, "staff", 1)),
					channel
				)
				if (!isChord) position += duration
				break
			}
		}
		length = Math.max(length, position)
	})
	return length
}

function parseAttributes(element, tick, state, globalEvents) {
	state.divisions = getNumber(element, "divisions", state.divisions)
	const transpose = getChild(element, "transpose")
	if (transpose) {
		state.transpose =
			getNumber(transpose, "chromatic", 0) +
			12 * getNumber(transpose, "octave-change", 0)
	}
	if (!globalEvents) return
	const key = getChild(element, "key")
	if (key) {
		globalEvents.push({
			type: "keySignature",
			key: getNumber(key, "fifths", 0),
			scale: getText(key, "mode") == "minor" ? 1 : 0,
			tick
		})
	}
	const time = getChild(element, "time")
	if (time && getText(time, "beats")) {
		globalEvents.push({
			type: "timeSignature",
			numerator: getText(time, "beats")
				.split("+")
				.reduce((sum, beats) => sum + parseInt(beats), 0),
			denominator: getNumber(time, "beat-type", 4),
			tick
		})
	}
}

function parseDirection(element, tick, state, getStaff, channel, globalEvents) {
	const sound = element.tagName == "sound" ? element : getChild(element, "sound")
	const dynamics = sound && parseFloat(sound.getAttribute("dynamics"))
	if (dynamics) {
		state.velocity = Math.max(1, Math.min(127, Math.round(dynamics * 0.9)))
	}
	const pedal = element.querySelector("pedal")
	if (pedal) {
		const type = pedal.getAttribute("type")
		const addPedal = value =>
			getStaff(getNumber(element, "staff", 1)).events.push({
				type: "controller",
				controllerType: 64,
				value,
				channel,
				tick
			})
		if (type == "stop" || type == "change") addPedal(0)
		if (type == "start" || type == "change") addPedal(127)
	}
	if (!globalEvents) return
	const bpm = getTempo(element, sound)
	if (bpm) {
		globalEvents.push({
			type: "setTempo",
			microsecondsPerBeat: 60000000 / bpm,
			tick
		})
	}
}

function getTempo(element, sound) {
	if (sound && parseFloat(sound.getAttribute("tempo"))) {
		return parseFloat(sound.getAttribute("tempo"))
	}
	const metronome = element.querySelector("metronome")
	if (metronome) {
		const unit = TEMPO_BEAT_UNITS[getText(metronome, "beat-unit")] || 1
		const dots = getChild(metronome, "beat-unit-dot") ? 1.5 : 1
		return getNumber(metronome, "per-minute", 0) * unit * dots
	}
	return 0
}

function addNote(element, start, end, state, staff, channel) {
	const pitch = getChild(element, "pitch")
	if (!pitch || end <= start) return
	const midiNoteNumber =
		12 * (getNumber(pitch, "octave", 4) + 1) +
		STEPS[getText(pitch, "step")] +
		getNumber(pitch, "alter", 0) +
		state.transpose
	const ties = Array.from(element.children)
		.filter(child => child.tagName == "tie")
		.map(tie => tie.getAttribute("type"))

	const tiedNote = staff.tiedNotes[midiNoteNumber]
	if (ties.includes("stop") && tiedNote && tiedNote.tick == start) {
		tiedNote.tick = end
		if (!ties.includes("start")) delete staff.tiedNotes[midiNoteNumber]
		return
	}
	const note = { channel, midiNoteNumber, noteNumber: midiNoteNumber - 21 }
	const fingering = parseInt(
		(element.querySelector("technical > fingering") || {}).textContent
	)
	const noteOff = { ...note, type: "noteOff", velocity: 0, tick: end }
	staff.events.push(
		{
			...note,
			type: "noteOn",
			velocity: state.velocity,
			tick: start,
			...(fingering >= 1 && fingering <= 5 ? { finger: fingering } : {})
		},
		noteOff
	)
	if (ties.includes("start")) staff.tiedNotes[midiNoteNumber] = noteOff
}
