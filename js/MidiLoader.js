import { computeTemporalData } from "./player/Timing.js"

export class MidiLoader {
	/**
	 *
	 * @param {String} url
	 */
	static parse(arrayBuffer) {
		return parseMidi(new Uint8Array(arrayBuffer))
	}
	static async loadFile(url) {
		const response = await fetch(url)
		if (response.ok) {
			let arrayBuffer = await response.arrayBuffer()
			if (arrayBuffer) {
				arrayBuffer = new Uint8Array(arrayBuffer)

				return parseMidi(arrayBuffer)
			}
		} else {
			throw new Error(`could not load ${url}`)
		}
	}
}
function parseMidi(data) {
	var p = new Parser(data)

	var headerChunk = p.readChunk()
	if (headerChunk.id != "MThd")
		throw "Bad MIDI file.  Expected 'MHdr', got: '" + headerChunk.id + "'"
	var header = parseHeader(headerChunk.data)

	var tracks = []
	for (var i = 0; !p.eof() && i < header.numTracks; i++) {
		var trackChunk = p.readChunk()
		if (trackChunk.id != "MTrk")
			throw "Bad MIDI file.  Expected 'MTrk', got: '" + trackChunk.id + "'"
		var track = parseTrack(trackChunk.data)
		tracks.push(track)
	}

	let midiData = {
		header: header,
		tracks: tracks
	}

	let temporalData = Parser.setTemporal(midiData)
	return {
		header: header,
		tracks: tracks,
		temporalData: temporalData
	}
}

function parseHeader(data) {
	var p = new Parser(data)

	var format = p.readUInt16()
	var numTracks = p.readUInt16()

	var result = {
		format: format,
		numTracks: numTracks
	}

	var timeDivision = p.readUInt16()
	if (timeDivision & 0x8000) {
		result.framesPerSecond = 0x100 - (timeDivision >> 8)
		result.ticksPerFrame = timeDivision & 0xff
	} else {
		result.ticksPerBeat = timeDivision
	}

	return result
}

function parseTrack(data) {
	let parser = new Parser(data)

	let events = []
	var lastEventTypeByte = null
	while (!parser.eof()) {
		let event = readEvent()
		events.push(event)
	}

	return events

	function readEvent() {
		var event = {}
		event.deltaTime = parser.readVarInt()

		var eventTypeByte = parser.readUInt8()

		if ((eventTypeByte & 0xf0) === 0xf0) {
			// system / meta event
			if (eventTypeByte === 0xff) {
				// meta event
				event.meta = true
				var metatypeByte = parser.readUInt8()
				var length = parser.readVarInt()
				switch (metatypeByte) {
					case 0x00:
						event.type = "sequenceNumber"
						if (length !== 2)
							throw (
								"Expected length for sequenceNumber event is 2, got " + length
							)
						event.number = parser.readUInt16()
						return event
					case 0x01:
						event.type = "text"
						event.text = parser.readString(length)
						return event
					case 0x02:
						event.type = "copyrightNotice"
						event.text = parser.readString(length)
						return event
					case 0x03:
						event.type = "trackName"
						event.text = parser.readString(length)
						return event
					case 0x04:
						event.type = "instrumentName"
						event.text = parser.readString(length)
						return event
					case 0x05:
						event.type = "lyrics"
						event.text = parser.readString(length)
						return event
					case 0x06:
						event.type = "marker"
						event.text = parser.readString(length)
						return event
					case 0x07:
						event.type = "cuePoint"
						event.text = parser.readString(length)
						return event
					case 0x20:
						event.type = "channelPrefix"
						if (length != 1)
							throw (
								"Expected length for channelPrefix event is 1, got " + length
							)
						event.channel = parser.readUInt8()
						return event
					case 0x21:
						event.type = "portPrefix"
						if (length != 1)
							throw "Expected length for portPrefix event is 1, got " + length
						event.port = parser.readUInt8()
						return event
					case 0x2f:
						event.type = "endOfTrack"
						if (length != 0)
							throw "Expected length for endOfTrack event is 0, got " + length
						return event
					case 0x51:
						event.type = "setTempo"
						if (length != 3)
							throw "Expected length for setTempo event is 3, got " + length
						event.microsecondsPerBeat = parser.readUInt24()
						return event
					case 0x54:
						event.type = "smpteOffset"
						if (length != 5)
							throw "Expected length for smpteOffset event is 5, got " + length
						var hourByte = parser.readUInt8()
						var FRAME_RATES = { 0x00: 24, 0x20: 25, 0x40: 29, 0x60: 30 }
						event.frameRate = FRAME_RATES[hourByte & 0x60]
						event.hour = hourByte & 0x1f
						event.min = parser.readUInt8()
						event.sec = parser.readUInt8()
						event.frame = parser.readUInt8()
						event.subFrame = parser.readUInt8()
						return event
					case 0x58:
						event.type = "timeSignature"
						if (length != 4)
							throw (
								"Expected length for timeSignature event is 4, got " + length
							)
						event.numerator = parser.readUInt8()
						event.denominator = 1 << parser.readUInt8()
						event.metronome = parser.readUInt8()
						event.thirtyseconds = parser.readUInt8()
						return event
					case 0x59:
						event.type = "keySignature"
						if (length != 2)
							throw "Expected length for keySignature event is 2, got " + length
						event.key = parser.readInt8()
						event.scale = parser.readUInt8()
						return event
					case 0x7f:
						event.type = "sequencerSpecific"
						event.data = parser.readBytes(length)
						return event
					default:
						event.type = "unknownMeta"
						event.data = parser.readBytes(length)
						event.metatypeByte = metatypeByte
						return event
				}
			} else if (eventTypeByte == 0xf0) {
				event.type = "sysEx"
				var length = parser.readVarInt()
				event.data = parser.readBytes(length)
				return event
			} else if (eventTypeByte == 0xf7) {
				event.type = "endSysEx"
				var length = parser.readVarInt()
				event.data = parser.readBytes(length)
				return event
			} else {
				throw "Unrecognised MIDI event type byte: " + eventTypeByte
			}
		} else {
			// channel event
			var param1
			if ((eventTypeByte & 0x80) === 0) {
				// running status - reuse lastEventTypeByte as the event type.
				// eventTypeByte is actually the first parameter
				if (lastEventTypeByte === null)
					throw "Running status byte encountered before status byte"
				param1 = eventTypeByte
				eventTypeByte = lastEventTypeByte
				event.running = true
			} else {
				param1 = parser.readUInt8()
				lastEventTypeByte = eventTypeByte
			}
			var eventType = eventTypeByte >> 4
			event.channel = eventTypeByte & 0x0f
			switch (eventType) {
				case 0x08:
					event.type = "noteOff"
					event.midiNoteNumber = param1
					event.noteNumber = param1 - 21
					event.velocity = parser.readUInt8()
					return event
				case 0x09:
					var velocity = parser.readUInt8()
					event.type = velocity === 0 ? "noteOff" : "noteOn"
					event.midiNoteNumber = param1
					event.noteNumber = param1 - 21
					event.velocity = velocity
					if (velocity === 0) event.byte9 = true
					return event
				case 0x0a:
					event.type = "noteAftertouch"
					event.midiNoteNumber = param1
					event.noteNumber = param1 - 21
					event.amount = parser.readUInt8()
					return event
				case 0x0b:
					event.type = "controller"
					event.controllerType = param1
					event.value = parser.readUInt8()
					return event
				case 0x0c:
					event.type = "programChange"
					event.programNumber = param1
					return event
				case 0x0d:
					event.type = "channelAftertouch"
					event.amount = param1
					return event
				case 0x0e:
					event.type = "pitchBend"
					event.value = param1 + (parser.readUInt8() << 7) - 0x2000
					return event
				default:
					throw "Unrecognised MIDI event type: " + eventType
			}
		}
	}
}

class Parser {
	constructor(data) {
		this.buffer = data
		this.bufferLen = this.buffer.length
		this.pos = 0
	}

	eof() {
		return this.pos >= this.bufferLen
	}
	readUInt8() {
		let result = this.buffer[this.pos]
		this.pos += 1
		return result
	}
	readInt8() {
		let u = this.readUInt8()
		return u & 0x80 ? u - 0x100 : u
	}
	readUInt16() {
		let b0 = this.readUInt8()
		let b1 = this.readUInt8()
		return (b0 << 8) + b1
	}
	readInt16() {
		let u = this.readUInt16()
		return u & 0x8000 ? u - 0x10000 : u
	}
	readUInt24() {
		let b0 = this.readUInt8()
		let b1 = this.readUInt8()
		let b2 = this.readUInt8()
		return (b0 << 16) + (b1 << 8) + b2
	}
	readInt24() {
		let u = this.readUInt24()
		return u & 0x800000 ? u - 0x1000000 : u
	}
	readUInt32() {
		let b0 = this.readUInt8()
		let b1 = this.readUInt8()
		let b2 = this.readUInt8()
		let b3 = this.readUInt8()
		return (b0 << 24) + (b1 << 16) + (b2 << 8) + b3
	}
	readBytes(length) {
		let bytes = this.buffer.slice(this.pos, this.pos + length)
		this.pos += length
		return bytes
	}
	readString(length) {
		let bytes = this.readBytes(length)
		return Array.from(bytes, byte => String.fromCharCode(byte)).join("")
	}
	readVarInt() {
		let result = 0
		while (!this.eof()) {
			let b = this.readUInt8()
			if (b & 0x80) {
				result += b & 0x7f
				result <<= 7
			} else {
				return result + b
			}
		}
		return result
	}
	readChunk() {
		let id = this.readString(4)
		let length = this.readUInt32()
		let data = this.readBytes(length)
		return {
			id: id,
			data: data,
			length: length
		}
	}

	/**
	 * Adds tick and timestamp to every event and computes tempo, beats, measures and sustain events.
	 */
	static setTemporal(midiObj) {
		return computeTemporalData(midiObj)
	}
}
