const DB_NAME = "Midiano"
const DB_VERSION = 1

export const STORE_SONGS = "songs"
export const STORE_SONG_SETTINGS = "songSettings"
export const STORE_SCORES = "scores"
export const STORE_FILES = "files"

let databasePromise = null
//Used if IndexedDB is not available, for example in some private windows.
const memory = {}

function openDatabase() {
	if (!databasePromise) {
		databasePromise = new Promise(resolve => {
			try {
				const request = indexedDB.open(DB_NAME, DB_VERSION)
				request.onupgradeneeded = () =>
					[STORE_SONGS, STORE_SONG_SETTINGS, STORE_SCORES, STORE_FILES].forEach(
						store => request.result.createObjectStore(store, { keyPath: "id" })
					)
				request.onsuccess = () => resolve(request.result)
				request.onerror = () => resolve(null)
			} catch (error) {
				resolve(null)
			}
		})
	}
	return databasePromise
}

async function run(store, mode, getRequest, fallback) {
	const database = await openDatabase()
	if (!database) {
		memory[store] = memory[store] || {}
		return fallback(memory[store])
	}
	return new Promise((resolve, reject) => {
		const transaction = database.transaction(store, mode)
		const request = getRequest(transaction.objectStore(store))
		transaction.oncomplete = () => resolve(request.result)
		transaction.onabort = transaction.onerror = () =>
			reject(transaction.error || request.error)
	})
}

export const dbGet = (store, id) =>
	run(
		store,
		"readonly",
		objects => objects.get(id),
		objects => objects[id]
	)

export const dbGetAll = store =>
	run(
		store,
		"readonly",
		objects => objects.getAll(),
		objects => Object.values(objects)
	)

export const dbPut = (store, value) =>
	run(
		store,
		"readwrite",
		objects => objects.put(value),
		objects => (objects[value.id] = value)
	)

export const dbDelete = (store, id) =>
	run(
		store,
		"readwrite",
		objects => objects.delete(id),
		objects => delete objects[id]
	)
