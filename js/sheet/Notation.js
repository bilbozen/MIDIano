import { spellNote } from "../theory/Keys.js"

/** Smallest unit of the notation: a quarter note has 24 units */
export const UNITS_PER_QUARTER = 24

//How a quarter note can be divided. "penalty" prevents that sloppy playing ends up as complicated rhythm.
const GRIDS = [
	{ step: 12, penalty: 0, isTuplet: false },
	{ step: 6, penalty: 0.4, isTuplet: false },
	{ step: 8, penalty: 0.6, isTuplet: true },
	{ step: 3, penalty: 1.4, isTuplet: false },
	{ step: 4, penalty: 1.4, isTuplet: true }
]

const DURATIONS = [
	[96, "w", 0],
	[72, "h", 1],
	[48, "h", 0],
	[36, "q", 1],
	[24, "q", 0],
	[18, "8", 1],
	[12, "8", 0],
	[9, "16", 1],
	[6, "16", 0],
	[3, "32", 0]
]

/**
 * Turns the played notes of a song into written notes.
 *
 * @param {Song} song
 * @param {Function} isNoteShown filters the notes
 * @param {Number|null} forcedKey amount of sharps / flats that is used instead of the one of the song
 * @returns {Array} for each measure: { measure, key, staves: { treble: [entry], bass: [entry] } }
 * 	entry: { start, duration, isRest, notes, keys, tieToNext, tuplet, ms, noteDuration, dots }
 */
export const createNotation = (song, isNoteShown, forcedKey = null) => {
	const measures = song.getMeasures()
	const unitTicks = song.temporalData.ticksPerBeat / UNITS_PER_QUARTER
	const notes = song
		.getNoteSequence()
		.filter(note => note.channel != 9 && isNoteShown(note))

	const grids = createGrids(notes, unitTicks, measures)
	const staves = ["treble", "bass"].map(name => {
		const hand = name == "treble" ? "right" : "left"
		return getStaffSpans(
			notes.filter(note => note.hand == hand),
			unitTicks,
			grids
		)
	})

	return measures.map(measure => {
		const key =
			forcedKey === null
				? song.getKeySignatureAtTick(measure.startTick).key
				: forcedKey
		const range = {
			start: Math.round(measure.startTick / unitTicks),
			end: Math.round(measure.endTick / unitTicks)
		}
		const [treble, bass] = staves.map(spans =>
			createEntries(spans, range, grids, measure, key)
		)
		return { measure, key, length: range.end - range.start, staves: { treble, bass } }
	})
}

/**
 * Finds the best grid for every quarter note, counted from the start of each measure.
 */
function createGrids(notes, unitTicks, measures) {
	const beats = {}
	const starts = measures.map(measure =>
		Math.round(measure.startTick / unitTicks)
	)
	const getBeatStart = unit => {
		let low = 0
		let high = starts.length - 1
		while (low < high) {
			const mid = Math.ceil((low + high) / 2)
			if (starts[mid] <= unit) low = mid
			else high = mid - 1
		}
		return (
			starts[low] +
			Math.floor((unit - starts[low]) / UNITS_PER_QUARTER) * UNITS_PER_QUARTER
		)
	}
	notes.forEach(note => {
		const unit = note.tick / unitTicks
		const beat = getBeatStart(unit)
		if (!beats[beat]) beats[beat] = { onsets: [] }
		beats[beat].onsets.push(unit - beat)
	})
	Object.values(beats).forEach(beat => {
		let best = null
		GRIDS.forEach(grid => {
			const error =
				beat.onsets.reduce(
					(sum, onset) =>
						sum + Math.abs(onset - Math.round(onset / grid.step) * grid.step),
					0
				) / beat.onsets.length
			//Different onsets must not end up at the same position
			const collisions =
				new Set(beat.onsets.map(onset => Math.round(onset / 2))).size -
				new Set(beat.onsets.map(onset => Math.round(onset / grid.step))).size
			const cost = error + grid.penalty + Math.max(0, collisions) * 0.8
			if (!best || cost < best.cost) best = { cost, grid }
		})
		beat.grid = best.grid
	})
	const defaultGrid = GRIDS[1]
	const getGrid = beatStart =>
		beats[beatStart] ? beats[beatStart].grid : defaultGrid
	return {
		getBeatStart,
		getGrid,
		quantize: unit => {
			const beat = getBeatStart(Math.max(0, unit))
			const { step } = getGrid(beat)
			return beat + Math.round((Math.max(0, unit) - beat) / step) * step
		}
	}
}

/**
 * Chords with quantized start and end. Every staff has a single voice, so a chord ends when the next starts.
 */
function getStaffSpans(notes, unitTicks, grids) {
	const byStart = {}
	notes.forEach(note => {
		const start = grids.quantize(note.tick / unitTicks)
		if (!byStart[start]) byStart[start] = { start, notes: [], end: 0 }
		const span = byStart[start]
		span.end = Math.max(span.end, grids.quantize(note.offTick / unitTicks))
		if (!span.notes.some(other => other.noteNumber == note.noteNumber)) {
			span.notes.push(note)
		}
	})
	const spans = Object.values(byStart).sort((a, b) => a.start - b.start)
	spans.forEach((span, index) => {
		const beat = grids.getBeatStart(span.start)
		const shortest = grids.getGrid(beat).step
		span.end = Math.max(span.end, span.start + shortest)
		const next = spans[index + 1]
		if (!next) return
		const gap = next.start - span.start
		//Notes that are played slightly detached are written with their full length
		const isAlmostFull =
			(span.end - span.start) / gap >= 0.5 && next.start - span.end <= 12
		if (span.end > next.start || isAlmostFull) span.end = next.start
	})
	return spans
}

function createEntries(spans, range, grids, measure, key) {
	const entries = []
	let position = range.start
	spans
		.filter(span => span.end > range.start && span.start < range.end)
		.forEach(span => {
			const start = Math.max(span.start, range.start)
			const end = Math.min(span.end, range.end)
			if (start > position) {
				entries.push(...splitDuration(position, start, range, grids, true))
			}
			const parts = splitDuration(start, end, range, grids, false)
			parts.forEach((part, index) => {
				part.notes = span.notes
					.slice(0)
					.sort((a, b) => a.noteNumber - b.noteNumber)
				part.keys = part.notes.map(note => spellNote(note.noteNumber + 21, key))
				part.isTied = index > 0 || span.start < start
				part.tieToNext = index < parts.length - 1 || span.end > end
			})
			entries.push(...parts)
			position = end
		})
	if (position < range.end) {
		entries.push(...splitDuration(position, range.end, range, grids, true))
	}
	entries.forEach(entry => {
		const progress =
			(entry.start - range.start) / (range.end - range.start || 1)
		entry.ms = measure.start + (measure.end - measure.start) * progress
	})
	return entries
}

/**
 * Splits a duration into parts that can be written as a single note.
 */
function splitDuration(start, end, range, grids, isRest) {
	const isWholeMeasure = start == range.start && end == range.end
	if (isRest && isWholeMeasure) {
		return [
			{
				start,
				duration: end - start,
				noteDuration: "w",
				dots: 0,
				isRest,
				isMeasureRest: true
			}
		]
	}
	const parts = []
	let position = start
	while (position < end) {
		const beat = grids.getBeatStart(position)
		const beatEnd = Math.min(range.end, beat + UNITS_PER_QUARTER)
		const part = getNextPart(position, end, beat, beatEnd, range, grids)
		parts.push({ start: position, isRest, ...part })
		position += part.duration
	}
	return parts
}

function getNextPart(position, end, beat, beatEnd, range, grids) {
	const isInTuplet = unit => {
		const unitBeat = grids.getBeatStart(unit)
		return unit != unitBeat && grids.getGrid(unitBeat).isTuplet
	}
	//Starts or ends inside of a tuplet
	if (isInTuplet(position) || (end < beatEnd && isInTuplet(end))) {
		const duration = Math.min(end, beatEnd) - position
		const written = findDuration(duration * 1.5)
		return {
			duration: (written[0] * 2) / 3,
			noteDuration: written[1],
			dots: written[2],
			tuplet: beat
		}
	}
	let limit = end
	if (isInTuplet(end)) limit = grids.getBeatStart(end)
	const offset = position - beat
	if (offset != 0) {
		//Only syncopated quarter notes may reach into the next beat
		const isSyncopation = offset == 12 && limit - position == 24
		if (!isSyncopation) limit = Math.min(limit, beatEnd)
	} else if ((position - range.start) % 48 != 0 && limit - position > 48) {
		//Shows the middle of the measure
		limit = position + 24
	}
	const written = findDuration(limit - position)
	return { duration: written[0], noteDuration: written[1], dots: written[2] }
}

const findDuration = units =>
	DURATIONS.find(([length]) => length <= units + 0.001) ||
	//Leftovers of unusual measure lengths
	[units, "32", 0]
