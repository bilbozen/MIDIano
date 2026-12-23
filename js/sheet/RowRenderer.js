import { getChordName, groupByOnset } from "../theory/Chords.js"
import { getFinger } from "../theory/FingeringStore.js"
import { getNoteName, MAJOR_KEYS } from "../theory/Keys.js"

const TREBLE_Y = 30
const BASS_Y = 125
export const ROW_HEIGHT = 250
const LEFT_MARGIN = 20
const RIGHT_MARGIN = 6

const NOTE_WIDTH = 24
const MIN_MEASURE_WIDTH = 90

/**
 * Estimates how much room a measure needs, so that rows can be filled without drawing them.
 */
export const getMeasureWidth = notatedMeasure => {
	const starts = new Set()
	let accidentals = 0
	Object.values(notatedMeasure.staves).forEach(entries =>
		entries.forEach(entry => {
			starts.add(entry.start)
			if (!entry.isRest) {
				accidentals += entry.keys.filter(key => key.accidental).length / 4
			}
		})
	)
	return Math.max(
		MIN_MEASURE_WIDTH,
		30 + starts.size * NOTE_WIDTH + accidentals * 5
	)
}

/**
 * Space for the clef, key and time signature at the start of a row
 */
export const getRowPrefixWidth = key => 65 + Math.abs(key) * 11

/**
 * Draws one row of sheet music into the container.
 *
 * @returns {Object} { anchors: [{ ms, x }], notes: [{ start, end, element }], measures: [{ x, width }] }
 */
export const renderRow = (VF, container, row, options) => {
	const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG)
	renderer.resize(options.width, ROW_HEIGHT)
	const context = renderer.getContext()

	const available =
		options.width - LEFT_MARGIN - RIGHT_MARGIN - getRowPrefixWidth(row[0].key)
	const natural = row.reduce((sum, item) => sum + getMeasureWidth(item), 0)
	//The last row of a song is not stretched over the whole width
	const stretch = options.isLastRow
		? Math.min(1.3, available / natural)
		: available / natural

	const result = { anchors: [], notes: [], measures: [] }
	const lastNotes = { treble: null, bass: null }
	let x = LEFT_MARGIN
	row.forEach((item, index) => {
		const isFirst = index == 0
		const previous = isFirst ? options.previousMeasure : row[index - 1]
		const width =
			getMeasureWidth(item) * stretch +
			(isFirst ? getRowPrefixWidth(item.key) : 0)
		const staves = createStaves(VF, item, previous, x, width, isFirst, options)
		drawStaves(VF, context, staves, isFirst)
		drawMeasure(VF, context, item, staves, x + width, lastNotes, result, options)
		result.measures.push({ x, width, measure: item.measure })
		x += width
	})
	result.anchors.sort((a, b) => a.ms - b.ms)
	return result
}

function createStaves(VF, item, previous, x, width, isFirst, options) {
	const { numerator, denominator, index } = item.measure
	const isNewSignature =
		!previous ||
		previous.measure.numerator != numerator ||
		previous.measure.denominator != denominator
	const staves = {
		treble: new VF.Stave(x, TREBLE_Y, width),
		bass: new VF.Stave(x, BASS_Y, width)
	}
	Object.keys(staves).forEach(clef => {
		const stave = staves[clef]
		if (isFirst) stave.addClef(clef)
		if (isFirst) {
			stave.addKeySignature(MAJOR_KEYS[item.key])
		} else if (previous && previous.key != item.key) {
			stave.addKeySignature(MAJOR_KEYS[item.key], MAJOR_KEYS[previous.key])
		}
		if (isNewSignature) stave.addTimeSignature(numerator + "/" + denominator)
	})
	if (
		options.measureNumbers == "Every measure" ||
		(options.measureNumbers == "Every row" && isFirst)
	) {
		staves.treble.setMeasure(index + 1)
	}
	const start = Math.max(
		staves.treble.getNoteStartX(),
		staves.bass.getNoteStartX()
	)
	staves.treble.setNoteStartX(start)
	staves.bass.setNoteStartX(start)
	return staves
}

function drawStaves(VF, context, staves, isFirst) {
	const { treble, bass } = staves
	treble.setContext(context).draw()
	bass.setContext(context).draw()
	const connect = type =>
		new VF.StaveConnector(treble, bass)
			.setType(type)
			.setContext(context)
			.draw()
	if (isFirst) {
		connect(VF.StaveConnector.type.BRACE)
		connect(VF.StaveConnector.type.SINGLE_LEFT)
	}
	connect(VF.StaveConnector.type.SINGLE_RIGHT)
}

function drawMeasure(VF, context, item, staves, endX, lastNotes, result, options) {
	const voices = {}
	const beams = []
	const tuplets = []
	const drawn = []
	Object.keys(staves).forEach(clef => {
		const entries = item.staves[clef]
		const staveNotes = entries.map(entry => createNote(VF, entry, clef, item, options))
		entries.forEach((entry, i) => drawn.push({ entry, clef, note: staveNotes[i] }))
		tuplets.push(...createTuplets(VF, entries, staveNotes))
		const voice = new VF.Voice({
			num_beats: item.measure.numerator,
			beat_value: item.measure.denominator
		}).setStrict(false)
		voice.addTickables(staveNotes)
		VF.Accidental.applyAccidentals([voice], MAJOR_KEYS[item.key])
		beams.push(...createBeams(VF, entries, staveNotes, item.measure))
		voices[clef] = voice
	})

	const formatter = new VF.Formatter()
	formatter.joinVoices([voices.treble])
	formatter.joinVoices([voices.bass])
	const start = staves.treble.getNoteStartX()
	formatter.format(
		[voices.treble, voices.bass],
		Math.max(20, endX - start - 22)
	)
	Object.keys(staves).forEach(clef => voices[clef].draw(context, staves[clef]))
	beams.forEach(beam => beam.setContext(context).draw())
	tuplets.forEach(tuplet => tuplet.setContext(context).draw())

	drawn.forEach(({ entry, clef, note }) => {
		drawTie(VF, context, entry, note, clef, lastNotes)
		if (entry.isMeasureRest) return
		result.anchors.push({ ms: entry.ms, x: note.getAbsoluteX() })
		if (!entry.isRest) {
			result.notes.push({
				start: Math.min(...entry.notes.map(n => n.timestamp)),
				end: Math.max(...entry.notes.map(n => n.offTime)),
				notes: entry.notes,
				element: note.getSVGElement()
			})
		}
	})
	//Lets the cursor move evenly through measures that start or end with a rest
	result.anchors.push(
		{ ms: item.measure.start, x: start },
		{ ms: item.measure.end - 0.01, x: endX }
	)
	if (options.showChords) drawChordNames(context, item, result.anchors, options)
}

function createNote(VF, entry, clef, item, options) {
	if (entry.isRest) {
		const note = new VF.StaveNote({
			clef,
			keys: [clef == "treble" ? "b/4" : "d/3"],
			duration: entry.noteDuration + "r",
			dots: entry.dots,
			align_center: entry.isMeasureRest
		})
		if (entry.dots) VF.Dot.buildAndAttach([note], { all: true })
		return note
	}
	const note = new VF.StaveNote({
		clef,
		keys: entry.keys.map(
			key => key.letter.toLowerCase() + key.accidental + "/" + key.octave
		),
		duration: entry.noteDuration,
		dots: entry.dots,
		auto_stem: true
	})
	if (entry.dots) VF.Dot.buildAndAttach([note], { all: true })
	if (!entry.isTied) addAnnotations(VF, note, entry, clef, item, options)
	return note
}

function addAnnotations(VF, note, entry, clef, item, options) {
	const position =
		clef == "treble"
			? VF.Annotation.VerticalJustify.TOP
			: VF.Annotation.VerticalJustify.BOTTOM
	const addText = (text, size) =>
		note.addModifier(
			new VF.Annotation(String(text))
				.setFont("sans-serif", size)
				.setVerticalJustification(position)
		)
	//Annotations are stacked away from the staff, so the order depends on the side
	const notes = clef == "treble" ? entry.notes : entry.notes.slice(0).reverse()
	if (options.showFingering) {
		notes.forEach(n => getFinger(n) && addText(getFinger(n), 9))
	}
	if (options.showNoteNames) {
		notes.forEach(n =>
			addText(getNoteName(n.noteNumber + 21, options.noteNameMode, item.key), 8)
		)
	}
}

function createTuplets(VF, entries, staveNotes) {
	const groups = {}
	entries.forEach((entry, index) => {
		if (entry.tuplet === undefined) return
		if (!groups[entry.tuplet]) groups[entry.tuplet] = []
		groups[entry.tuplet].push(staveNotes[index])
	})
	return Object.values(groups).map(
		notes => new VF.Tuplet(notes, { num_notes: 3, notes_occupied: 2 })
	)
}

/**
 * Beams the notes of each beat. In 6/8, 9/8 and 12/8 a beat has three eighth notes.
 */
function createBeams(VF, entries, staveNotes, measure) {
	const isCompound = measure.denominator == 8 && measure.numerator % 3 == 0
	const beatLength = isCompound ? 36 : 24
	const measureStart = entries.length ? entries[0].start : 0
	const beams = []
	let group = []
	let groupBeat = null
	const endGroup = () => {
		if (group.length > 1) beams.push(new VF.Beam(group, true))
		group = []
	}
	entries.forEach((entry, index) => {
		const beat = Math.floor((entry.start - measureStart) / beatLength)
		const canBeam =
			!entry.isRest && ["8", "16", "32"].includes(entry.noteDuration)
		if (!canBeam || beat != groupBeat) endGroup()
		if (canBeam) {
			group.push(staveNotes[index])
			groupBeat = beat
		}
	})
	endGroup()
	return beams
}

function drawTie(VF, context, entry, note, clef, lastNotes) {
	const last = lastNotes[clef]
	const drawTieBetween = (from, to, amount) => {
		const indices = Array.from({ length: amount }, (_, i) => i)
		new VF.StaveTie({
			first_note: from,
			last_note: to,
			first_indices: indices,
			last_indices: indices
		})
			.setContext(context)
			.draw()
	}
	if (!entry.isRest && entry.isTied) {
		drawTieBetween(last, note, entry.keys.length)
	}
	lastNotes[clef] = !entry.isRest && entry.tieToNext ? note : null
}

function drawChordNames(context, item, anchors, options) {
	const notes = []
	Object.values(item.staves).forEach(entries =>
		entries.forEach(entry => {
			if (!entry.isRest && !entry.isTied) notes.push(...entry.notes)
		})
	)
	let lastName = null
	let nextFreeX = 0
	groupByOnset(notes.sort((a, b) => a.timestamp - b.timestamp)).forEach(group => {
		if (group.length < 3) return
		const name = getChordName(
			group.map(note => note.noteNumber + 21),
			options.noteNameMode,
			item.key
		)
		if (!name || name == lastName) return
		const closest = anchors.reduce((best, anchor) =>
			Math.abs(anchor.ms - group[0].timestamp) <
			Math.abs(best.ms - group[0].timestamp)
				? anchor
				: best
		)
		if (closest.x < nextFreeX) return
		lastName = name
		nextFreeX = closest.x + name.length * 8 + 6
		context.save()
		context.setFont("sans-serif", 11, "bold")
		context.fillText(name, closest.x, 18)
		context.restore()
	})
}
