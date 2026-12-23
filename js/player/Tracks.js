import { CONST } from "../data/CONST.js"

var theTracks = {}
export const getTracks = () => {
	return theTracks
}
export const getTrack = trackId => {
	return theTracks[trackId]
}
/**
 * @param {Array} activeTracks
 * @param {Object} savedTracks settings the user made for this song earlier
 */
export const setupTracks = (activeTracks, savedTracks = {}) => {
	theTracks = {}
	activeTracks.forEach((track, trackId) => {
		theTracks[trackId] = {
			draw: true,
			color: { ...CONST.TRACK_COLORS[trackId % CONST.TRACK_COLORS.length] },
			volume: 100,
			name: track.name || "Track " + (trackId + 1),
			requiredToPlay: false,
			...savedTracks[trackId],
			index: trackId
		}
	})
}

/**
 * The part of the tracks that is saved per song
 */
export const getTrackSettings = () => {
	const settings = {}
	Object.keys(theTracks).forEach(trackId => {
		const { draw, color, volume, requiredToPlay } = theTracks[trackId]
		settings[trackId] = { draw, color, volume, requiredToPlay }
	})
	return settings
}

export const isTrackRequiredToPlay = trackId => {
	return theTracks[trackId].requiredToPlay
}

export const isAnyTrackPlayalong = () => {
	return (
		Object.keys(theTracks).filter(trackId => theTracks[trackId].requiredToPlay)
			.length > 0
	)
}

export const getTrackVolume = trackId => {
	return theTracks[trackId].volume
}

export const isTrackDrawn = trackId => {
	return theTracks[trackId] && theTracks[trackId].draw
}

export const getTrackColor = trackId => {
	return theTracks[trackId] ? theTracks[trackId].color : "rgba(0,0,0,0)"
}

export const setTrackColor = (trackId, colorId, color) => {
	theTracks[trackId].color[colorId] = color
}
