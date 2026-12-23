const RATINGS = [
	{ name: "perfect", maxDifference: 60, points: 100 },
	{ name: "good", maxDifference: 120, points: 75 },
	{ name: "okay", maxDifference: 220, points: 50 }
]
const WRONG_NOTE_PENALTY = 25

/**
 * Compares the played notes with the expected ones. All times are in ms of real time, independent of the
 * playback speed.
 */
export class Scoring {
	/**
	 * @param {Array} notes [{ noteNumber, timestamp }] sorted by timestamp
	 * @param {Number} speed
	 */
	constructor(notes, speed) {
		this.speed = speed
		this.expected = notes.map(note => ({
			noteNumber: note.noteNumber,
			time: note.timestamp / speed,
			rating: null
		}))
		this.counts = { perfect: 0, good: 0, okay: 0, missed: 0, wrong: 0 }
		this.combo = 0
		this.bestCombo = 0
		this.firstOpen = 0
	}
	/**
	 * @returns {String} name of the rating
	 */
	onNotePlayed(noteNumber, songTimeMs) {
		const time = songTimeMs / this.speed
		this.update(songTimeMs)
		const maxDifference = RATINGS[RATINGS.length - 1].maxDifference
		let closest = null
		for (let i = this.firstOpen; i < this.expected.length; i++) {
			const note = this.expected[i]
			if (note.time - time > maxDifference) break
			if (note.rating || note.noteNumber != noteNumber) continue
			if (
				!closest ||
				Math.abs(note.time - time) < Math.abs(closest.time - time)
			) {
				closest = note
			}
		}
		if (!closest) {
			this.counts.wrong++
			this.combo = 0
			return "wrong"
		}
		const difference = Math.abs(closest.time - time)
		const rating = RATINGS.find(({ maxDifference }) => difference <= maxDifference)
		closest.rating = rating.name
		this.counts[rating.name]++
		this.combo++
		this.bestCombo = Math.max(this.bestCombo, this.combo)
		return rating.name
	}
	/**
	 * Marks notes as missed that can't be hit anymore.
	 */
	update(songTimeMs) {
		const time = songTimeMs / this.speed
		const maxDifference = RATINGS[RATINGS.length - 1].maxDifference
		while (
			this.firstOpen < this.expected.length &&
			this.expected[this.firstOpen].time + maxDifference < time
		) {
			const note = this.expected[this.firstOpen++]
			if (!note.rating) {
				note.rating = "missed"
				this.counts.missed++
				this.combo = 0
			}
		}
	}
	getPoints() {
		return RATINGS.reduce(
			(sum, { name, points }) => sum + this.counts[name] * points,
			-this.counts.wrong * WRONG_NOTE_PENALTY
		)
	}
	/**
	 * Final score between 0 and 100
	 */
	getPercent() {
		if (!this.expected.length) return 0
		return Math.max(0, Math.round(this.getPoints() / this.expected.length))
	}
	getResult() {
		return {
			percent: this.getPercent(),
			counts: { ...this.counts },
			bestCombo: this.bestCombo,
			total: this.expected.length,
			speed: this.speed
		}
	}
}
