import { getSetting } from "../settings/Settings.js"
import {
	dbDelete,
	dbGet,
	dbGetAll,
	dbPut,
	STORE_SONGS,
	STORE_SONG_SETTINGS,
	STORE_SCORES
} from "./Database.js"

const EXAMPLE_SONGS_PATH = "./js/data/exampleSongs.json"

let exampleSongs = null
//Uploaded songs that should not be stored in the browser
const temporarySongs = {}

const getExampleSongs = async () => {
	if (!exampleSongs) {
		const response = await fetch(EXAMPLE_SONGS_PATH)
		exampleSongs = (await response.json()).map(song => ({
			id: "example:" + song.fileName,
			name: song.name,
			fileName: song.fileName,
			url: song.url,
			isExample: true
		}))
	}
	return exampleSongs
}

/**
 * All songs with their user specific information (favorite, lastPlayed).
 */
export const getLibrarySongs = async () => {
	const [examples, stored, settings] = await Promise.all([
		getExampleSongs().catch(() => []),
		dbGetAll(STORE_SONGS),
		dbGetAll(STORE_SONG_SETTINGS)
	])
	const settingsById = {}
	settings.forEach(entry => (settingsById[entry.id] = entry))
	return [...Object.values(temporarySongs), ...stored, ...examples].map(song => ({
		...song,
		favorite: !!(settingsById[song.id] || {}).favorite,
		lastPlayed: (settingsById[song.id] || {}).lastPlayed || 0
	}))
}

export const addSong = async (name, fileName, data) => {
	const song = {
		id: "user:" + fileName + ":" + data.byteLength,
		name,
		fileName,
		data,
		added: Date.now()
	}
	if (getSetting("saveUploadedSongs")) {
		await dbPut(STORE_SONGS, song)
	} else {
		temporarySongs[song.id] = song
	}
	return song
}

export const deleteSong = async id => {
	delete temporarySongs[id]
	await dbDelete(STORE_SONGS, id)
	await dbDelete(STORE_SONG_SETTINGS, id)
	const scores = await dbGetAll(STORE_SCORES)
	await Promise.all(
		scores
			.filter(score => score.songId == id)
			.map(score => dbDelete(STORE_SCORES, score.id))
	)
}

export const getSongData = async song => {
	if (song.data) return song.data
	const response = await fetch(song.url)
	if (!response.ok) throw new Error("Couldn't download " + song.name)
	return response.arrayBuffer()
}

/********* SETTINGS PER SONG *********/

export const loadSongSettings = async id =>
	(await dbGet(STORE_SONG_SETTINGS, id)) || { id }

//Writes are queued so that quick successive changes don't overwrite each other
let queue = Promise.resolve()
export const updateSongSettings = (id, changes) => {
	queue = queue
		.then(async () =>
			dbPut(STORE_SONG_SETTINGS, { ...(await loadSongSettings(id)), ...changes, id })
		)
		.catch(error => console.error(error))
	return queue
}

/********* SCORES *********/

export const getBestScore = async (songId, hands) =>
	dbGet(STORE_SCORES, songId + "|" + hands)

export const saveScore = async (songId, hands, score) => {
	const best = await getBestScore(songId, hands)
	if (best && best.percent >= score.percent) return false
	await dbPut(STORE_SCORES, {
		...score,
		id: songId + "|" + hands,
		songId,
		hands,
		date: Date.now()
	})
	return true
}
