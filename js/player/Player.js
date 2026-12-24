import { MidiLoader } from "../MidiLoader.js"
import { MusicXmlLoader } from "../MusicXmlLoader.js"
import { Song } from "../Song.js"
import { AudioPlayer } from "../audio/AudioPlayer.js"
import { getLoader } from "../ui/Loader.js"
import {
	getSetting,
	setSetting,
	setSettingCallback
} from "../settings/Settings.js"
import { getMidiHandler } from "../MidiInputHandler.js"
import {
	getTrackSettings,
	getTrackVolume,
	isAnyTrackPlayalong,
	setupTracks
} from "./Tracks.js"
import { Notification } from "../ui/Notification.js"
import { loadSongSettings, updateSongSettings } from "../storage/SongLibrary.js"
import { assignHands } from "../theory/Hands.js"
import { Loop } from "./Loop.js"
import { Playalong } from "./Playalong.js"

const LOOK_AHEAD_TIME = 0.2
const LOOK_AHEAD_TIME_WHEN_PLAYALONG = 0.02
const START_DELAY = -2.5
//Longest part of the song that is played in one update, in seconds
const MAX_STEP = 0.1
const MIN_SPEED = 0.1
const MAX_SPEED = 10
const MAX_TRANSPOSE = 12

export const MODE_SONG = "song"
export const MODE_SCORED = "scored"
export const MODE_FREE = "free"
export const MODE_PITCH = "pitch"

class Player {
	constructor() {
		this.audioPlayer = new AudioPlayer()
		this.playalong = new Playalong()

		getMidiHandler().setNoteOnCallback((noteNumber, velocity) => {
			const isAudible =
				getSetting("midiInputSound") && !getMidiHandler().isOutputActive()
			if (isAudible) this.prepareInput()
			this.addInputNoteOn(noteNumber, velocity, isAudible)
		})
		getMidiHandler().setReleaseAllCallback(() => {
			Object.keys(this.inputActiveNotes).forEach(key =>
				this.addInputNoteOff(parseInt(key))
			)
			this.setInputPedal(false)
		})
		getMidiHandler().setNoteOffCallback(this.addInputNoteOff.bind(this))
		getMidiHandler().setPedalCallback(this.setInputPedal.bind(this))

		this.mode = MODE_SONG
		this.startDelay = START_DELAY
		this.lastTime = this.audioPlayer.getContextTime()
		this.progress = 0
		this.scrollOffset = 0
		this.paused = true
		this.scrolling = 0
		this.countInEnd = 0
		this.noteSequence = []
		this.nextBeatIndex = 0
		this.soundfontName = getSetting("soundfontName")
		this.audioPlayer.soundfontName = this.soundfontName
		this.inputInstrument = "acoustic_grand_piano"

		this.newSongCallbacks = []
		this.stateCallbacks = []
		this.inputListeners = []
		this.inputActiveNotes = {}
		this.inputPlayedNotes = []
		this.isPedalDown = false
		this.pedaledNotes = []

		this.playbackSpeed = 1

		setSettingCallback("soundfontName", () => {
			if (getSetting("soundfontName") != this.soundfontName) {
				this.switchSoundfont(getSetting("soundfontName"))
			}
		})

		this.playTick()
	}
	get volume() {
		return this.muted ? 0 : parseInt(getSetting("masterVolume"))
	}
	getState() {
		let time = this.getTime()
		return {
			time: time,
			ctxTime: this.audioPlayer.getContextTime(),
			end: this.song ? this.song.getEnd() : 0,
			song: this.hasSongMode() ? this.song : null,
			loop: this.loop,
			markedKeys: this.getMarkedKeys(),
			inputActiveNotes: this.inputActiveNotes,
			inputPlayedNotes: this.inputPlayedNotes,
			bpm: this.getBPM(time)
		}
	}
	getMarkedKeys() {
		if (this.mode != MODE_SONG || !getSetting("playalongMarkKeys")) return []
		return this.playalong.getMissingKeys()
	}
	hasSongMode() {
		return this.mode == MODE_SONG || this.mode == MODE_SCORED
	}
	setMode(mode) {
		this.pause()
		this.playalong.reset()
		this.inputPlayedNotes = []
		this.scoredTracks = []
		this.mode = mode
		this.notifyStateChange()
	}
	addNewSongCallback(callback) {
		this.newSongCallbacks.push(callback)
	}
	/**
	 * The callback is called whenever the player starts, stops or the speed, loop or mode changes.
	 */
	addStateCallback(callback) {
		this.stateCallbacks.push(callback)
	}
	notifyStateChange() {
		this.stateCallbacks.forEach(callback => callback())
	}
	/**
	 * @param {Object} listener { onNoteOn(noteNumber, velocity), onNoteOff(noteNumber), onPedal(isDown) }
	 * @returns {Function} removes the listener
	 */
	addInputListener(listener) {
		this.inputListeners.push(listener)
		return () => {
			this.inputListeners = this.inputListeners.filter(l => l != listener)
		}
	}
	async switchSoundfont(soundfontName) {
		const wasPaused = this.paused
		this.pause()
		getLoader().startLoad()
		this.soundfontName = soundfontName
		await this.audioPlayer.switchSoundfont(soundfontName, this.song)
		getLoader().stopLoad()
		if (!wasPaused) this.resume()
	}

	getTimeWithScrollOffset(scrollOffset) {
		return this.progress + this.startDelay - scrollOffset
	}
	getTime() {
		return this.progress + this.startDelay - this.scrollOffset
	}
	/**
	 * The time between two updates of the player, needed to judge the timing of played notes.
	 */
	getExactTime() {
		if (this.paused || this.countInEnd > this.audioPlayer.getContextTime()) {
			return this.getTime()
		}
		return (
			this.getTime() +
			//The player never advances more than this per update
			Math.min(
				MAX_STEP,
				(this.audioPlayer.getContextTime() - this.lastTime) * this.playbackSpeed
			)
		)
	}
	getTimeWithoutScrollOffset() {
		return this.progress + this.startDelay
	}
	setTime(seconds) {
		if (!this.song) return
		this.stopSounds()
		this.countInEnd = 0
		this.progress += seconds - this.getTime()
		this.resetNoteSequence()
	}
	/**
	 * Jumps to a part of the song.
	 *
	 * @param {Number} seconds
	 */
	seek(seconds) {
		if (!this.song) return
		this.setTime(
			Math.max(this.startDelay, Math.min(this.song.getEnd() / 1000, seconds))
		)
	}
	setSpeed(speed) {
		this.playbackSpeed = Math.max(
			MIN_SPEED,
			Math.min(MAX_SPEED, Math.round(speed * 100) / 100)
		)
		this.notifyStateChange()
	}
	increaseSpeed(val) {
		this.setSpeed(this.playbackSpeed + val)
	}
	setMuted(isMuted) {
		this.muted = isMuted
		this.notifyStateChange()
	}
	changeVolume(val) {
		setSetting("masterVolume", Math.max(0, Math.min(100, this.volume + val)))
		this.muted = false
		this.notifyStateChange()
	}
	getCurrentTrackInstrument(trackIndex) {
		return this.song.activeTracks[trackIndex].notes[0].instrument
	}
	setTranspose(semitones) {
		if (!this.song) return
		this.stopSounds()
		this.playalong.reset()
		this.song.setTranspose(
			Math.max(-MAX_TRANSPOSE, Math.min(MAX_TRANSPOSE, semitones))
		)
		this.resetNoteSequence()
		this.saveSongSettings()
		this.newSongCallbacks.forEach(callback => callback(this.song, true))
	}
	/**
	 * Changes the loop and saves it for the current song.
	 *
	 * @param {Function} change gets the loop as argument
	 */
	changeLoop(change) {
		if (!this.loop) return
		change(this.loop)
		this.loop.isChosen = true
		this.saveSongSettings()
		this.notifyStateChange()
	}
	getCurrentMeasure() {
		return this.song.getMeasureIndexAt(Math.max(0, this.getTime()))
	}
	/**
	 * The first loop of a song starts where the song is, later the chosen measures are kept.
	 */
	toggleLoop() {
		this.changeLoop(loop => {
			loop.enabled = !loop.enabled
			if (loop.enabled && !loop.isChosen) loop.moveTo(this.getCurrentMeasure())
		})
	}
	loopCurrentMeasure() {
		this.changeLoop(loop => {
			loop.moveTo(this.getCurrentMeasure())
			loop.enabled = true
		})
	}
	saveSongSettings() {
		if (!this.song || !this.song.id) return
		updateSongSettings(this.song.id, {
			loop: this.loop.toJSON(),
			transpose: this.song.transpose,
			tracks: getTrackSettings()
		})
	}

	/**
	 * @param {ArrayBuffer} data content of a midi or MusicXML file
	 * @param {Object} info { id, fileName, name }
	 * @returns {Boolean} whether the song could be loaded
	 */
	async loadSong(data, { id, fileName, name }) {
		this.pause()
		getLoader().startLoad()
		getLoader().setLoadMessage("Loading " + name)
		try {
			const parsed = MusicXmlLoader.isMusicXml(data)
				? await MusicXmlLoader.parse(data)
				: MidiLoader.parse(data)
			const song = new Song(parsed, fileName, name)
			song.id = id
			assignHands(song)

			getLoader().setLoadMessage("Loading Instruments")
			//Sets the instrument of every note
			const instruments = song.getAllInstruments()
			const settings = id ? await loadSongSettings(id) : {}
			await this.audioPlayer.loadInstruments([
				...new Set([this.inputInstrument, ...instruments])
			])
			this.setSong(song, settings)
			if (id) updateSongSettings(id, { lastPlayed: Date.now() })
			return true
		} catch (error) {
			console.error(error)
			Notification.create(
				"Couldn't read the file - " + (error.message || error),
				4000
			)
			return false
		} finally {
			getLoader().stopLoad()
		}
	}

	setSong(song, settings = {}) {
		this.playalong.reset()
		this.progress = 0
		this.scrollOffset = 0
		this.inputPlayedNotes = []
		this.song = song
		song.fingering = settings.fingering || {}
		if (settings.transpose) song.setTranspose(settings.transpose)
		this.loop = new Loop(song, settings.loop)
		setupTracks(song.activeTracks, settings.tracks)
		this.resetNoteSequence()
		this.newSongCallbacks.forEach(callback => callback(song, false))
		this.notifyStateChange()
	}
	setFinger(note, finger) {
		if (finger) this.song.fingering[note.id] = finger
		else delete this.song.fingering[note.id]
		if (this.song.id) {
			updateSongSettings(this.song.id, { fingering: this.song.fingering })
		}
	}
	startPlay() {
		if (!this.song || !this.paused || !this.hasSongMode()) return
		this.audioPlayer.resume()
		if (this.isLoopActive()) {
			const time = this.getTime()
			if (time < this.loop.getStartTime() || this.isLoopEndReached(time)) {
				this.restartLoop()
				this.resume()
				return
			}
		}
		if (this.isSongEnded(this.getTime())) this.restart()
		this.startCountIn(parseInt(getSetting("countInBeats")), true)
		this.resume()
	}
	togglePlay() {
		if (this.paused) this.startPlay()
		else this.pause()
	}
	/**
	 * Goes back to the beginning of the song or the loop.
	 */
	restart() {
		if (!this.song) return
		this.scrolling = 0
		if (this.isLoopActive()) {
			this.restartLoop()
			return
		}
		this.setTime(this.startDelay)
	}
	isLoopActive() {
		return !!(this.loop && this.loop.enabled && this.mode == MODE_SONG)
	}
	isLoopEndReached(time) {
		return (
			this.isLoopActive() &&
			getSetting("loopAutoReset") &&
			time >= this.loop.getEndTime()
		)
	}
	restartLoop() {
		this.setTime(this.loop.getStartTime())
		this.startCountIn(
			parseInt(getSetting("loopDelayBeats")),
			getSetting("loopCountIn")
		)
	}
	/**
	 * Holds the song for the given amount of beats.
	 */
	startCountIn(beats, isAudible) {
		if (!beats) return
		const measure =
			this.song.getMeasures()[
				this.song.getMeasureIndexAt(Math.max(0, this.getTime()))
			]
		const beatLength =
			((60 / this.getBPM(this.getTime())) * (4 / measure.denominator)) /
			this.playbackSpeed
		if (isAudible) {
			for (let i = 0; i < beats; i++) {
				this.audioPlayer.playBeat(
					i * beatLength,
					(beats - i) % measure.numerator == 0
				)
			}
		}
		this.countInEnd = this.audioPlayer.getContextTime() + beats * beatLength
	}
	handleScroll(stacksize) {
		if (this.scrolling != 0) {
			if (!this.song) {
				this.scrolling = 0
				return
			}
			this.lastTime = this.audioPlayer.getContextTime()
			let newScrollOffset = this.scrollOffset + 0.01 * this.scrolling
			//get hypothetical time with new scrollOffset.
			let oldTime = this.getTimeWithScrollOffset(this.scrollOffset)
			let newTime = this.getTimeWithScrollOffset(newScrollOffset)

			//limit scroll past end
			if (this.song && newTime > 1 + this.song.getEnd() / 1000) {
				this.scrolling = 0
				newScrollOffset =
					this.getTimeWithoutScrollOffset() - (1 + this.song.getEnd() / 1000)
			}

			//limit scroll past beginning
			if (newTime < oldTime && newTime < this.startDelay) {
				this.scrolling = 0
				newScrollOffset = this.getTimeWithoutScrollOffset() - this.startDelay
			}

			this.scrollOffset = newScrollOffset

			//dampen scroll amount somehow...
			this.scrolling =
				(Math.abs(this.scrolling) -
					Math.max(
						Math.abs(this.scrolling * 0.003),
						this.playbackSpeed * 0.001
					)) *
					(Math.abs(this.scrolling) / this.scrolling) || 0

			//set to zero if only minimal scrollingspeed left
			if (Math.abs(this.scrolling) <= this.playbackSpeed * 0.005) {
				this.scrolling = 0
				this.resetNoteSequence()
			}
			//limit recursion
			if (!stacksize) stacksize = 0
			if (stacksize > 50) {
				window.setTimeout(() => {
					this.handleScroll()
				}, 25)
				return
			}
			this.handleScroll(++stacksize)
			return
		}
	}
	getBPM(time) {
		if (!this.song) return 0
		const bpms = this.song.temporalData.bpms
		for (let i = bpms.length - 1; i > 0; i--) {
			if (time * 1000 >= bpms[i].timestamp) return bpms[i].bpm
		}
		return bpms[0].bpm
	}
	playTick() {
		this.update()
		window.requestAnimationFrame(this.playTick.bind(this))
	}
	update() {
		let currentContextTime = this.audioPlayer.getContextTime()
		let delta = (currentContextTime - this.lastTime) * this.playbackSpeed

		//cap max updaterate.
		if (delta < 0.0069) return
		this.lastTime = currentContextTime

		if (this.paused || this.scrolling != 0 || !this.song) return
		if (currentContextTime < this.countInEnd) return

		let oldProgress = this.progress
		this.progress += Math.min(MAX_STEP, delta)
		let currentTime = this.getTime()

		if (this.isLoopEndReached(currentTime)) {
			this.restartLoop()
			return
		}
		if (this.isSongEnded(currentTime - (this.mode == MODE_SCORED ? 1 : 5))) {
			this.pause()
			if (this.onSongEnd) this.onSongEnd()
			return
		}
		if (getSetting("enableMetronome")) {
			this.playMetronomeBeats(currentTime)
		}
		while (this.isNextNoteReached(currentTime)) {
			const note = this.noteSequence[0]
			if (this.isWaitingRequired(note)) {
				if (
					!this.playalong.canContinue(this.noteSequence, this.inputActiveNotes)
				) {
					this.progress = oldProgress
					break
				}
				const played = this.playalong.takeWaitingNotes()
				played.forEach(playedNote => this.playNote(playedNote))
				this.noteSequence = this.noteSequence.filter(
					nextNote => !played.includes(nextNote)
				)
			} else {
				this.playNote(this.noteSequence.shift())
			}
		}
	}
	isWaitingRequired(note) {
		return (
			this.mode == MODE_SONG &&
			this.playalong.isRequired(note) &&
			!this.loop.isNoteMuted(note)
		)
	}

	playMetronomeBeats(currentTime) {
		const beats = this.song.temporalData.beats
		while (
			beats[this.nextBeatIndex] &&
			beats[this.nextBeatIndex].timestamp / 1000 <
				currentTime + LOOK_AHEAD_TIME * this.playbackSpeed
		) {
			const beat = beats[this.nextBeatIndex++]
			const isAfterLoop =
				this.isLoopActive() &&
				getSetting("loopAutoReset") &&
				beat.timestamp / 1000 >= this.loop.getEndTime() - 0.001
			if (!isAfterLoop) {
				this.audioPlayer.playBeat(
					Math.max(
						0,
						(beat.timestamp / 1000 - currentTime) / this.playbackSpeed
					),
					beat.isMeasureStart
				)
			}
		}
	}

	isSongEnded(currentTime) {
		return currentTime >= this.song.getEnd() / 1000
	}

	isNextNoteReached(currentTime) {
		let lookahead =
			this.mode == MODE_SONG && isAnyTrackPlayalong()
				? LOOK_AHEAD_TIME_WHEN_PLAYALONG
				: LOOK_AHEAD_TIME
		return (
			this.noteSequence.length &&
			this.noteSequence[0].timestamp / 1000 <
				currentTime + lookahead * this.playbackSpeed
		)
	}

	stop() {
		this.pause()
		this.progress = 0
		this.scrollOffset = 0
		if (this.song) this.resetNoteSequence()
	}
	resume() {
		if (!this.song || !this.paused || !this.hasSongMode()) return
		this.paused = false
		this.lastTime = this.audioPlayer.getContextTime()
		this.resetNoteSequence()
		this.audioPlayer.resume()
		this.notifyStateChange()
	}
	resetNoteSequence() {
		const time = this.getTime() * 1000
		const isLoopStart =
			this.isLoopActive() &&
			Math.abs(time - this.loop.getStartTime() * 1000) < 1
		const start = isLoopStart ? time - 30 : time
		this.noteSequence = this.song
			.getNoteSequence()
			.filter(note => note.timestamp >= start - 0.001)
		const beats = this.song.temporalData.beats
		this.nextBeatIndex = beats.findIndex(beat => beat.timestamp >= time - 1)
		if (this.nextBeatIndex == -1) this.nextBeatIndex = beats.length
		this.playalong.reset()
	}

	pause() {
		if (this.paused) return
		this.paused = true
		this.countInEnd = 0
		this.stopSounds()
		this.notifyStateChange()
	}
	stopSounds() {
		this.audioPlayer.stopAllSources()
		getMidiHandler().stopAllNotes()
	}

	playNote(note) {
		if (this.loop.isNoteMuted(note) && this.isLoopActive()) return
		let currentTime = this.getTime()
		const volume = this.getNoteVolume(note)

		if (getMidiHandler().isOutputActive()) {
			const velocity = Math.min(127, Math.round(note.velocity * volume))
			if (velocity < 1) return
			getMidiHandler().playNote(
				note.noteNumber + 21,
				velocity,
				note.offVelocity,
				(note.timestamp - currentTime * 1000) / this.playbackSpeed,
				(note.offTime - currentTime * 1000) / this.playbackSpeed
			)
		} else {
			this.audioPlayer.playCompleteNote(
				currentTime,
				note,
				this.playbackSpeed,
				volume,
				this.mode == MODE_SONG && isAnyTrackPlayalong()
			)
		}
	}
	getNoteVolume(note) {
		if (
			this.mode == MODE_SCORED &&
			getSetting("scoredMuteOwnTracks") &&
			this.isPlayedByUser(note)
		) {
			return 0
		}
		return (
			(this.volume / 100) *
			(getTrackVolume(note.track) / 100) *
			(note.channelVolume / 127)
		)
	}
	/**
	 * Can be replaced by a mode in which the user plays a part of the song.
	 */
	isPlayedByUser() {
		return false
	}

	/********* INPUT *********/

	async prepareInput() {
		this.audioPlayer.resume()
		await this.audioPlayer.loadInstruments([this.inputInstrument])
	}
	addInputNoteOn(noteNumber, velocity = 100, isAudible = true) {
		if (noteNumber < 0 || noteNumber > 87) return
		if (this.inputActiveNotes.hasOwnProperty(noteNumber)) {
			this.addInputNoteOff(noteNumber)
		}
		this.inputActiveNotes[noteNumber] = {
			audioNote: isAudible
				? this.audioPlayer.createContinuousNote(
						noteNumber,
						(this.volume * velocity) / 100,
						this.inputInstrument
				  )
				: null,
			wasUsed: false,
			noteNumber: noteNumber,
			velocity: velocity,
			timestamp: this.audioPlayer.getContextTime() * 1000
		}
		this.playalong.onKeyPressed(noteNumber)
		this.inputListeners.forEach(
			listener => listener.onNoteOn && listener.onNoteOn(noteNumber, velocity)
		)
	}
	addInputNoteOff(noteNumber) {
		const note = this.inputActiveNotes[noteNumber]
		if (!note) return
		if (this.isPedalDown) this.pedaledNotes.push(note)
		else this.endInputSound(note)
		note.offTime = this.audioPlayer.getContextTime() * 1000
		this.inputPlayedNotes.push(note)
		//Older ones have left the screen
		if (this.inputPlayedNotes.length > 500) this.inputPlayedNotes.shift()

		delete this.inputActiveNotes[noteNumber]
		this.inputListeners.forEach(
			listener => listener.onNoteOff && listener.onNoteOff(noteNumber)
		)
	}
	endInputSound(note) {
		if (note.audioNote) this.audioPlayer.noteOffContinuous(note.audioNote)
	}
	setInputPedal(isDown) {
		this.isPedalDown = isDown
		if (!isDown) {
			this.pedaledNotes.forEach(note => this.endInputSound(note))
			this.pedaledNotes = []
		}
		this.inputListeners.forEach(
			listener => listener.onPedal && listener.onPedal(isDown)
		)
	}
	/**
	 * Plays a single note right away, without treating it as input of the user.
	 */
	playSingleNote(noteNumber, delay, duration) {
		return this.audioPlayer.playNoteAt(
			noteNumber,
			delay,
			duration,
			this.volume / 100,
			this.inputInstrument
		)
	}
}
const thePlayer = new Player()
export const getPlayer = () => {
	return thePlayer
}

export const getCurrentSong = () => {
	return thePlayer.song
}

export const getPlayerState = () => {
	return thePlayer.getState()
}
