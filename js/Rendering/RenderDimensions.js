import { isBlack } from "../Util.js"
import { getSetting, setSettingCallback } from "../settings/Settings.js"

const MAX_NOTE_NUMBER = 87
const MIN_NOTE_NUMBER = 0

//Below this width all 88 keys are too narrow to read
const SMALL_SCREEN_WIDTH = 800

const MIN_PLAYABLE_KEY_WIDTH = 36
const NUMBER_OF_WHITE_KEYS = 52
const MIDDLE_C = 39

/**
 * Class to handle all the calculation of dimensions of the Notes & Keys on Screen-
 */
export class RenderDimensions {
	constructor() {
		window.addEventListener("resize", this.resize.bind(this))
		this.resizeCallbacks = []
		this.numberOfWhiteKeysShown = 52
		this.minNoteNumber = MIN_NOTE_NUMBER
		this.maxNoteNumber = MAX_NOTE_NUMBER
		this.menuHeight = 200
		this.sheetHeight = 0
		setSettingCallback("blackKeyHeight", this.resize.bind(this))
		setSettingCallback("whiteKeyHeight", this.resize.bind(this))
		this.resize()
	}
	/**
	 * Recompute all dimensions dependent on Screen Size
	 */
	resize() {
		this.windowWidth = Math.floor(window.innerWidth)
		//The bar at the bottom of phones without a home button shouldn't cover the keys
		const safeBottom = parseInt(
			getComputedStyle(document.documentElement).getPropertyValue("--safeBottom")
		)
		this.windowHeight = Math.floor(window.innerHeight) - (safeBottom || 0)

		this.keyDimensions = {}
		this.computeKeyDimensions()
		this.resizeCallbacks.forEach(func => func())
	}
	registerResizeCallback(callback) {
		this.resizeCallbacks.push(callback)
	}

	/**
	 * Computes the key dimensions. Should be called on resize.
	 */
	computeKeyDimensions() {
		this.pianoPositionY = getSetting("pianoPosition")
		this.whiteKeyWidth =
			// Math.max(
			// 	20,
			this.windowWidth / this.numberOfWhiteKeysShown
		// )

		this.whiteKeyHeight = Math.min(
			Math.floor(this.windowHeight * 0.25),
			Math.max(this.whiteKeyWidth * 4.5, 90)
		)
		this.blackKeyWidth = Math.floor(this.whiteKeyWidth * 0.5829787234)
		this.blackKeyHeight =
			Math.floor((this.whiteKeyHeight * 2) / 3) *
			(getSetting("blackKeyHeight") / 100)

		//Do this after computing blackKey, as its dependent on the white key size ( without adjusting for the setting )
		this.whiteKeyHeight *= getSetting("whiteKeyHeight") / 100
	}

	/**
	 * Returns the dimensions for the piano-key of the given note
	 *
	 * @param {Number} noteNumber
	 */
	getKeyDimensions(noteNumber) {
		if (!this.keyDimensions.hasOwnProperty(noteNumber)) {
			let isNoteBlack = isBlack(noteNumber)
			let x = this.getKeyX(noteNumber)

			this.keyDimensions[noteNumber] = {
				x: x,
				y: 0,
				w: isNoteBlack ? this.blackKeyWidth : this.whiteKeyWidth,
				h: isNoteBlack ? this.blackKeyHeight : this.whiteKeyHeight,
				black: isNoteBlack
			}
		}
		return this.keyDimensions[noteNumber]
	}
	getAbsolutePianoPosition() {
		let pianoSettingsRatio = getSetting("reverseNoteDirection")
			? 1 - parseInt(this.pianoPositionY) / 100
			: parseInt(this.pianoPositionY) / 100
		let y =
			this.windowHeight -
			this.whiteKeyHeight -
			Math.ceil(
				pianoSettingsRatio *
					(this.windowHeight - this.whiteKeyHeight - this.getTopHeight())
			)

		return y
	}

	/**
	 * Height covered by the menu, the progress bar and the sheet music
	 */
	getTopHeight() {
		return this.menuHeight + 24 + this.sheetHeight
	}

	/**
	 * Returns x-value  of the given Notenumber
	 *
	 * @param {Integer} noteNumber
	 */
	getKeyX(noteNumber) {
		return (
			(this.getWhiteKeyNumber(noteNumber) -
				this.getWhiteKeyNumber(this.minNoteNumber)) *
				this.whiteKeyWidth +
			(this.whiteKeyWidth - this.blackKeyWidth / 2) * isBlack(noteNumber)
		)
	}

	/**
	 * Returns the "white key index" of the note number. Ignores if the key itself is black
	 * @param {Number} noteNumber
	 */
	getWhiteKeyNumber(noteNumber) {
		return (
			noteNumber -
			Math.floor(Math.max(0, noteNumber + 11) / 12) -
			Math.floor(Math.max(0, noteNumber + 8) / 12) -
			Math.floor(Math.max(0, noteNumber + 6) / 12) -
			Math.floor(Math.max(0, noteNumber + 3) / 12) -
			Math.floor(Math.max(0, noteNumber + 1) / 12)
		)
	}

	/**
	 * Returns y value corresponding to the given time
	 *
	 * @param {Number} time
	 */
	getYForTime(time) {
		const height = this.windowHeight - this.whiteKeyHeight
		let noteToHeightConst = this.getNoteToHeightConst()
		if (time < 0) {
			noteToHeightConst /= getSetting("playedNoteFalloffSpeed")
		}

		if (getSetting("reverseNoteDirection")) {
			return (
				(time / noteToHeightConst) * height +
				this.getAbsolutePianoPosition() +
				this.whiteKeyHeight
			)
		} else {
			return (
				height -
				(time / noteToHeightConst) * height -
				(height - this.getAbsolutePianoPosition())
			)
		}
	}

	/**
     *Returns rendering x/y-location & size for the given note & time-info
     
	 * @param {Integer} noteNumber 
	 * @param {Number} currentTime
	 * @param {Number} noteStartTime
	 * @param {Number} noteEndTime
	 * @param {Number} sustainOffTime
	 */
	getNoteDimensions(
		noteNumber,
		currentTime,
		noteStartTime,
		noteEndTime,
		sustainOffTime
	) {
		const dur = noteEndTime - noteStartTime
		const isKeyBlack = isBlack(noteNumber)
		let x = this.getKeyX(noteNumber)
		let w = isKeyBlack ? this.blackKeyWidth : this.whiteKeyWidth
		let h =
			(dur / this.getNoteToHeightConst()) *
			(this.windowHeight - this.whiteKeyHeight)

		let hCorrection = 0
		let minNoteHeight = parseFloat(getSetting("minNoteHeight"))
		if (h < minNoteHeight + 2) {
			hCorrection = minNoteHeight + 2 - h
			h = minNoteHeight + 2
		}

		let rad = (getSetting("noteBorderRadius") / 100) * w
		if (h < rad * 2) {
			rad = h / 2
		}
		let y = this.getYForTime(noteEndTime - currentTime)
		let reversed = getSetting("reverseNoteDirection")
		if (reversed) {
			y -= h
		}

		let sustainY = 0
		let sustainH = 0
		if (sustainOffTime > noteEndTime) {
			sustainH =
				((sustainOffTime - noteEndTime) / this.getNoteToHeightConst()) *
				(this.windowHeight - this.whiteKeyHeight)
			sustainY = this.getYForTime(sustainOffTime - currentTime)
			if (reversed) {
				sustainY -= sustainH
			}
		}

		//adjust height/y for notes that have passed the piano / have been played
		let showSustainedNotes = getSetting("showSustainedNotes")
		let endTime = showSustainedNotes
			? Math.max(isNaN(sustainOffTime) ? 0 : sustainOffTime, noteEndTime)
			: noteEndTime

		if (showSustainedNotes) {
			if (!isNaN(sustainOffTime) && sustainOffTime < currentTime) {
				sustainY += (reversed ? -1 : 1) * this.whiteKeyHeight
			}
			if (
				!isNaN(sustainOffTime) &&
				sustainOffTime > currentTime &&
				noteEndTime < currentTime
			) {
				sustainH += this.whiteKeyHeight
				if (reversed) {
					sustainY -= this.whiteKeyHeight
				}
			}
		}

		if (endTime < currentTime) {
			let endRatio =
				(currentTime - endTime) / this.getMilisecondsDisplayedAfter()

			endRatio = Math.max(0, 1 - getSetting("noteEndedShrink") * endRatio)

			x = x + (w - w * endRatio) / 2
			w *= endRatio

			let tmpH = h
			h *= endRatio
			y += (reversed ? -1 : 1) * (tmpH - h)

			let tmpSustainH = sustainH
			sustainH *= endRatio
			sustainY +=
				(reversed ? -1 : 1) * (tmpSustainH - sustainH) +
				(reversed ? -1 : 1) * (tmpH - h)
		}
		return {
			x: x + 1,
			y: y + 1 - hCorrection,
			w: w - 2,
			h: h - 2,
			rad: rad,
			sustainH: sustainH,
			sustainY: sustainY,
			isBlack: isKeyBlack
		}
	}

	getNoteToHeightConst() {
		return getSetting("noteToHeightConst") * this.windowHeight
	}

	getSecondsDisplayedBefore() {
		let pianoPos = getSetting("pianoPosition") / 100
		return Math.ceil(((1 - pianoPos) * this.getNoteToHeightConst()) / 1000)
	}
	getSecondsDisplayedAfter() {
		return Math.ceil(this.getMilisecondsDisplayedAfter() / 1000)
	}
	getMilisecondsDisplayedAfter() {
		let pianoPos = getSetting("pianoPosition") / 100
		return (
			//Is 0 if there is no space behind the piano
			Math.max(
				1,
				pianoPos *
					(this.getNoteToHeightConst() / getSetting("playedNoteFalloffSpeed"))
			)
		)
	}

	//ZOOM
	isSmallScreen() {
		return this.windowWidth < SMALL_SCREEN_WIDTH
	}
	showAll() {
		this.setZoom(MIN_NOTE_NUMBER, MAX_NOTE_NUMBER)
	}
	/**
	 * Shows only as many keys as can be hit with a finger, starting with a C.
	 */
	showPlayableKeys() {
		const whiteKeys = Math.floor(window.innerWidth / MIN_PLAYABLE_KEY_WIDTH)
		if (whiteKeys >= NUMBER_OF_WHITE_KEYS) {
			this.showAll()
			return
		}
		const min = MIDDLE_C - 12 * Math.floor(whiteKeys / 14)
		const max =
			min +
			12 * Math.floor((whiteKeys - 1) / 7) +
			[0, 2, 4, 5, 7, 9, 11][(whiteKeys - 1) % 7]
		this.setZoom(min, Math.min(max, MAX_NOTE_NUMBER))
	}
	fitSong(range) {
		range.min = Math.max(range.min, MIN_NOTE_NUMBER)
		range.max = Math.min(range.max, MAX_NOTE_NUMBER)
		while (
			isBlack(range.min - MIN_NOTE_NUMBER) &&
			range.min > MIN_NOTE_NUMBER
		) {
			range.min--
		}
		while (
			isBlack(range.max - MIN_NOTE_NUMBER) &&
			range.max < MAX_NOTE_NUMBER
		) {
			range.max++
		}
		this.setZoom(range.min, range.max)
	}
	zoomIn() {
		this.minNoteNumber++
		this.maxNoteNumber--
		while (
			isBlack(this.minNoteNumber - MIN_NOTE_NUMBER) &&
			this.minNoteNumber < this.maxNoteNumber
		) {
			this.minNoteNumber++
		}
		while (
			isBlack(this.maxNoteNumber - MIN_NOTE_NUMBER) &&
			this.maxNoteNumber > this.minNoteNumber
		) {
			this.maxNoteNumber--
		}
		this.setZoom(this.minNoteNumber, this.maxNoteNumber)
	}
	zoomOut() {
		this.minNoteNumber--
		this.maxNoteNumber++
		while (
			isBlack(this.minNoteNumber - MIN_NOTE_NUMBER) &&
			this.minNoteNumber > MIN_NOTE_NUMBER
		) {
			this.minNoteNumber--
		}
		while (
			isBlack(this.maxNoteNumber - MIN_NOTE_NUMBER) &&
			this.maxNoteNumber < MAX_NOTE_NUMBER
		) {
			this.maxNoteNumber++
		}
		this.setZoom(
			Math.max(MIN_NOTE_NUMBER, this.minNoteNumber),
			Math.min(MAX_NOTE_NUMBER, this.maxNoteNumber)
		)
	}
	moveViewLeft() {
		if (this.minNoteNumber == MIN_NOTE_NUMBER) return
		this.minNoteNumber--
		this.maxNoteNumber--
		while (
			isBlack(this.minNoteNumber - MIN_NOTE_NUMBER) &&
			this.minNoteNumber > MIN_NOTE_NUMBER
		) {
			this.minNoteNumber--
		}
		while (isBlack(this.maxNoteNumber - MIN_NOTE_NUMBER)) {
			this.maxNoteNumber--
		}
		this.setZoom(
			Math.max(MIN_NOTE_NUMBER, this.minNoteNumber),
			this.maxNoteNumber
		)
	}
	moveViewRight() {
		if (this.maxNoteNumber == MAX_NOTE_NUMBER) return
		this.minNoteNumber++
		this.maxNoteNumber++
		while (isBlack(this.minNoteNumber - MIN_NOTE_NUMBER)) {
			this.minNoteNumber++
		}
		while (
			isBlack(this.maxNoteNumber - MIN_NOTE_NUMBER) &&
			this.maxNoteNumber < MAX_NOTE_NUMBER
		) {
			this.maxNoteNumber++
		}

		this.setZoom(
			this.minNoteNumber,
			Math.min(MAX_NOTE_NUMBER, this.maxNoteNumber)
		)
	}

	/**
	 *
	 * @param {Number} minNoteNumber
	 * @param {Number} maxNoteNumber
	 */
	setZoom(minNoteNumber, maxNoteNumber) {
		let numOfWhiteKeysInRange = 0
		for (let i = minNoteNumber; i <= maxNoteNumber; i++) {
			numOfWhiteKeysInRange += isBlack(i - MIN_NOTE_NUMBER) ? 0 : 1
		}
		this.minNoteNumber = minNoteNumber
		this.maxNoteNumber = maxNoteNumber
		this.numberOfWhiteKeysShown = numOfWhiteKeysInRange

		this.resize()
	}
}
