import { getSetting } from "../settings/Settings.js"

/**
 * Repeats a range of measures. Start and end are measure indices, both are part of the loop.
 */
export class Loop {
	constructor(song, saved = {}) {
		this.song = song
		this.enabled = !!saved.enabled
		//Whether the user chose the measures, or they are only the default
		this.isChosen = !!saved.isChosen
		this.start = 0
		this.end = 0
		this.setRange(
			saved.start || 0,
			saved.hasOwnProperty("end") ? saved.end : Math.min(3, this.getLast())
		)
	}
	getLast() {
		return this.song.getMeasures().length - 1
	}
	setRange(start, end) {
		const last = this.getLast()
		this.start = Math.max(0, Math.min(last, Math.round(start) || 0))
		this.end = Math.max(this.start, Math.min(last, Math.round(end) || 0))
	}
	/**
	 * Lets the loop start at the given measure and keeps its length if possible.
	 */
	moveTo(measure) {
		this.setRange(measure, measure + this.end - this.start)
	}
	/**
	 * Moves the loop without changing its length.
	 */
	move(measures) {
		const length = this.end - this.start
		const start = Math.max(
			0,
			Math.min(this.getLast() - length, this.start + measures)
		)
		this.setRange(start, start + length)
	}
	getStartTime() {
		return this.song.getMeasures()[this.start].start / 1000
	}
	getEndTime() {
		return this.song.getMeasures()[this.end].end / 1000
	}
	/**
	 * Notes that are played by hand often start slightly before the measure they belong to.
	 */
	containsNote(note) {
		const tolerance = 30
		return (
			note.timestamp >= this.getStartTime() * 1000 - tolerance &&
			note.timestamp < this.getEndTime() * 1000 - tolerance
		)
	}
	isNoteMuted(note) {
		return (
			this.enabled && getSetting("loopMuteOutside") && !this.containsNote(note)
		)
	}
	toJSON() {
		return {
			enabled: this.enabled,
			isChosen: this.isChosen,
			start: this.start,
			end: this.end
		}
	}
}
