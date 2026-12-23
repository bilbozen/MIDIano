const DEFAULT_MICROSECONDS_PER_BEAT = 500000

/**
 * Computes everything related to time for a parsed midi object ({ header, tracks }).
 * Every event gets a "tick" and a "timestamp" (ms).
 */
export const computeTemporalData = midiObj => {
	const ticksPerBeat = getTicksPerBeat(midiObj.header)
	const events = getEventsSortedByTick(midiObj.tracks)
	const endTick = events.length ? events[events.length - 1].tick : 0

	const tempoMap = getTempoMap(events, ticksPerBeat)
	events.forEach(event => {
		event.timestamp = tickToMs(tempoMap, ticksPerBeat, event.tick)
	})
	setChannelVolumes(events)

	const timeSignatures = getTimeSignatures(events)
	const measures = getMeasures(timeSignatures, endTick, ticksPerBeat, tempoMap)

	return {
		ticksPerBeat,
		tempoMap,
		measures,
		beats: getBeats(measures, ticksPerBeat, tempoMap),
		bpms: tempoMap.map(tempo => ({
			bpm: 60000000 / tempo.microsecondsPerBeat,
			timestamp: tempo.timestamp
		})),
		keySignatures: getKeySignatures(events),
		sustainsBySecond: getSustainsBySecond(events)
	}
}

function getTicksPerBeat(header) {
	if (header.ticksPerBeat) return header.ticksPerBeat
	//SMPTE based files have a fixed amount of ticks per second. At the default tempo a beat is half a second.
	return (header.framesPerSecond * header.ticksPerFrame) / 2
}

function getEventsSortedByTick(tracks) {
	let events = []
	tracks.forEach(track => {
		let tick = 0
		track.forEach(event => {
			tick += event.deltaTime
			event.tick = tick
			events.push(event)
		})
	})
	return events.sort((a, b) => a.tick - b.tick)
}

function getTempoMap(events, ticksPerBeat) {
	let tempoMap = [
		{
			tick: 0,
			timestamp: 0,
			microsecondsPerBeat: DEFAULT_MICROSECONDS_PER_BEAT
		}
	]
	events
		.filter(event => event.type == "setTempo")
		.forEach(event => {
			const last = tempoMap[tempoMap.length - 1]
			if (last.tick == event.tick) {
				last.microsecondsPerBeat = event.microsecondsPerBeat
				return
			}
			tempoMap.push({
				tick: event.tick,
				timestamp: tickToMs(tempoMap, ticksPerBeat, event.tick),
				microsecondsPerBeat: event.microsecondsPerBeat
			})
		})
	return tempoMap
}

export const tickToMs = (tempoMap, ticksPerBeat, tick) => {
	let low = 0
	let high = tempoMap.length - 1
	while (low < high) {
		const mid = Math.ceil((low + high) / 2)
		if (tempoMap[mid].tick <= tick) low = mid
		else high = mid - 1
	}
	const tempo = tempoMap[low]
	return (
		tempo.timestamp +
		((tick - tempo.tick) / ticksPerBeat) * (tempo.microsecondsPerBeat / 1000)
	)
}

function setChannelVolumes(events) {
	const volumes = {}
	events.forEach(event => {
		if (!event.hasOwnProperty("channel")) return
		if (event.type == "controller" && event.controllerType == 7) {
			volumes[event.channel] = event.value
		}
		event.channelVolume = volumes.hasOwnProperty(event.channel)
			? volumes[event.channel]
			: 127
	})
}

function getTimeSignatures(events) {
	const signatures = [{ tick: 0, numerator: 4, denominator: 4 }]
	events
		.filter(event => event.type == "timeSignature" && event.numerator > 0)
		.forEach(({ tick, numerator, denominator }) => {
			const last = signatures[signatures.length - 1]
			if (last.tick == tick) {
				last.numerator = numerator
				last.denominator = denominator
			} else if (
				last.numerator != numerator ||
				last.denominator != denominator
			) {
				signatures.push({ tick, numerator, denominator })
			}
		})
	return signatures
}

function getMeasures(timeSignatures, endTick, ticksPerBeat, tempoMap) {
	const measures = []
	let signatureIndex = 0
	let tick = 0
	do {
		while (
			timeSignatures[signatureIndex + 1] &&
			timeSignatures[signatureIndex + 1].tick <= tick
		) {
			signatureIndex++
		}
		const { numerator, denominator } = timeSignatures[signatureIndex]
		let measureEnd = tick + (numerator * 4 * ticksPerBeat) / denominator
		//A signature change always starts a new measure
		const nextSignature = timeSignatures[signatureIndex + 1]
		if (nextSignature && nextSignature.tick < measureEnd) {
			measureEnd = nextSignature.tick
		}
		measures.push({
			index: measures.length,
			startTick: tick,
			endTick: measureEnd,
			start: tickToMs(tempoMap, ticksPerBeat, tick),
			end: tickToMs(tempoMap, ticksPerBeat, measureEnd),
			numerator,
			denominator
		})
		tick = measureEnd
	} while (tick < endTick)
	return measures
}

function getBeats(measures, ticksPerBeat, tempoMap) {
	const beats = []
	measures.forEach(measure => {
		const beatTicks = (ticksPerBeat * 4) / measure.denominator
		for (let tick = measure.startTick; tick < measure.endTick; tick += beatTicks) {
			beats.push({
				timestamp: tickToMs(tempoMap, ticksPerBeat, tick),
				isMeasureStart: tick == measure.startTick
			})
		}
	})
	return beats
}

function getKeySignatures(events) {
	const signatures = []
	events
		.filter(event => event.type == "keySignature")
		.forEach(event => {
			const key = Math.max(-7, Math.min(7, event.key))
			const last = signatures[signatures.length - 1]
			if (last && last.tick == event.tick) {
				last.key = key
				last.isMinor = event.scale == 1
			} else if (!last || last.key != key) {
				signatures.push({ tick: event.tick, key, isMinor: event.scale == 1 })
			}
		})
	return signatures
}

function getSustainsBySecond(events) {
	const sustainsBySecond = {}
	events
		.filter(event => event.type == "controller" && event.controllerType == 64)
		.forEach(event => {
			const second = Math.floor(event.timestamp / 1000)
			if (!sustainsBySecond.hasOwnProperty(second)) {
				sustainsBySecond[second] = []
			}
			sustainsBySecond[second].push({
				timestamp: event.timestamp,
				isOn: event.value >= 64,
				value: event.value
			})
		})
	return sustainsBySecond
}
