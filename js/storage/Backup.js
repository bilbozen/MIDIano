import { exportBindings, importBindings } from "../input/KeyBindings.js"
import { getSettingObject } from "../settings/Settings.js"
import { SAVE_PATH_ROOT } from "../settings/LocalStorageHandler.js"
import {
	dbGetAll,
	dbPut,
	STORE_SONGS,
	STORE_SONG_SETTINGS
} from "./Database.js"

const FORMAT = "midiano-backup"

const toBase64 = arrayBuffer => {
	const bytes = new Uint8Array(arrayBuffer)
	let text = ""
	for (let i = 0; i < bytes.length; i += 0x8000) {
		text += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
	}
	return btoa(text)
}
const fromBase64 = text =>
	Uint8Array.from(atob(text), char => char.charCodeAt(0)).buffer

/**
 * @param {Object} parts { settings: Boolean, songs: Boolean }
 * @returns {String} content of the backup file
 */
export const createBackup = async ({ settings, songs }) => {
	const backup = { format: FORMAT, version: 1 }
	if (settings) {
		backup.settings = getSettingObject()
		backup.keyBindings = exportBindings()
	}
	if (songs) {
		backup.songs = (await dbGetAll(STORE_SONGS)).map(song => ({
			...song,
			data: toBase64(song.data)
		}))
		backup.songSettings = await dbGetAll(STORE_SONG_SETTINGS)
	}
	return JSON.stringify(backup)
}

/**
 * Adds the content of a backup file. The page has to be reloaded to use imported settings.
 *
 * @returns {String[]} descriptions of what was imported
 */
export const restoreBackup = async text => {
	let backup
	try {
		backup = JSON.parse(text)
	} catch (error) {
		backup = {}
	}
	if (backup.format != FORMAT) {
		throw new Error("This is not an export file of this app")
	}
	const imported = []
	if (backup.settings) {
		window.localStorage.setItem(SAVE_PATH_ROOT, JSON.stringify(backup.settings))
		importBindings(backup.keyBindings)
		imported.push("Settings and key bindings")
	}
	if (backup.songs) {
		for (const song of backup.songs) {
			await dbPut(STORE_SONGS, { ...song, data: fromBase64(song.data) })
		}
		for (const settings of backup.songSettings || []) {
			await dbPut(STORE_SONG_SETTINGS, settings)
		}
		imported.push(
			backup.songs.length + (backup.songs.length == 1 ? " song" : " songs")
		)
	}
	return imported
}
