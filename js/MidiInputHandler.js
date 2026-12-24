import { getSetting } from "./settings/Settings.js"

const SAVE_PATH_DEVICES = "Midiano/MidiDevices"
const ALL_SOUND_OFF = 120
const SUSTAIN_PEDAL = 64

class MidiInputHandler {
	constructor() {
		this.activeInputs = {}
		this.activeOutput = null
		this.deviceChangeCallbacks = []
		this.rawNoteCallback = null
	}
	isSupported() {
		return !!navigator.requestMIDIAccess
	}
	/**
	 * Asks for access to MIDI devices. Is called when the user opens the MIDI setup, so that nobody is asked
	 * for a permission they don't need.
	 */
	async requestAccess() {
		if (!this.isSupported()) return false
		if (this.midiAccess) return true
		try {
			this.midiAccess = await navigator.requestMIDIAccess()
		} catch (error) {
			return false
		}
		this.midiAccess.onstatechange = () => {
			this.connectSavedDevices()
			this.deviceChangeCallbacks.forEach(callback => callback())
		}
		this.connectSavedDevices()
		return true
	}
	/**
	 * Reconnects devices of an earlier visit.
	 */
	async restoreDevices() {
		if (this.getSavedDevices()) await this.requestAccess()
	}
	getSavedDevices() {
		try {
			return JSON.parse(window.localStorage.getItem(SAVE_PATH_DEVICES))
		} catch (error) {
			return null
		}
	}
	saveDevices() {
		window.localStorage.setItem(
			SAVE_PATH_DEVICES,
			JSON.stringify({
				inputs: Object.keys(this.activeInputs),
				output: this.activeOutput ? this.activeOutput.id : null
			})
		)
	}
	connectSavedDevices() {
		this.releaseDisconnectedInputs()
		const saved = this.getSavedDevices()
		if (!saved) {
			//Most people have a single keyboard, so it works without choosing it first
			this.getAvailableInputDevices().forEach(device => this.addInput(device))
			return
		}
		this.getAvailableInputDevices()
			.filter(device => saved.inputs.includes(device.id))
			.forEach(device => this.connectInput(device))
		this.activeOutput =
			this.getAvailableOutputDevices().find(
				device => device.id == saved.output
			) || null
	}
	/**
	 * A keyboard that is unplugged can't tell anymore that its keys are released.
	 */
	releaseDisconnectedInputs() {
		Object.values(this.activeInputs)
			.filter(device => device.state == "disconnected")
			.forEach(device => {
				delete this.activeInputs[device.id]
				this.releaseAllCallback()
			})
	}
	addDeviceChangeCallback(callback) {
		this.deviceChangeCallbacks.push(callback)
	}
	connectInput(device) {
		this.activeInputs[device.id] = device
		device.onmidimessage = this.MIDIMessageEventHandler.bind(this)
	}
	getAvailableInputDevices() {
		try {
			return Array.from(this.midiAccess.inputs.values())
		} catch (e) {
			return []
		}
	}
	getAvailableOutputDevices() {
		try {
			return Array.from(this.midiAccess.outputs.values())
		} catch (e) {
			return []
		}
	}
	setNoteOnCallback(callback) {
		this.noteOnCallback = callback
	}
	setNoteOffCallback(callback) {
		this.noteOffCallback = callback
	}
	setReleaseAllCallback(callback) {
		this.releaseAllCallback = callback
	}
	setPedalCallback(callback) {
		this.pedalCallback = callback
	}
	/**
	 * The callback gets every pressed key before anything else. Used to pick keys in the settings.
	 */
	setRawNoteCallback(callback) {
		this.rawNoteCallback = callback
	}
	setKeyBindingCallback(callback) {
		this.keyBindingCallback = callback
	}
	addInput(device) {
		this.connectInput(device)
		this.saveDevices()
	}
	clearInput(device) {
		device.onmidimessage = null
		delete this.activeInputs[device.id]
		this.releaseAllCallback()
		this.saveDevices()
	}
	addOutput(device) {
		this.activeOutput = device
		this.saveDevices()
	}
	clearOutput(device) {
		if (this.activeOutput == device) {
			this.stopAllNotes()
			this.activeOutput = null
			this.saveDevices()
		}
	}
	isDeviceActive(device) {
		return this.activeInputs.hasOwnProperty(device.id)
	}
	isOutputDeviceActive(device) {
		return this.activeOutput == device
	}
	isInputActive() {
		return Object.keys(this.activeInputs).length > 0
	}
	isOutputActive() {
		return !!this.activeOutput
	}

	MIDIMessageEventHandler(event) {
		const [status, data1, data2] = event.data
		// Mask off the lower nibble (MIDI channel, which we don't care about)
		const type = status & 0xf0
		if (type == 0x90 && data2 > 0) {
			if (this.rawNoteCallback) {
				this.rawNoteCallback(data1 - 21)
				return
			}
			this.keyBindingCallback(data1)
			this.noteOnCallback(this.getNoteNumber(data1), data2)
		} else if (type == 0x80 || type == 0x90) {
			this.noteOffCallback(this.getNoteNumber(data1))
		} else if (type == 0xb0 && data1 == SUSTAIN_PEDAL) {
			this.pedalCallback(data2 >= 64)
		}
	}
	getNoteNumber(midiNote) {
		return midiNote - 21 + parseInt(getSetting("midiInputTranspose"))
	}
	playNote(noteNumber, velocity, noteOffVelocity, delayOn, delayOff) {
		const now = window.performance.now()
		this.activeOutput.send([0x90, noteNumber, velocity], now + delayOn)
		this.activeOutput.send(
			[0x80, noteNumber, noteOffVelocity || 0],
			now + delayOff
		)
	}
	/**
	 * Lights up a key on keyboards that support it by playing it almost silently.
	 */
	setKeyLight(noteNumber, isOn) {
		if (!this.activeOutput) return
		const channel = parseInt(getSetting("midiLightChannel")) - 1
		this.activeOutput.send([
			(isOn ? 0x90 : 0x80) | channel,
			noteNumber + 21,
			isOn ? 1 : 0
		])
	}
	stopAllNotes() {
		if (!this.activeOutput) return
		if (this.activeOutput.clear) this.activeOutput.clear()
		this.activeOutput.send([0xb0, ALL_SOUND_OFF, 0])
	}
	noteOnCallback() {}
	noteOffCallback() {}
	pedalCallback() {}
	releaseAllCallback() {}
	keyBindingCallback() {}
}
const theMidiHandler = new MidiInputHandler()
export const getMidiHandler = () => {
	return theMidiHandler
}
