import { DomHelper } from "../ui/DomHelper.js"
import { getSetting } from "../settings/Settings.js"
import { isBlack } from "../Util.js"
import { getNoteName } from "../theory/Keys.js"
import { getNoteBindings } from "../input/KeyBindings.js"
/**
 * Class to render the piano (and the colored keys played on the piano)
 */
export class PianoRender {
	constructor(renderDimensions) {
		this.renderDimensions = renderDimensions
		this.renderDimensions.registerResizeCallback(this.resize.bind(this))
		this.clickCallback = null
		this.keysByPointer = {}
		this.songKey = 0

		this.resize()
	}
	/**
	 * Resize canvases and redraw piano.
	 */
	resize() {
		this.keyGradient = null
		this.resizeCanvases()
		this.drawPiano(this.ctxWhite, this.ctxBlack)
	}
	/**
	 * pass listeners that are called with the note number as argument when piano canvas is clicked.
	 * @param {Function} onNoteOn
	 * @param {Function} onNoteOff
	 */
	setPianoInputListeners(onNoteOn, onNoteOff) {
		this.onNoteOn = onNoteOn
		this.onNoteOff = onNoteOff
	}
	/**
	 * Register a callback to trigger when user clicks the piano Canvas. Callback is called with
	 */
	setClickCallback(callback) {
		this.clickCallback = callback
	}
	getAllCanvases() {
		return [
			this.getPianoCanvasWhite(),
			this.getPlayedKeysWhite(),
			this.getPianoCanvasBlack(),
			this.getPlayedKeysBlack()
		]
	}

	/**
	 * Resizes all piano canvases.
	 */
	resizeCanvases() {
		this.getAllCanvases().forEach(canvas => {
			DomHelper.setCanvasSize(
				canvas,
				this.renderDimensions.windowWidth,
				Math.max(
					this.renderDimensions.whiteKeyHeight,
					this.renderDimensions.blackKeyHeight
				)
			)
		})
		this.repositionCanvases()
	}

	repositionCanvases() {
		this.getAllCanvases().forEach(canvas => {
			canvas.style.top = this.renderDimensions.getAbsolutePianoPosition() + "px"
		})
	}
	/**
	 *
	 * @param {Integer} noteNumber
	 */
	drawActiveInputKey(noteNumber, color) {
		let dim = this.renderDimensions.getKeyDimensions(noteNumber)
		let isKeyBlack = isBlack(noteNumber)
		let ctx = isKeyBlack ? this.playedKeysCtxBlack : this.playedKeysCtxWhite

		if (isKeyBlack) {
			this.drawBlackKey(ctx, dim, color, true)
		} else {
			this.drawWhiteKey(ctx, dim, color, true)
		}
	}

	drawActiveKey(renderInfo, color) {
		let dim = this.renderDimensions.getKeyDimensions(renderInfo.noteNumber)
		let isKeyBlack = renderInfo.isBlack
		let ctx = isKeyBlack ? this.playedKeysCtxBlack : this.playedKeysCtxWhite

		ctx.fillStyle = color
		if (isKeyBlack) {
			this.drawBlackKey(ctx, dim, color)
		} else {
			this.drawWhiteKey(ctx, dim, color)
		}
	}

	clearPlayedKeysCanvases() {
		this.playedKeysCtxWhite.clearRect(
			0,
			0,
			this.renderDimensions.windowWidth,
			Math.max(
				this.renderDimensions.whiteKeyHeight,
				this.renderDimensions.blackKeyHeight
			)
		)
		this.playedKeysCtxBlack.clearRect(
			0,
			0,
			this.renderDimensions.windowWidth,
			Math.max(
				this.renderDimensions.whiteKeyHeight,
				this.renderDimensions.blackKeyHeight
			)
		)
	}

	drawPiano(ctxWhite, ctxBlack) {
		ctxWhite.clearRect(
			0,
			0,
			this.renderDimensions.windowWidth,
			Math.max(
				this.renderDimensions.whiteKeyHeight,
				this.renderDimensions.blackKeyHeight
			)
		)
		ctxBlack.clearRect(
			0,
			0,
			this.renderDimensions.windowWidth,
			Math.max(
				this.renderDimensions.whiteKeyHeight,
				this.renderDimensions.blackKeyHeight
			)
		)
		//Background
		ctxWhite.fillStyle = "rgba(0,0,0,1)"
		ctxWhite.fillRect(
			0,
			5,
			this.renderDimensions.windowWidth,
			this.renderDimensions.whiteKeyHeight
		)

		this.drawWhiteKeys(ctxWhite)
		if (getSetting("showKeyNamesOnPianoWhite")) {
			this.drawWhiteKeyNames(ctxWhite)
		}
		this.drawBlackKeys(ctxBlack)
		if (getSetting("showKeyNamesOnPianoBlack")) {
			this.drawBlackKeyNames(ctxBlack)
		}
		if (getSetting("showKeyBindings")) {
			this.drawKeyBindings(ctxBlack)
		}

		//velvet
		ctxWhite.strokeStyle = "rgba(155,50,50,1)"
		ctxWhite.shadowColor = "rgba(155,50,50,1)"
		ctxWhite.shadowOffsetY = 2
		ctxWhite.shadowBlur = 2
		ctxWhite.lineWidth = 4
		ctxWhite.beginPath()
		ctxWhite.moveTo(this.renderDimensions.windowWidth, 2)
		ctxWhite.lineTo(0, 2)
		ctxWhite.closePath()
		ctxWhite.stroke()
		ctxWhite.shadowColor = "rgba(0,0,0,0)"
		ctxWhite.shadowBlur = 0
	}

	drawWhiteKeys(ctxWhite) {
		for (
			let i = Math.max(0, this.renderDimensions.minNoteNumber);
			i <= this.renderDimensions.maxNoteNumber;
			i++
		) {
			let dims = this.renderDimensions.getKeyDimensions(i)
			if (!isBlack(i)) {
				this.drawWhiteKey(ctxWhite, dims, "rgba(255,255,255,1)")
			}
		}
	}

	drawBlackKeys(ctxBlack) {
		for (
			let i = Math.max(0, this.renderDimensions.minNoteNumber);
			i <= this.renderDimensions.maxNoteNumber;
			i++
		) {
			let dims = this.renderDimensions.getKeyDimensions(i)
			if (isBlack(i)) {
				this.drawBlackKey(ctxBlack, dims, "black", true)
			}
		}
	}
	drawWhiteKeyNames(ctx) {
		ctx.fillStyle = "black"
		const fontSize = this.renderDimensions.whiteKeyWidth / 2.2
		ctx.font = fontSize + "px Arial black"
		for (
			let i = Math.max(0, this.renderDimensions.minNoteNumber);
			i <= this.renderDimensions.maxNoteNumber;
			i++
		) {
			let dims = this.renderDimensions.getKeyDimensions(i)
			if (!isBlack(i)) {
				let txt = getNoteName(i + 21, getSetting("noteNameMode"), this.songKey)
				let txtWd = ctx.measureText(txt).width
				ctx.fillText(
					txt,
					dims.x + dims.w / 2 - txtWd / 2,
					this.renderDimensions.whiteKeyHeight - fontSize / 3
				)
			}
		}
	}
	drawBlackKeyNames(ctx) {
		ctx.fillStyle = "white"
		const fontSize = this.renderDimensions.blackKeyWidth / 2.1
		ctx.font = Math.ceil(fontSize) + "px Arial black"
		for (
			let i = Math.max(0, this.renderDimensions.minNoteNumber);
			i <= this.renderDimensions.maxNoteNumber;
			i++
		) {
			let dims = this.renderDimensions.getKeyDimensions(i)
			if (isBlack(i)) {
				let txt = getNoteName(i + 21, getSetting("noteNameMode"), this.songKey)
				let txtWd = ctx.measureText(txt).width
				ctx.fillText(
					txt,
					dims.x + dims.w / 2 - txtWd / 2,
					this.renderDimensions.blackKeyHeight - 2
				)
			}
		}
	}
	/**
	 * Shows which key of the computer keyboard plays which note.
	 */
	drawKeyBindings(ctx) {
		const bindings = getNoteBindings()
		ctx.textAlign = "center"
		Object.keys(bindings).forEach(key => {
			const noteNumber = bindings[key]
			if (
				noteNumber < this.renderDimensions.minNoteNumber ||
				noteNumber > this.renderDimensions.maxNoteNumber
			) {
				return
			}
			const dims = this.renderDimensions.getKeyDimensions(noteNumber)
			const fontSize = Math.min(18, dims.w * 0.8)
			ctx.font = "bold " + fontSize + "px sans-serif"
			ctx.fillStyle = isBlack(noteNumber) ? "#ffcc80" : "#bf360c"
			ctx.fillText(
				key.toUpperCase(),
				dims.x + dims.w / 2,
				isBlack(noteNumber)
					? dims.h * 0.5
					: dims.h - this.renderDimensions.whiteKeyWidth / 2 - 8
			)
		})
		ctx.textAlign = "left"
	}
	/**
	 * Draws a dot on a key that the user should press.
	 */
	drawKeyMark(noteNumber, color) {
		const dims = this.renderDimensions.getKeyDimensions(noteNumber)
		const ctx = isBlack(noteNumber)
			? this.playedKeysCtxBlack
			: this.playedKeysCtxWhite
		ctx.beginPath()
		ctx.arc(
			dims.x + dims.w / 2,
			dims.h * (isBlack(noteNumber) ? 0.75 : 0.72),
			Math.max(3, dims.w * 0.3),
			0,
			Math.PI * 2
		)
		ctx.fillStyle = color
		ctx.strokeStyle = "white"
		ctx.lineWidth = 2
		ctx.fill()
		ctx.stroke()
	}
	/**
	 *
	 * @param {CanvasRenderingContext2D} ctx
	 * @param {Dimensions} dims
	 */
	drawWhiteKey(ctx, dims, color) {
		let radius = Math.ceil(this.renderDimensions.whiteKeyWidth / 20)
		let x = dims.x
		let y = Math.floor(dims.y) + 6
		let height = Math.floor(dims.h) - 8
		let width = dims.w

		this.getWhiteKeyPath(ctx, x, y, width, height, radius)

		ctx.fillStyle = color
		ctx.fill()

		ctx.fillStyle = this.getKeyGradient(ctx)
		ctx.fill()

		ctx.closePath()
	}
	getKeyGradient(ctx) {
		if (this.keyGradient == null) {
			this.keyGradient = ctx.createLinearGradient(
				this.renderDimensions.windowWidth / 2,
				0,
				this.renderDimensions.windowWidth / 2,
				this.renderDimensions.whiteKeyHeight
			)
			this.keyGradient.addColorStop(0, "rgba(0,0,0,1)")
			this.keyGradient.addColorStop(1, "rgba(255,255,255,0.5)")
		}
		return this.keyGradient
	}
	getWhiteKeyPath(ctx, x, y, width, height, radius) {
		ctx.beginPath()
		ctx.moveTo(x + 1, y)
		ctx.lineTo(x - 1 + width, y)
		ctx.lineTo(x - 1 + width, y + height - radius)
		ctx.lineTo(x - 1 + width - radius, y + height)
		ctx.lineTo(x + 1 + radius, y + height)
		ctx.lineTo(x + 1, y + height - radius)
		ctx.lineTo(x + 1, y)
	}

	strokeWhiteKey(dims, color) {
		let radius = Math.ceil(this.renderDimensions.whiteKeyWidth / 20)
		let x = dims.x
		let y = Math.floor(dims.y) + 6
		let height = Math.floor(dims.h) - 8
		let width = dims.w
		let ctx = this.playedKeysCtxWhite

		this.getWhiteKeyPath(ctx, x, y, width, height, radius)
		ctx.strokeStyle = "black"
		ctx.lineWidth = 50
		ctx.fill()
		ctx.closePath()
	}
	/**
	 *
	 * @param {CanvasRenderingContext2D} ctx
	 * @param {Dimensions} dims
	 */
	drawBlackKey(ctx, dims, color, noShadow) {
		let radiusTop = 0 //this.renderDimensions.blackKeyWidth / 15
		let radiusBottom = this.renderDimensions.blackKeyWidth / 8
		let x = dims.x
		let y = dims.y + 6
		let height = dims.h
		let width = dims.w
		color = color || "black"

		this.getBlackKeyPath(ctx, x, y, radiusTop, width, height, radiusBottom)

		ctx.fillStyle = color
		ctx.fill()
		if (!noShadow) {
			ctx.fillStyle = this.getKeyGradient()
			ctx.fill()
		}
		ctx.closePath()
	}
	strokeBlackKey(dims, color) {
		let radiusTop = 0 //this.renderDimensions.blackKeyWidth / 15
		let radiusBottom = this.renderDimensions.blackKeyWidth / 8
		let x = dims.x
		let y = dims.y + 6
		let height = dims.h
		let width = dims.w
		let ctx = this.playedKeysCtxBlack
		color = color || "white"

		this.getBlackKeyPath(ctx, x, y, radiusTop, width, height, radiusBottom)

		ctx.strokeStyle = color
		ctx.stroke()
		ctx.closePath()
	}

	getBlackKeyPath(ctx, x, y, radiusTop, width, height, radiusBottom) {
		ctx.beginPath()
		ctx.moveTo(x + 1, y + radiusTop)
		ctx.lineTo(x + 1 + radiusTop, y)
		ctx.lineTo(x - 1 - radiusTop + width, y)
		ctx.lineTo(x - 1 + width, y + radiusTop)
		ctx.lineTo(x - 1 + width, y + height - radiusBottom)
		ctx.lineTo(x - 1 + width - radiusBottom, y + height)
		ctx.lineTo(x + 1 + radiusBottom, y + height)
		ctx.lineTo(x + 1, y + height - radiusBottom)
		ctx.lineTo(x + 1, y)
	}

	getPianoCanvasWhite() {
		if (!this.pianoCanvasWhite) {
			this.pianoCanvasWhite = DomHelper.createCanvas(
				this.renderDimensions.windowWidth,
				Math.max(
					this.renderDimensions.whiteKeyHeight,
					this.renderDimensions.blackKeyHeight
				),
				{
					position: "absolute",
					left: "0px",
					zIndex: 99
				}
			)
			this.pianoCanvasWhite.className = "pianoCanvas"
			document.body.appendChild(this.pianoCanvasWhite)
			this.ctxWhite = this.pianoCanvasWhite.getContext("2d")
		}
		return this.pianoCanvasWhite
	}
	getPlayedKeysWhite() {
		if (!this.playedKeysCanvasWhite) {
			this.playedKeysCanvasWhite = DomHelper.createCanvas(
				this.renderDimensions.windowWidth,
				Math.max(
					this.renderDimensions.whiteKeyHeight,
					this.renderDimensions.blackKeyHeight
				),
				{
					position: "absolute",
					left: "0px",
					zIndex: 99
				}
			)
			this.playedKeysCanvasWhite.className = "pianoCanvas"
			document.body.appendChild(this.playedKeysCanvasWhite)
			this.playedKeysCtxWhite = this.playedKeysCanvasWhite.getContext("2d")
		}
		return this.playedKeysCanvasWhite
	}
	getPianoCanvasBlack() {
		if (!this.pianoCanvasBlack) {
			this.pianoCanvasBlack = DomHelper.createCanvas(
				this.renderDimensions.windowWidth,
				Math.max(
					this.renderDimensions.whiteKeyHeight,
					this.renderDimensions.blackKeyHeight
				),
				{
					position: "absolute",
					left: "0px",
					zIndex: 99,
					boxShadow: "0px 0px 15px 15px rgba(0,0,0,0.4)"
				}
			)
			this.pianoCanvasBlack.className = "pianoCanvas"
			document.body.appendChild(this.pianoCanvasBlack)
			this.ctxBlack = this.pianoCanvasBlack.getContext("2d")
		}
		return this.pianoCanvasBlack
	}
	getPlayedKeysBlack() {
		if (!this.playedKeysCanvasBlack) {
			this.playedKeysCanvasBlack = DomHelper.createCanvas(
				this.renderDimensions.windowWidth,
				Math.max(
					this.renderDimensions.whiteKeyHeight,
					this.renderDimensions.blackKeyHeight
				),
				{
					position: "absolute",
					left: "0px",
					zIndex: 99
				}
			)
			this.playedKeysCanvasBlack.className = "pianoCanvas"
			document.body.appendChild(this.playedKeysCanvasBlack)
			this.playedKeysCtxBlack = this.playedKeysCanvasBlack.getContext("2d")

			const canvas = this.playedKeysCanvasBlack
			canvas.style.touchAction = "none"
			canvas.addEventListener("pointerdown", ev => {
				ev.preventDefault()
				canvas.setPointerCapture(ev.pointerId)
				this.updatePointer(ev, true)
			})
			canvas.addEventListener("pointermove", ev => {
				if (this.keysByPointer.hasOwnProperty(ev.pointerId)) {
					this.updatePointer(ev, true)
				}
			})
			;["pointerup", "pointercancel"].forEach(type =>
				canvas.addEventListener(type, ev => this.updatePointer(ev, false))
			)
			//Prevents text selection and the magnifier on iOS
			canvas.addEventListener("touchstart", ev => ev.preventDefault(), {
				passive: false
			})
		}
		return this.playedKeysCanvasBlack
	}
	/**
	 * Every finger (or the mouse) can press one key at a time.
	 */
	updatePointer(ev, isDown) {
		if (!getSetting("clickablePiano")) return
		const { x, y } = this.getCanvasPosFromMouseEvent(ev)
		const oldKey = this.keysByPointer.hasOwnProperty(ev.pointerId)
			? this.keysByPointer[ev.pointerId]
			: -1
		const newKey = isDown ? this.getKeyAtPos(x, y) : -1
		if (oldKey != newKey) {
			if (oldKey >= 0) this.onNoteOff(oldKey)
			if (newKey >= 0) this.onNoteOn(newKey)
		}
		if (isDown) this.keysByPointer[ev.pointerId] = newKey
		else delete this.keysByPointer[ev.pointerId]
	}
	getKeyAtPos(x, y) {
		let clickedKey = -1
		for (
			let i = this.renderDimensions.minNoteNumber;
			i <= this.renderDimensions.maxNoteNumber;
			i++
		) {
			let dims = this.renderDimensions.getKeyDimensions(i)
			if (x >= dims.x && x < dims.x + dims.w) {
				if (y > dims.y && y < dims.y + dims.h) {
					if (clickedKey == -1) {
						clickedKey = i
					} else if (isBlack(i) && !isBlack(clickedKey)) {
						clickedKey = i
						break
					}
				}
			}
		}
		return clickedKey
	}
	getCanvasPosFromMouseEvent(ev) {
		return {
			x: ev.clientX,
			y: ev.clientY - this.renderDimensions.getAbsolutePianoPosition()
		}
	}
	setSongKey(key) {
		this.songKey = key
		this.resize()
	}
}
