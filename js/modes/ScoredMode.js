import { getPlayer, MODE_SCORED } from "../player/Player.js"
import { getSetting } from "../settings/Settings.js"
import { getBestScore, saveScore } from "../storage/SongLibrary.js"
import { DomHelper } from "../ui/DomHelper.js"
import { createButton, createSelect, createText, Screen } from "../ui/Screen.js"
import { Notification } from "../ui/Notification.js"
import { Scoring } from "./Scoring.js"

const HANDS = {
	both: "Both hands",
	right: "Right hand",
	left: "Left hand"
}

/**
 * The user plays along without the song waiting and gets a score at the end.
 */
export class ScoredMode {
	/**
	 * @param {Function} onExit called when the user goes back to the main menu
	 */
	constructor(onExit) {
		this.onExit = onExit
		this.hands = "both"
		this.speed = 1
		this.bar = DomHelper.createDivWithClass("modeBar")
		this.status = createText("span", "", "modeStatus")
		this.feedback = createText("b", "", "modeFeedback")
		this.pauseButton = createButton("Pause", () => this.togglePause())
		this.bar.append(
			this.status,
			this.feedback,
			this.pauseButton,
			createButton("Restart", () => this.start()),
			createButton("Abandon run", () => this.leave())
		)
	}
	/**
	 * Shows the options before the song starts.
	 */
	async showStart() {
		const song = getPlayer().song
		if (this.screen) this.screen.hide()
		this.screen = new Screen(song.name, { onClose: this.onExit })
		const best = createText("p", "", "bigText")
		const updateBest = async () => {
			const score = await getBestScore(song.id, this.hands)
			best.textContent = score
				? `Best: ${score.percent}% at ${Math.round(score.speed * 100)}% speed`
				: "No score yet"
		}
		this.screen.add(
			createText("p", "Play the notes when they reach the piano. The song doesn't wait for you."),
			createSelect(
				"Hands",
				Object.keys(HANDS).map(value => ({ value, text: HANDS[value] })),
				this.hands,
				value => {
					this.hands = value
					updateBest()
				}
			),
			createSelect(
				"Speed",
				[0.5, 0.75, 1, 1.25, 1.5].map(value => ({ value, text: value * 100 + "%" })),
				this.speed,
				value => (this.speed = parseFloat(value))
			),
			best,
			createButton("Start", () => this.start(), "primary")
		)
		this.screen.open()
		updateBest()
	}
	isOwnNote(note) {
		return note.channel != 9 && (this.hands == "both" || note.hand == this.hands)
	}
	start() {
		const player = getPlayer()
		const notes = player.song
			.getNoteSequence()
			.filter(
				note =>
					this.isOwnNote(note) && note.noteNumber >= 0 && note.noteNumber <= 87
			)
		if (!notes.length) {
			Notification.create("There are no notes for this hand", 2500)
			return
		}
		this.stop()
		this.screen.hide()
		player.setMode(MODE_SCORED)
		player.prepareInput()
		player.setSpeed(this.speed)
		player.stop()
		player.isPlayedByUser = note => this.isOwnNote(note)
		player.onSongEnd = () => this.finish()
		this.scoring = new Scoring(notes, player.playbackSpeed)
		this.removeListener = player.addInputListener({
			onNoteOn: noteNumber => this.onNoteOn(noteNumber)
		})
		document.body.appendChild(this.bar)
		this.feedback.textContent = ""
		this.updateTimer = window.setInterval(() => this.update(), 100)
		player.startPlay()
		this.update()
	}
	onNoteOn(noteNumber) {
		if (getPlayer().paused) return
		const offset = parseInt(getSetting("midiInputOffset"))
		const rating = this.scoring.onNotePlayed(
			noteNumber,
			(getPlayer().getExactTime() * 1000) - offset * getPlayer().playbackSpeed
		)
		this.feedback.textContent = rating
		this.feedback.dataset.rating = rating
		this.update()
	}
	update() {
		this.scoring.update(getPlayer().getTime() * 1000 - 100)
		const { counts, combo } = this.scoring
		const hits = counts.perfect + counts.good + counts.okay
		this.status.textContent = `${hits} hit · ${counts.missed} missed · ${counts.wrong} wrong · Combo ${combo}`
		this.pauseButton.firstChild.textContent = getPlayer().paused
			? "Continue"
			: "Pause"
	}
	togglePause() {
		if (getPlayer().paused) getPlayer().resume()
		else getPlayer().pause()
		this.update()
	}
	async finish() {
		this.scoring.update(Infinity)
		const result = this.scoring.getResult()
		this.stop()
		const songId = getPlayer().song.id
		const isBest = await saveScore(songId, this.hands, result)
		this.showResult(result, isBest)
	}
	showResult({ percent, counts, bestCombo, total }, isBest) {
		this.screen = new Screen(getPlayer().song.name, { onClose: this.onExit })
		const table = DomHelper.createDivWithClass("resultTable")
		const rows = {
			Perfect: counts.perfect,
			Good: counts.good,
			Okay: counts.okay,
			Missed: counts.missed,
			"Wrong keys": counts.wrong,
			"Best combo": bestCombo,
			"Notes in total": total
		}
		Object.keys(rows).forEach(label =>
			table.append(createText("span", label), createText("b", rows[label]))
		)
		this.screen.add(
			createText("p", percent + "%", "score"),
			createText("p", isBest ? "New best score!" : "", "bigText"),
			table,
			createButton("Play again", () => this.showStart(), "primary")
		)
		this.screen.open()
	}
	leave() {
		this.stop()
		this.onExit()
	}
	stop() {
		window.clearInterval(this.updateTimer)
		if (this.removeListener) this.removeListener()
		this.removeListener = null
		getPlayer().onSongEnd = null
		getPlayer().isPlayedByUser = () => false
		getPlayer().pause()
		this.bar.remove()
	}
}
