const TICKS_PER_BEAT = 480
//At 120 BPM a beat takes 500ms
const TICKS_PER_MS = TICKS_PER_BEAT / 500

/**
 * Creates a midi file from played notes.
 *
 * @param {Array} notes  [{ noteNumber, velocity, start (ms), end (ms) }]  noteNumber 0 is the lowest piano key
 * @param {Array} pedals [{ timestamp (ms), isOn }]
 * @returns {ArrayBuffer}
 */
export const createMidiFile = (notes, pedals = []) => {
	const events = []
	notes.forEach(note => {
		const key = note.noteNumber + 21
		events.push({ time: note.start, order: 2, data: [0x90, key, note.velocity] })
		events.push({
			time: Math.max(note.end, note.start + 5),
			order: 0,
			data: [0x80, key, 0]
		})
	})
	pedals.forEach(pedal =>
		events.push({
			time: pedal.timestamp,
			order: 1,
			data: [0xb0, 64, pedal.isOn ? 127 : 0]
		})
	)
	events.sort((a, b) => a.time - b.time || a.order - b.order)

	let track = [
		...[0, 0xff, 0x51, 3, 0x07, 0xa1, 0x20], //120 BPM
		...[0, 0xc0, 0] //Piano
	]
	let lastTick = 0
	events.forEach(event => {
		const tick = Math.max(lastTick, Math.round(event.time * TICKS_PER_MS))
		track.push(...getVarInt(tick - lastTick), ...event.data)
		lastTick = tick
	})
	track.push(0, 0xff, 0x2f, 0)

	return new Uint8Array([
		...getChars("MThd"),
		...getUInt32(6),
		...[0, 0, 0, 1, TICKS_PER_BEAT >> 8, TICKS_PER_BEAT & 0xff],
		...getChars("MTrk"),
		...getUInt32(track.length),
		...track
	]).buffer
}

const getChars = text => Array.from(text, char => char.charCodeAt(0))
const getUInt32 = value => [24, 16, 8, 0].map(shift => (value >> shift) & 0xff)
const getVarInt = value => {
	const bytes = [value & 0x7f]
	while ((value >>= 7)) {
		bytes.unshift((value & 0x7f) | 0x80)
	}
	return bytes
}
