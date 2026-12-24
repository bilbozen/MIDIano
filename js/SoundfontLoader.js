import { setBuffer } from "./audio/Buffers.js"
import { getLoader } from "./ui/Loader.js"
import { Notification } from "./ui/Notification.js"

export const SOUNDFONT_URL = "https://gleitz.github.io/midi-js-soundfonts/"

export const getInstrumentUrl = (instrument, soundfontName) =>
	instrument == "percussion"
		? "./FluidR3_GM/percussion-mp3.js"
		: SOUNDFONT_URL + soundfontName + "/" + instrument + "-mp3.js"

const loadingInstruments = new Map()

export class SoundfontLoader {
	/**
	 * Every played key asks for its instrument, so one that is still loading isn't loaded again.
	 */
	static loadInstrument(instrument, soundfontName, context) {
		const url = getInstrumentUrl(instrument, soundfontName)
		if (!loadingInstruments.has(url)) {
			loadingInstruments.set(
				url,
				SoundfontLoader.downloadInstrument(
					instrument,
					soundfontName,
					context
				).finally(() => loadingInstruments.delete(url))
			)
		}
		return loadingInstruments.get(url)
	}
	/**
	 * Downloads an instrument and decodes the sounds of all its notes.
	 */
	static async downloadInstrument(instrument, soundfontName, context) {
		try {
			const response = await fetch(getInstrumentUrl(instrument, soundfontName))
			if (!response.ok) throw new Error(response.statusText)
			const text = await response.text()
			getLoader().setLoadMessage(
				"Loaded " + instrument + " from " + soundfontName + " soundfont."
			)
			await SoundfontLoader.createBuffers(
				text,
				instrument,
				instrument == "percussion" ? "FluidR3_GM" : soundfontName,
				context
			)
		} catch (error) {
			console.error("Error loading soundfont: \n", error)
			Notification.create(
				"Couldn't load the sound of " + instrument.replace(/_/g, " "),
				4000
			)
		}
	}
	/**
	 * The files contain lines like: "A0": "data:audio/mp3;base64,...",
	 */
	static async createBuffers(text, instrument, soundfontName, context) {
		const notes = Array.from(
			text.matchAll(/"([A-G]b?\d)"\s*:\s*"data:[^,"]*,([^"]+)"/g)
		)
		await Promise.all(
			notes.map(async ([, noteKey, base64]) => {
				try {
					const buffer = await decode(
						context,
						Base64Binary.decodeArrayBuffer(base64)
					)
					setBuffer(soundfontName, instrument, noteKey, buffer)
				} catch (error) {
					console.error("Couldn't decode " + instrument + " " + noteKey, error)
				}
			})
		)
	}
}

//Older iOS versions can't handle the promise based decodeAudioData
const decode = (context, arrayBuffer) =>
	new Promise((resolve, reject) =>
		context.decodeAudioData(arrayBuffer, resolve, reject)
	)
