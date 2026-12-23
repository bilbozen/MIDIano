import { getSetting, setSettingCallback } from "../settings/Settings.js"
import { SoundfontLoader } from "../SoundfontLoader.js"
import { getLoader } from "../ui/Loader.js"
import {
	createContinuousAudioNote,
	createCompleteAudioNote
} from "./AudioNote.js"
import { getBufferForNote, hasBuffer } from "./Buffers.js"

const EQUALIZER_BANDS = [60, 250, 1000, 4000, 12000]

/**
 * Creates the nodes every sound passes on its way to the speakers. Returns the first one.
 */
function createOutputChain(context) {
	const input = context.createGain()
	let last = input
	EQUALIZER_BANDS.forEach((frequency, index) => {
		const filter = context.createBiquadFilter()
		filter.type =
			index == 0
				? "lowshelf"
				: index == EQUALIZER_BANDS.length - 1
				? "highshelf"
				: "peaking"
		filter.frequency.value = frequency
		const update = () =>
			(filter.gain.value = parseFloat(getSetting("eq" + frequency)))
		update()
		setSettingCallback("eq" + frequency, update)
		last.connect(filter)
		last = filter
	})
	last.connect(context.destination)
	return input
}

export class AudioPlayer {
	constructor() {
		window.AudioContext = window.AudioContext || window.webkitAudioContext

		//Lets iOS play sound even if the ring switch is set to silent
		if (navigator.audioSession) {
			navigator.audioSession.type = "playback"
		}
		this.context = new AudioContext({ latencyHint: "interactive" })
		this.output = createOutputChain(this.context)
		this.buffers = {}
		this.audioNotes = []
		this.soundfontName = "MusyngKite"

		this.loadMetronomeSounds()
	}

	getContextTime() {
		return this.context.currentTime
	}
	getContext() {
		return this.context
	}
	isRunning() {
		return this.context.state == "running"
	}
	resume() {
		this.context.resume()
	}
	suspend() {
		this.context.suspend()
	}
	stopAllSources() {
		this.audioNotes.forEach(audioNote => {
			try {
				audioNote.source.stop(0)
			} catch (error) {
				//Lets ignore this. Happens when notes are created while jumping on timeline
			}
		})
		this.audioNotes = []
	}
	createContinuousNote(noteNumber, volume, instrument) {
		if (this.context.state === "suspended") {
			this.wasSuspended = true
			this.context.resume()
		}
		let audioNote = createContinuousAudioNote(
			this.context,
			getBufferForNote(this.soundfontName, instrument, noteNumber),
			volume / 100,
			this.output
		)

		return audioNote
	}
	noteOffContinuous(audioNote) {
		audioNote.endAt(this.context.currentTime + 0.1, false)
	}

	playCompleteNote(currentTime, note, playbackSpeed, volume, isPlayAlong) {
		const buffer = getBufferForNote(
			this.soundfontName,
			note.instrument,
			note.noteNumber
		)

		let audioNote = createCompleteAudioNote(
			note,
			currentTime,
			playbackSpeed,
			volume,
			isPlayAlong,
			this.context,
			buffer,
			this.output
		)
		audioNote.source.onended = () => {
			const index = this.audioNotes.indexOf(audioNote)
			if (index >= 0) this.audioNotes.splice(index, 1)
		}
		this.audioNotes.push(audioNote)
	}

	playNoteAt(noteNumber, delay, duration, volume, instrument) {
		this.context.resume()
		const source = this.context.createBufferSource()
		const gainNode = this.context.createGain()
		const start = this.context.currentTime + delay
		source.buffer = getBufferForNote(this.soundfontName, instrument, noteNumber)
		gainNode.gain.setValueAtTime(volume, start)
		gainNode.gain.setValueAtTime(volume, start + duration)
		gainNode.gain.linearRampToValueAtTime(0, start + duration + 0.3)
		source.connect(gainNode)
		gainNode.connect(this.output)
		source.start(start)
		source.stop(start + duration + 0.35)
		this.audioNotes.push({ source })
	}

	playBeat(time, newMeasure) {
		if (time < 0) return
		this.context.resume()
		let ctxTime = this.context.currentTime

		const source = this.context.createBufferSource()
		const gainNode = this.context.createGain()
		gainNode.gain.value = getSetting("metronomeVolume")
		source.buffer = newMeasure ? this.metronomSound1 : this.metronomSound2
		source.connect(gainNode)
		gainNode.connect(this.output)
		source.start(ctxTime + time)
		source.stop(ctxTime + time + 0.2)
		this.audioNotes.push({ source })
	}

	async switchSoundfont(soundfontName, currentSong) {
		this.soundfontName = soundfontName
		getLoader().setLoadMessage("Loading Instruments")
		await this.loadInstruments([
			"acoustic_grand_piano",
			...(currentSong ? currentSong.getAllInstruments() : [])
		])
	}
	loadMetronomeSounds() {
		let audioPl = this

		const request = new XMLHttpRequest()
		request.open("GET", "./metronome/1.wav")
		request.responseType = "arraybuffer"
		request.onload = function () {
			let undecodedAudio = request.response
			audioPl.context.decodeAudioData(
				undecodedAudio,
				data => (audioPl.metronomSound1 = data)
			)
		}
		request.send()

		const request2 = new XMLHttpRequest()
		request2.open("GET", "./metronome/2.wav")
		request2.responseType = "arraybuffer"
		request2.onload = function () {
			let undecodedAudio = request2.response
			audioPl.context.decodeAudioData(
				undecodedAudio,
				data => (audioPl.metronomSound2 = data)
			)
		}
		request2.send()
	}
	async loadInstrumentsForSong(currentSong) {
		await this.loadInstruments(currentSong.getAllInstruments())
	}
	/**
	 * Downloads all given instruments that haven't been loaded yet.
	 */
	async loadInstruments(instruments) {
		await Promise.all(
			instruments
				.filter(instrument =>
					instrument == "percussion"
						? !hasBuffer("FluidR3_GM", instrument)
						: !hasBuffer(this.soundfontName, instrument)
				)
				.map(instrument =>
					SoundfontLoader.loadInstrument(
						instrument,
						this.soundfontName,
						this.context
					)
				)
		)
	}
}
