import { createMidiFile } from "../MidiWriter.js"
import { getPlayer, MODE_FREE } from "../player/Player.js"
import { addSong } from "../storage/SongLibrary.js"
import { downloadFile } from "../ui/BackupScreen.js"
import { DomHelper } from "../ui/DomHelper.js"
import { openSong } from "../ui/LibraryScreen.js"
import { Notification } from "../ui/Notification.js"
import { createButton, createText } from "../ui/Screen.js"

/**
 * Lets the user play without a song and record it.
 */
export class FreeMode {
	/**
	 * @param {Function} onOpenSong called after a recording was opened in the player
	 */
	constructor(onOpenSong) {
		this.onOpenSong = onOpenSong
		this.isActive = false
		this.isRecording = false
		this.recording = null
		this.bar = DomHelper.createDivWithClass("modeBar")
		this.status = createText("span", "", "modeStatus")
		this.recordButton = createButton("Record", () => this.toggleRecording())
		this.openButton = createButton("Open recording", () => this.openRecording())
		this.downloadButton = createButton("Download MIDI", () => this.download())
		this.bar.append(
			this.status,
			this.recordButton,
			this.openButton,
			this.downloadButton
		)
	}
	start() {
		const player = getPlayer()
		player.setMode(MODE_FREE)
		player.prepareInput()
		this.isActive = true
		this.removeListener = player.addInputListener({
			onNoteOn: (noteNumber, velocity) => this.onNoteOn(noteNumber, velocity),
			onNoteOff: noteNumber => this.onNoteOff(noteNumber),
			onPedal: isOn => this.onPedal(isOn)
		})
		document.body.appendChild(this.bar)
		this.timer = window.setInterval(() => this.updateBar(), 500)
		this.updateBar()
	}
	stop() {
		if (!this.isActive) return
		if (this.isRecording) this.toggleRecording()
		this.isActive = false
		this.removeListener()
		window.clearInterval(this.timer)
		this.bar.remove()
	}
	getTime() {
		return getPlayer().audioPlayer.getContextTime() * 1000 - this.startTime
	}
	toggleRecording() {
		if (!this.isActive) return
		if (this.isRecording) {
			this.isRecording = false
			Object.keys(this.openNotes).forEach(note => this.endNote(note))
			this.recording = this.notes.length
				? {
						data: createMidiFile(this.notes, this.pedals),
						name: "Recording " + new Date().toLocaleString()
				  }
				: null
		} else {
			this.isRecording = true
			this.recording = null
			this.notes = []
			this.pedals = []
			this.openNotes = {}
			//The recording starts with the first note
			this.startTime = null
		}
		this.updateBar()
	}
	onNoteOn(noteNumber, velocity) {
		if (!this.isRecording) return
		if (this.startTime === null) {
			this.startTime = getPlayer().audioPlayer.getContextTime() * 1000
		}
		this.openNotes[noteNumber] = {
			noteNumber,
			velocity: Math.max(1, Math.min(127, Math.round(velocity))),
			start: this.getTime()
		}
	}
	onNoteOff(noteNumber) {
		if (this.isRecording) this.endNote(noteNumber)
	}
	endNote(noteNumber) {
		const note = this.openNotes[noteNumber]
		if (!note) return
		delete this.openNotes[noteNumber]
		this.notes.push({ ...note, end: this.getTime() })
	}
	onPedal(isOn) {
		if (!this.isRecording || this.startTime === null) return
		this.pedals.push({ timestamp: this.getTime(), isOn })
	}
	updateBar() {
		if (this.isRecording) {
			this.status.textContent =
				this.startTime === null
					? "Recording starts with the first note"
					: `● Recording ${Math.floor(this.getTime() / 1000)}s`
		} else {
			this.status.textContent = this.recording
				? this.recording.name
				: "Play on the piano, your keyboard or a MIDI device"
		}
		this.recordButton.firstChild.textContent = this.isRecording ? "Stop" : "Record"
		this.recordButton.classList.toggle("danger", this.isRecording)
		;[this.openButton, this.downloadButton].forEach(
			button => (button.style.display = this.recording ? "" : "none")
		)
	}
	async openRecording() {
		const { name, data } = this.recording
		try {
			const song = await addSong(name, name + ".mid", data)
			if (await openSong(song)) this.onOpenSong()
		} catch (error) {
			console.error(error)
			Notification.create("Couldn't save the recording", 4000)
		}
	}
	download() {
		downloadFile(
			this.recording.data,
			this.recording.name.replace(/[/:,]/g, "-") + ".mid",
			"audio/midi"
		)
	}
}
