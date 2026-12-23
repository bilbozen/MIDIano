import { getCurrentSong } from "../player/Player.js"
import { suggestFingerings } from "./Fingering.js"

/**
 * Returns the finger for a note. Changes of the user come first, then the ones of the file and at last
 * the automatic suggestion.
 */
export const getFinger = note => {
	const song = getCurrentSong()
	if (!song || !note.hand) return null
	if (!song.hasSuggestedFingerings) {
		song.hasSuggestedFingerings = true
		suggestFingerings(song)
	}
	return song.fingering[note.id] || note.finger || note.suggestedFinger || null
}
