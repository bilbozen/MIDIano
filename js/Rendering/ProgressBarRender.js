import { getSetting } from "../settings/Settings.js"
import { formatTime } from "../Util.js"
/**
 * Renders the progress bar of the song
 */
export class ProgressBarRender {
	constructor(ctx, renderDimensions) {
		this.ctx = ctx
		this.ctx.canvas.addEventListener(
			"mousemove",
			function (ev) {
				this.mouseX = ev.clientX
			}.bind(this)
		)
		this.ctx.canvas.addEventListener(
			"mouseleave",
			function (ev) {
				this.mouseX = -1000
			}.bind(this)
		)
		this.renderDimensions = renderDimensions
	}
	clear() {
		this.ctx.clearRect(0, 0, this.renderDimensions.windowWidth, 20)
	}
	/**
	 * @param {Number} end of the song in milliseconds
	 * @param {Loop} loop
	 */
	getLoopPosition(end, loop) {
		const width = this.renderDimensions.windowWidth
		return {
			startX: (loop.getStartTime() / (end / 1000)) * width,
			endX: Math.min(width, (loop.getEndTime() / (end / 1000)) * width)
		}
	}
	render(time, end, markers, loop) {
		this.ctx.clearRect(
			0,
			0,
			this.renderDimensions.windowWidth,
			this.renderDimensions.windowHeight
		)
		let ctx = this.ctx
		let progressPercent = time / (end / 1000)
		ctx.fillStyle = "rgba(80,80,80,0.8)"
		ctx.fillRect(this.renderDimensions.windowWidth * progressPercent, 0, 2, 20)
		ctx.fillStyle = "rgba(50,150,50,0.8)"
		ctx.fillRect(0, 0, this.renderDimensions.windowWidth * progressPercent, 20)

		if (loop && loop.enabled) {
			const { startX, endX } = this.getLoopPosition(end, loop)
			ctx.fillStyle = "rgba(255,160,0,0.45)"
			ctx.fillRect(startX, 0, endX - startX, 20)
			ctx.fillStyle = "rgba(255,160,0,1)"
			ctx.fillRect(startX, 0, 5, 20)
			ctx.fillRect(endX - 5, 0, 5, 20)
		}

		let isShowingAMarker = false

		if (getSetting("showMarkersTimeline")) {
			markers.forEach(marker => {
				let xPos = (marker.timestamp / end) * this.renderDimensions.windowWidth
				if (Math.abs(xPos - this.mouseX) < 10) {
					isShowingAMarker = true
					let txtWd = ctx.measureText(marker.text).width
					ctx.fillStyle = "black"
					ctx.fillText(
						marker.text,
						Math.max(
							5,
							Math.min(
								this.renderDimensions.windowWidth - txtWd - 5,
								xPos - txtWd / 2
							)
						),
						15
					)
				} else {
					ctx.strokeStyle = "black"
					ctx.lineWidth = 2
					ctx.beginPath()
					ctx.moveTo(xPos, 0)
					ctx.lineTo(xPos, 25)

					ctx.closePath()
					ctx.stroke()
				}
			})
		}

		if (!isShowingAMarker) {
			ctx.fillStyle = "rgba(0,0,0,1)"
			let showMilis = getSetting("showMiliseconds")
			let text =
				formatTime(Math.min(time, end / 1000), showMilis) +
				" / " +
				formatTime(end / 1000, showMilis)
			ctx.font = "14px Arial black"
			let wd = ctx.measureText(text).width
			ctx.fillText(text, this.renderDimensions.windowWidth / 2 - wd / 2, 15)
		}
	}
}
