import { FONT } from "../Util.js"
import { getSetting } from "../settings/Settings.js"
import { findChords } from "../theory/Chords.js"
import { getNoteName } from "../theory/Keys.js"
import { getFinger } from "../theory/FingeringStore.js"
import { isTrackDrawn } from "../player/Tracks.js"

/**
 * Writes note names, fingerings and chord names on the falling notes.
 */
export class NoteLabelRender {
	constructor(ctx, renderDimensions) {
		this.ctx = ctx
		this.renderDimensions = renderDimensions
		this.chordCache = {}
	}
	render(time, song, renderInfosByTrack) {
		this.ctx.save()
		this.ctx.textAlign = "center"
		this.ctx.textBaseline = "alphabetic"
		if (getSetting("noteLabels") != "None") {
			this.drawNoteLabels(song, renderInfosByTrack)
		}
		if (getSetting("showChordNames")) this.drawChordNames(time, song)
		this.ctx.restore()
	}
	drawNoteLabels(song, renderInfosByTrack) {
		const showFingers = getSetting("noteLabels") == "Fingering"
		const mode = getSetting("noteNameMode")
		const key = song.getKeySignatures()[0].key
		const pianoY = this.renderDimensions.getAbsolutePianoPosition()
		const isReversed = getSetting("reverseNoteDirection")
		this.ctx.font = `bold ${getSetting("noteLabelSize")}px ${FONT}`
		this.ctx.lineWidth = 3
		this.ctx.strokeStyle = "rgba(0,0,0,0.75)"
		this.ctx.fillStyle = "white"

		Object.keys(renderInfosByTrack).forEach(trackId => {
			const { white, black } = renderInfosByTrack[trackId]
			white.concat(black).forEach(info => {
				if (info.noteDoneRatio >= 1) return
				const text = showFingers
					? getFinger(info.note)
					: getNoteName(info.noteNumber + 21, mode, key)
				if (!text) return
				//Stays visible above the piano while the note is played
				const y = isReversed
					? Math.max(info.y, pianoY + this.renderDimensions.whiteKeyHeight) + 16
					: Math.min(info.y + info.h, pianoY) - 4
				this.ctx.strokeText(text, info.x + info.w / 2, y)
				this.ctx.fillText(text, info.x + info.w / 2, y)
			})
		})
	}
	drawChordNames(time, song) {
		const { ctx, renderDimensions } = this
		const top = renderDimensions.getTopHeight()
		const pianoY = renderDimensions.getAbsolutePianoPosition()
		ctx.font = `bold ${getSetting("chordLabelSize")}px ${FONT}`
		ctx.lineWidth = 4
		ctx.strokeStyle = "rgba(0,0,0,0.8)"
		ctx.fillStyle = "#ffe082"
		this.getChords(song).forEach((chords, trackId) => {
			if (!isTrackDrawn(trackId)) return
			chords.forEach(chord => {
				const y = renderDimensions.getYForTime(chord.timestamp - time * 1000)
				if (y < top || y > pianoY || chord.timestamp < time * 1000) return
				const keys = chord.notes.map(note =>
					renderDimensions.getKeyDimensions(note.noteNumber)
				)
				const right = Math.max(...keys.map(dims => dims.x + dims.w))
				ctx.textAlign = "left"
				ctx.strokeText(chord.name, right + 6, y)
				ctx.fillText(chord.name, right + 6, y)
			})
		})
	}
	getChords(song) {
		const mode = getSetting("noteNameMode")
		const cache = this.chordCache
		if (
			cache.song != song ||
			cache.mode != mode ||
			cache.transpose != song.transpose
		) {
			this.chordCache = {
				song,
				mode,
				transpose: song.transpose,
				chords: song.activeTracks.map(track =>
					track.notes[0].channel == 9
						? []
						: findChords(
								track.notes,
								mode,
								tick => song.getKeySignatureAtTick(tick).key
						  )
				)
			}
		}
		return this.chordCache.chords
	}
}
