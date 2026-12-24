import { runHotkey } from "../input/Hotkeys.js"
import { addBindingChangeCallback } from "../input/KeyBindings.js"
import { FreeMode } from "../modes/FreeMode.js"
import { PitchPractice } from "../modes/PitchPractice.js"
import { ScoredMode } from "../modes/ScoredMode.js"
import { getPlayer, MODE_SONG } from "../player/Player.js"
import {
	getSetting,
	getSettingsDiv,
	setSettingAction,
	setSettingCallback
} from "../settings/Settings.js"
import {
	SheetView,
	SHEET_OFF,
	SHEET_ONLY,
	SHEET_WITH_NOTES
} from "../sheet/SheetView.js"
import {
	dbDelete,
	dbGet,
	dbPut,
	STORE_FILES
} from "../storage/Database.js"
import { BackupScreen } from "./BackupScreen.js"
import { DomHelper } from "./DomHelper.js"
import { FingerDialog } from "./FingerDialog.js"
import { KeyBindingScreen } from "./KeyBindingScreen.js"
import { importFiles, LibraryScreen, openSong } from "./LibraryScreen.js"
import { setIcon } from "./Icons.js"
import { createLoopPanel } from "./LoopPanel.js"
import { PracticeControls } from "./PracticeControls.js"
import { createMainMenu } from "./MainMenu.js"
import { MidiSetupScreen } from "./MidiSetupScreen.js"
import { Notification } from "./Notification.js"
import { OfflineScreen } from "./OfflineScreen.js"
import { createText, isAnyScreenOpen } from "./Screen.js"
import { createSongPanel } from "./SongPanel.js"
import { ZoomUI } from "./ZoomUI.js"

const SPEED_STEP = 0.05
const BACKGROUND_IMAGE_ID = "backgroundImage"

/**
 * Contains the toolbar, the side menus and the navigation between all screens.
 */
export class UI {
	constructor(render) {
		this.render = render
		this.panels = {}
		this.openPanel = null

		this.freeMode = new FreeMode(() => this.enterSongMode())
		this.scoredMode = new ScoredMode(() => this.showMainMenu())
		this.pitchPractice = new PitchPractice(
			() => this.showMainMenu(),
			range => this.render.renderDimensions.fitSong(range)
		)

		this.sheet = new SheetView(
			height => {
				document.documentElement.style.setProperty("--sheetHeight", height + "px")
				render.onSheetHeightChanged(height)
			},
			notes => new FingerDialog(notes, () => this.sheet.refresh())
		)

		this.createToolbar()
		this.createPanels()
		document.body.appendChild(this.sheet.container)
		document.body.appendChild(new ZoomUI().getContentDiv(render, this))
		this.createFileDragArea()
		this.createScreens()

		getPlayer().addNewSongCallback((song, isTransposed) =>
			this.onNewSong(song, isTransposed)
		)
		getPlayer().addStateCallback(() => this.updateToolbar())
		;["enableMetronome", "metronomeVolume"].forEach(id =>
			setSettingCallback(id, () => this.updateToolbar())
		)
		const updateDirection = () =>
			document.body.classList.toggle(
				"reversedNotes",
				getSetting("reverseNoteDirection")
			)
		setSettingCallback("reverseNoteDirection", updateDirection)
		updateDirection()
		addBindingChangeCallback(() => this.updateToolbar())
		window.addEventListener("resize", () => this.updateLayout())
		this.updateToolbar()
		this.updateLayout()
		this.loadBackgroundImage()
	}

	/********* SCREENS *********/

	createScreens() {
		const showMenu = () => this.showMainMenu()
		this.library = new LibraryScreen(
			"Song library",
			() => this.enterSongMode(),
			showMenu
		)
		this.scoredLibrary = new LibraryScreen(
			"Scored mode: choose a song",
			() => {
				this.scoredLibrary.hide()
				this.mainMenu.hide()
				this.scoredMode.showStart()
			},
			showMenu
		)
		this.mainMenu = createMainMenu([
			{
				title: "Song mode",
				text: "Play, practice or loop a song",
				icon: "music",
				onClick: () => this.library.open()
			},
			{
				title: "Scored mode",
				text: "Play along and get a score",
				icon: "trophy",
				onClick: () => this.scoredLibrary.open()
			},
			{
				title: "Free mode",
				text: "Play and record yourself",
				icon: "circle-dot",
				onClick: () => {
					this.leaveScreens()
					this.render.renderDimensions.showPlayableKeys()
					this.freeMode.start()
				}
			},
			{
				title: "Pitch practice",
				text: "Train your ear",
				icon: "ear",
				onClick: () => {
					this.leaveScreens()
					this.pitchPractice.showStart()
				}
			}
		], [
			{
				title: "MIDI keyboard",
				text: "Connect and set up",
				icon: "piano",
				onClick: () => this.midiSetup.open()
			},
			{
				title: "Hotkeys",
				text: "Keys for all functions",
				icon: "keyboard",
				onClick: () => this.keyBindings.open()
			},
			{
				title: "Offline use",
				text: "Use the app without internet",
				icon: "cloud-download",
				onClick: () => this.offline.open()
			},
			{
				title: "Export and import",
				text: "Move songs and settings",
				icon: "arrow-left-right",
				onClick: () => this.backup.open()
			}
		])
		//These open on top of whatever is shown, closing them goes back to it.
		this.midiSetup = new MidiSetupScreen()
		this.keyBindings = new KeyBindingScreen()
		this.offline = new OfflineScreen()
		this.backup = new BackupScreen()
		setSettingAction("midiSetup", () => this.midiSetup.open())
		setSettingAction("hotkeys", () => this.keyBindings.open())
		setSettingAction("offline", () => this.offline.open())
		setSettingAction("backup", () => this.backup.open())
		setSettingAction("backgroundImage", () => this.chooseBackgroundImage())
		setSettingAction("removeBackgroundImage", async () => {
			await dbDelete(STORE_FILES, BACKGROUND_IMAGE_ID)
			this.render.backgroundRender.setImage(null)
		})
	}
	isScreenOpen() {
		return isAnyScreenOpen()
	}
	leaveScreens() {
		;[this.library, this.scoredLibrary, this.mainMenu].forEach(screen =>
			screen.hide()
		)
		this.closePanel()
	}
	showMainMenu() {
		this.leaveScreens()
		this.freeMode.stop()
		this.pitchPractice.stop()
		getPlayer().setMode(MODE_SONG)
		this.mainMenu.open()
	}
	enterSongMode() {
		this.leaveScreens()
		this.freeMode.stop()
		getPlayer().setMode(MODE_SONG)
		getPlayer().stop()
	}

	/********* TOOLBAR *********/

	createToolbar() {
		this.navBar = DomHelper.createElement(
			"nav",
			{},
			{ className: "toolbar" }
		)
		const add = (id, icon, label, onClick, className) => {
			const button = DomHelper.createIconButton(id, icon, onClick)
			button.setAttribute("aria-label", label)
			button.title = label
			if (className) button.classList.add(className)
			this.navBar.appendChild(button)
			return button
		}
		const hotkey = id => () => runHotkey(id, this)

		add("menuButton", "house", "Main menu", () => this.showMainMenu())
		this.title = createText("span", "", "songName songOnly")
		this.navBar.appendChild(this.title)
		add("restart", "skip-back", "Jump to beginning", hotkey("restart"), "songOnly")
		this.playButton = add("play", "play", "Play", hotkey("togglePlay"), "songOnly")
		this.navBar.appendChild(this.createSpeedControl())
		this.practiceControls = new PracticeControls(this)
		this.navBar.appendChild(this.practiceControls.element)
		this.sheetButton = add("sheetButton", "list-music", "Sheet music", hotkey("sheet"), "songOnly")
		this.songButton = add("tracks", "sliders-horizontal", "Song and tracks", () => this.togglePanel("song"), "songOnly")
		this.muteButton = add("mute", "volume-2", "Mute", hotkey("mute"), "wideOnly")
		if (document.fullscreenEnabled || document.webkitFullscreenEnabled) {
			add("fullscreenButton", "maximize", "Full screen", toggleFullscreen, "wideOnly")
		}
		this.settingsButton = add("settingsButton", "settings", "Settings", () => this.togglePanel("settings"))
		document.body.appendChild(this.navBar)
	}
	createSpeedControl() {
		const container = DomHelper.createDivWithClass("speedControl songOnly")
		const createStep = (text, label, step) => {
			const button = DomHelper.createTextButton("", text, () =>
				getPlayer().increaseSpeed(step)
			)
			button.setAttribute("aria-label", label)
			return button
		}
		this.speedField = DomHelper.createTextInput(ev => {
			const speed = parseInt(ev.target.value)
			if (speed > 0) getPlayer().setSpeed(speed / 100)
			this.updateToolbar()
			ev.target.blur()
		})
		this.speedField.inputMode = "numeric"
		this.speedField.setAttribute("aria-label", "Speed")
		container.append(
			createStep("−", "Slower", -SPEED_STEP),
			this.speedField,
			createStep("+", "Faster", SPEED_STEP)
		)
		return container
	}
	updateToolbar() {
		const player = getPlayer()
		document.body.dataset.mode = player.mode
		setIcon(this.playButton.firstChild, player.paused ? "play" : "pause")
		this.playButton.setAttribute("aria-label", player.paused ? "Play" : "Pause")
		this.speedField.value = Math.round(player.playbackSpeed * 100) + "%"
		setIcon(
			this.muteButton.firstChild,
			player.muted || player.volume == 0 ? "volume-x" : "volume-2"
		)
		this.sheetButton.classList.toggle("selected", this.sheet.mode != SHEET_OFF)
		this.practiceControls.update()
		const loopPanel = this.panels.loop.firstChild
		if (loopPanel && loopPanel.update) loopPanel.update()
		//Some buttons only exist in Song Mode, without them the toolbar can be lower
		if (this.navBar.clientHeight != this.toolbarHeight) this.updateLayout()
	}
	updateLayout() {
		const height = this.navBar.clientHeight
		this.toolbarHeight = height
		document.documentElement.style.setProperty("--toolbarHeight", height + "px")
		this.render.onMenuHeightChanged(height)
	}
	onFrame(time) {
		if (getPlayer().hasSongMode()) this.sheet.update(time)
	}
	toggleSheet() {
		const nextModes = {
			[SHEET_OFF]: SHEET_WITH_NOTES,
			[SHEET_WITH_NOTES]: SHEET_ONLY,
			[SHEET_ONLY]: SHEET_OFF
		}
		this.sheet.setMode(nextModes[this.sheet.mode])
		this.updateToolbar()
	}
	fitSong() {
		if (getPlayer().song) {
			this.render.renderDimensions.fitSong(getPlayer().song.getNoteRange())
		}
	}

	/********* SIDE MENUS *********/

	createPanels() {
		;["song", "loop", "settings"].forEach(id => {
			this.panels[id] = DomHelper.createDivWithIdAndClass(
				id + "Panel",
				"sidePanel hidden"
			)
			document.body.appendChild(this.panels[id])
		})
		this.panels.settings.appendChild(getSettingsDiv())
	}
	togglePanel(id) {
		const isOpen = this.openPanel == id
		this.closePanel()
		if (isOpen) return
		if (id == "song") this.updateTracks()
		if (id == "loop") {
			this.panels.loop.innerHTML = ""
			this.panels.loop.appendChild(createLoopPanel())
		}
		this.openPanel = id
		this.panels[id].classList.remove("hidden")
		this.updatePanelButtons()
	}
	/**
	 * @returns {Boolean} whether a panel was open
	 */
	closePanel() {
		if (!this.openPanel) return false
		this.panels[this.openPanel].classList.add("hidden")
		this.openPanel = null
		this.updatePanelButtons()
		return true
	}
	updatePanelButtons() {
		;[
			[this.songButton, "song"],
			[this.practiceControls.optionsButton, "loop"],
			[this.settingsButton, "settings"]
		].forEach(([button, id]) => {
			button.classList.toggle("selected", this.openPanel == id)
			button.setAttribute("aria-expanded", this.openPanel == id)
		})
	}
	updateTracks() {
		const panel = this.panels.song
		panel.innerHTML = ""
		if (getPlayer().song) panel.appendChild(createSongPanel(this))
	}
	onNewSong(song, isTransposed) {
		this.title.textContent = song.name
		document.title = song.name + " - Midiano"
		if (isTransposed) {
			this.render.pianoRender.setSongKey(song.getKeySignatures()[0].key)
		} else {
			this.closePanel()
			this.render.onNewSong(song)
		}
		this.sheet.refresh()
	}

	/********* FILES *********/

	createFileDragArea() {
		const area = DomHelper.createDivWithClass("dragArea hidden")
		area.appendChild(createText("p", "Drop MIDI or MusicXML file anywhere!"))
		document.body.appendChild(area)
		let depth = 0
		const setDepth = newDepth => {
			depth = Math.max(0, newDepth)
			area.classList.toggle("hidden", depth == 0)
		}
		window.addEventListener("dragenter", ev => {
			ev.preventDefault()
			setDepth(depth + 1)
		})
		window.addEventListener("dragleave", () => setDepth(depth - 1))
		window.addEventListener("dragover", ev => ev.preventDefault())
		window.addEventListener("drop", async ev => {
			ev.preventDefault()
			setDepth(0)
			const songs = await importFiles(ev.dataTransfer.files)
			if (songs.length && (await openSong(songs[0]))) {
				this.pitchPractice.stop()
				this.scoredMode.stop()
				this.enterSongMode()
			}
		})
	}
	chooseBackgroundImage() {
		const input = DomHelper.createElement(
			"input",
			{},
			{ type: "file", accept: "image/*" }
		)
		input.onchange = async () => {
			if (!input.files.length) return
			await dbPut(STORE_FILES, {
				id: BACKGROUND_IMAGE_ID,
				data: await input.files[0].arrayBuffer(),
				type: input.files[0].type
			})
			this.loadBackgroundImage()
		}
		input.click()
	}
	async loadBackgroundImage() {
		const file = await dbGet(STORE_FILES, BACKGROUND_IMAGE_ID)
		if (!file) return
		const image = new Image()
		image.onload = () => this.render.backgroundRender.setImage(image)
		image.onerror = () =>
			Notification.create("Couldn't open the background image", 4000)
		image.src = URL.createObjectURL(new Blob([file.data], { type: file.type }))
	}
}

const toggleFullscreen = () => {
	if (document.fullscreenElement || document.webkitFullscreenElement) {
		;(document.exitFullscreen || document.webkitExitFullscreen).call(document)
	} else {
		const { body } = document
		;(body.requestFullscreen || body.webkitRequestFullscreen).call(body)
	}
}
