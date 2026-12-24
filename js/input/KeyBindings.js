const SAVE_PATH = "Midiano/KeyBindings"
const LOWEST_BOUND_NOTE = 27 //C3
const DEFAULT_NOTE_KEYS = "1234567890qwertyuiopasdfghjklzxcvbnm"

/**
 * Everything that can be triggered by a key. "key" is the default key of the computer keyboard.
 */
export const HOTKEYS = [
	{ id: "togglePlay", label: "Pause / Unpause", key: " " },
	{ id: "restart", label: "Jump to beginning", key: "Backspace" },
	{ id: "speedUp", label: "Increase speed", key: "ArrowUp" },
	{ id: "speedDown", label: "Decrease speed", key: "ArrowDown" },
	{ id: "skipBack", label: "Skip back 3 seconds", key: "ArrowLeft" },
	{ id: "skipForward", label: "Skip forward 3 seconds", key: "ArrowRight" },
	{ id: "mute", label: "Mute / Unmute", key: "m" },
	{ id: "volumeUp", label: "Increase volume" },
	{ id: "volumeDown", label: "Decrease volume" },
	{ id: "metronome", label: "Metronome on / off", key: "n" },
	{ id: "sheet", label: "Show / hide sheet music" },
	{ id: "fitSong", label: "Fit piano to song", key: "h" },
	{ id: "showAll", label: "Show entire piano", key: "g" },
	{ id: "playalong1", label: "Toggle playalong for track 1", key: "y" },
	{ id: "playalong2", label: "Toggle playalong for track 2", key: "x" },
	{ id: "transposeUp", label: "Transpose up" },
	{ id: "transposeDown", label: "Transpose down" },
	{ id: "loopToggle", label: "Loop on / off", key: "l" },
	{ id: "loopForward", label: "Move loop forward by 1 measure" },
	{ id: "loopBack", label: "Move loop back by 1 measure" },
	{ id: "loopExpandStart", label: "Start loop 1 measure earlier" },
	{ id: "loopExpandEnd", label: "End loop 1 measure later" },
	{ id: "loopShrinkStart", label: "Start loop 1 measure later" },
	{ id: "loopShrinkEnd", label: "End loop 1 measure earlier" },
	{ id: "loopJump", label: "Jump to loop start" },
	{ id: "record", label: "Start / stop recording (Free Mode)" },
	...Array.from({ length: 10 }, (_, i) => ({
		id: "jump" + i,
		label: `Jump to ${i * 10}% of the song`,
		key: String(i)
	}))
]

const getDefaults = () => {
	const hotkeys = {}
	HOTKEYS.forEach(hotkey => {
		if (hotkey.key) hotkeys[hotkey.key] = hotkey.id
	})
	const notes = {}
	Array.from(DEFAULT_NOTE_KEYS).forEach(
		(key, index) => (notes[key] = LOWEST_BOUND_NOTE + index)
	)
	return { hotkeys, midiKeys: {}, notes }
}

const load = () => {
	try {
		return {
			...getDefaults(),
			...JSON.parse(window.localStorage.getItem(SAVE_PATH))
		}
	} catch (error) {
		return getDefaults()
	}
}

let bindings = load()
const changeCallbacks = []

const save = () => {
	window.localStorage.setItem(SAVE_PATH, JSON.stringify(bindings))
	changeCallbacks.forEach(callback => callback())
}

export const addBindingChangeCallback = callback =>
	changeCallbacks.push(callback)

export const normalizeKey = key => (key.length == 1 ? key.toLowerCase() : key)

/** Computer keys that play notes: { key: noteNumber } */
export const getNoteBindings = () => bindings.notes
export const getHotkeyForKey = key => bindings.hotkeys[key]
export const getHotkeyForMidiNote = midiNote => bindings.midiKeys[midiNote]

const getKeyOf = (map, id) => Object.keys(map).find(key => map[key] == id)
export const getKeyOfHotkey = id => getKeyOf(bindings.hotkeys, id)
export const getMidiNoteOfHotkey = id => getKeyOf(bindings.midiKeys, id)
export const getKeyOfNote = noteNumber => getKeyOf(bindings.notes, noteNumber)

/**
 * Binds a key and removes the old key of the target. Passing null as key only removes it.
 */
const bind = (map, key, target) => {
	const oldKey = getKeyOf(map, target)
	if (oldKey !== undefined) delete map[oldKey]
	if (key !== null) map[key] = target
	save()
}
export const setHotkey = (id, key) => bind(bindings.hotkeys, key, id)
export const setMidiHotkey = (id, midiNote) =>
	bind(bindings.midiKeys, midiNote, id)
export const setNoteBinding = (noteNumber, key) =>
	bind(bindings.notes, key, noteNumber)

export const resetBindings = () => {
	bindings = getDefaults()
	save()
}
export const exportBindings = () => bindings
export const importBindings = imported => {
	bindings = { ...getDefaults(), ...imported }
	save()
}
