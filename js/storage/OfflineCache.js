import { CONST } from "../data/CONST.js"
import { getInstrumentUrl } from "../SoundfontLoader.js"
import { getSetting } from "../settings/Settings.js"

//These names are also used in sw.js
const APP_CACHE = "midiano-app"
const MEDIA_CACHE = "midiano-media"

const PARALLEL_DOWNLOADS = 4

export const isOfflineSupported = () =>
	"serviceWorker" in navigator && "caches" in window

export const registerServiceWorker = async () => {
	if (!isOfflineSupported()) return
	try {
		await navigator.serviceWorker.register("./sw.js")
	} catch (error) {
		console.error("Offline use is not available", error)
	}
}

const loadJson = async url => (await fetch(url)).json()

/**
 * Groups of files that can be downloaded: { label, description, cache, getUrls }
 */
export const getOfflineGroups = () => {
	const soundfont = getSetting("soundfontName")
	return [
		{
			label: "App",
			description: "Always needed, includes the drums",
			cache: APP_CACHE,
			getUrls: () => loadJson("./js/data/appFiles.json")
		},
		{
			label: "Example songs",
			description: "Your own songs are always available",
			cache: MEDIA_CACHE,
			getUrls: async () =>
				(await loadJson("./js/data/exampleSongs.json")).map(song => song.url)
		},
		{
			label: "Piano sound",
			description: "Grand piano of " + soundfont,
			cache: MEDIA_CACHE,
			getUrls: async () => [getInstrumentUrl("acoustic_grand_piano", soundfont)]
		},
		{
			label: "All instruments",
			description: `Every sound of ${soundfont}, several hundred MB`,
			cache: MEDIA_CACHE,
			getUrls: async () =>
				Object.values(CONST.INSTRUMENTS.BY_ID)
					.filter(instrument => instrument.id != "percussion")
					.map(instrument => getInstrumentUrl(instrument.id, soundfont))
		}
	]
}

export const getMissingUrls = async group => {
	const cache = await caches.open(group.cache)
	const urls = await group.getUrls()
	const isCached = await Promise.all(urls.map(url => cache.match(url)))
	return urls.filter((_, index) => !isCached[index])
}

/**
 * @param {Function} onProgress called with the amount of finished files and all files
 * @returns {Number} amount of files that couldn't be downloaded
 */
export const downloadGroup = async (group, onProgress) => {
	const cache = await caches.open(group.cache)
	const urls = await getMissingUrls(group)
	const total = urls.length
	let finished = 0
	let failed = 0
	const downloadNext = async () => {
		while (urls.length) {
			const url = urls.pop()
			try {
				const response = await fetch(url, { cache: "no-cache" })
				if (!response.ok) throw new Error(response.statusText)
				await cache.put(url, response)
			} catch (error) {
				failed++
			}
			onProgress(++finished, total)
		}
	}
	await Promise.all(Array.from({ length: PARALLEL_DOWNLOADS }, downloadNext))
	return failed
}
