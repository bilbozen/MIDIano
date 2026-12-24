import { getSetting } from "../settings/Settings.js"
import { getFinger } from "../theory/FingeringStore.js"

const BLACK_KEY_BRIGHTNESS = 0.72

const PITCH_COLORS = Array.from({ length: 12 }, (_, pitchClass) => ({
	//Neighbours on the circle of fifths get similar colors
	white: `hsl(${((pitchClass * 7) % 12) * 30}, 75%, 58%)`,
	black: `hsl(${((pitchClass * 7) % 12) * 30}, 75%, 45%)`
}))
const FINGER_COLORS = {
	1: { white: "#ef5350", black: "#c62828" },
	2: { white: "#ffa726", black: "#ef6c00" },
	3: { white: "#ffee58", black: "#f9a825" },
	4: { white: "#66bb6a", black: "#2e7d32" },
	5: { white: "#42a5f5", black: "#1565c0" }
}

/**
 * The color of the notes the user plays, slightly darker for black keys.
 */
export const getInputNoteColor = isBlack => {
	const color = getSetting("inputNoteColor")
	const channels = color.match(/^rgba?\(([^)]+)\)$/)
	if (!isBlack || !channels) return color
	const [red, green, blue, alpha = 1] = channels[1].split(",").map(parseFloat)
	const darken = channel => Math.round(channel * BLACK_KEY_BRIGHTNESS)
	return `rgba(${darken(red)},${darken(green)},${darken(blue)},${alpha})`
}

export const getNoteColor = (note, isBlack, trackColor) => {
	let color = trackColor
	switch (getSetting("noteColorMode")) {
		case "Pitch":
			color = PITCH_COLORS[(note.noteNumber + 21 + 120) % 12]
			break
		case "Finger":
			color = FINGER_COLORS[getFinger(note)] || trackColor
			break
	}
	return isBlack ? color.black : color.white
}
