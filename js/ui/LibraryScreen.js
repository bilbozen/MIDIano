import { getPlayer } from "../player/Player.js"
import {
	addSong,
	deleteSong,
	getLibrarySongs,
	getSongData,
	updateSongSettings
} from "../storage/SongLibrary.js"
import { DomHelper } from "./DomHelper.js"
import { getLoader } from "./Loader.js"
import { Notification } from "./Notification.js"
import { createButton, createSelect, createText, formatDate, Screen } from "./Screen.js"

const SORTINGS = {
	Name: (a, b) => a.name.localeCompare(b.name),
	"Recently played": (a, b) => b.lastPlayed - a.lastPlayed,
	"Recently added": (a, b) => (b.added || 0) - (a.added || 0)
}

/**
 * Adds the files to the library.
 *
 * @param {File[]} files
 * @returns {Array} the added songs
 */
export const importFiles = async files => {
	const songs = []
	for (const file of Array.from(files)) {
		const name = file.name.replace(/\.(midi?|kar|musicxml|xml|mxl)$/i, "")
		try {
			songs.push(await addSong(name, file.name, await file.arrayBuffer()))
		} catch (error) {
			console.error(error)
			Notification.create("Couldn't save " + file.name, 4000)
		}
	}
	return songs
}

/**
 * Loads a song of the library into the player.
 */
export const openSong = async song => {
	getLoader().startLoad()
	getLoader().setLoadMessage("Loading " + song.name)
	try {
		return await getPlayer().loadSong(await getSongData(song), song)
	} catch (error) {
		console.error(error)
		Notification.create(
			`Couldn't load ${song.name}. Are you connected to the internet?`,
			4000
		)
		return false
	} finally {
		getLoader().stopLoad()
	}
}

/**
 * List of all songs that can be searched and sorted.
 */
export class LibraryScreen extends Screen {
	/**
	 * @param {Function} onSelect called with the song after it was loaded
	 */
	constructor(title, onSelect, onClose) {
		super(title, { onClose })
		this.onSelect = onSelect
		this.search = ""
		this.sorting = "Name"
		this.onlyFavorites = false

		const searchField = DomHelper.createElement(
			"input",
			{},
			{ type: "search", placeholder: "Search songs", className: "searchField" }
		)
		searchField.oninput = () => {
			this.search = searchField.value.toLowerCase()
			this.renderList()
		}
		const upload = DomHelper.createFileInput("Open file", async ev => {
			const songs = await importFiles(ev.target.files)
			ev.target.value = ""
			if (songs.length == 1) this.select(songs[0])
			else this.refresh()
		})
		upload.querySelector("input").multiple = true
		const favorites = createButton("Favorites", () => {
			this.onlyFavorites = !this.onlyFavorites
			favorites.classList.toggle("selected", this.onlyFavorites)
			this.renderList()
		})
		const tools = DomHelper.createDivWithClass("screenTools")
		DomHelper.appendChildren(tools, [
			upload,
			searchField,
			createSelect("Sort by", Object.keys(SORTINGS), this.sorting, value => {
				this.sorting = value
				this.renderList()
			}),
			favorites
		])
		this.list = DomHelper.createDivWithClass("songList")
		this.add(
			tools,
			createText("p", "MIDI and MusicXML files (.mid, .musicxml, .xml, .mxl)", "hint"),
			this.list
		)
		this.songs = []
	}
	open() {
		super.open()
		this.refresh()
		return this
	}
	async refresh() {
		this.songs = await getLibrarySongs()
		this.renderList()
	}
	renderList() {
		this.list.innerHTML = ""
		const songs = this.songs
			.filter(
				song =>
					song.name.toLowerCase().includes(this.search) &&
					(!this.onlyFavorites || song.favorite)
			)
			.sort(SORTINGS[this.sorting])
		if (!songs.length) {
			this.list.appendChild(createText("p", "No songs found", "hint"))
		}
		songs.forEach(song => this.list.appendChild(this.createEntry(song)))
	}
	createEntry(song) {
		const entry = DomHelper.createDivWithClass("songEntry")
		const favorite = DomHelper.createGlyphiconButton(
			"",
			song.favorite ? "star" : "star-empty",
			async () => {
				song.favorite = !song.favorite
				await updateSongSettings(song.id, { favorite: song.favorite })
				this.renderList()
			}
		)
		favorite.setAttribute("aria-label", "Favorite")
		const title = DomHelper.createElement(
			"button",
			{},
			{ className: "songTitle", type: "button", onclick: () => this.select(song) }
		)
		title.append(
			createText("span", song.name),
			createText(
				"small",
				(song.isExample ? "Example song" : "Your song") +
					" · Last played: " +
					formatDate(song.lastPlayed)
			)
		)
		entry.append(favorite, title)
		if (!song.isExample) {
			const remove = DomHelper.createGlyphiconButton("", "trash", async () => {
				if (!remove.isConfirming) {
					remove.isConfirming = true
					remove.classList.add("danger")
					Notification.create("Press again to delete " + song.name, 2500)
					window.setTimeout(() => {
						remove.isConfirming = false
						remove.classList.remove("danger")
					}, 2500)
					return
				}
				await deleteSong(song.id)
				this.refresh()
			})
			remove.setAttribute("aria-label", "Delete")
			entry.appendChild(remove)
		}
		return entry
	}
	async select(song) {
		if (await openSong(song)) this.onSelect(song)
	}
}
