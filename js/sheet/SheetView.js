import { getPlayer } from "../player/Player.js"
import { isTrackDrawn } from "../player/Tracks.js"
import { getSetting, setSettingCallback } from "../settings/Settings.js"
import { MAJOR_KEYS } from "../theory/Keys.js"
import { DomHelper } from "../ui/DomHelper.js"
import { Notification } from "../ui/Notification.js"
import { createNotation } from "./Notation.js"
import {
	getMeasureWidth,
	getRowPrefixWidth,
	renderRow,
	ROW_HEIGHT
} from "./RowRenderer.js"
import { loadVexFlow } from "./VexFlowLoader.js"

export const SHEET_OFF = "off"
export const SHEET_WITH_NOTES = "notes"
export const SHEET_ONLY = "only"

//The sheet music covers at most this part of the screen while the falling notes are visible
const MAX_HEIGHT_RATIO = 0.45
const MIN_HEIGHT = 110

/**
 * Shows the sheet music of the current song and follows the playback.
 */
//Fits on A4 and Letter paper with the margins set in Layout.css
const PRINT_WIDTH = 710
const PRINT_SCALE = 0.8

export class SheetView {
	/**
	 * @param {Function} onHeightChange
	 * @param {Function} onNoteEdit called with the clicked notes while fingerings are edited
	 */
	constructor(onHeightChange, onNoteEdit) {
		this.onHeightChange = onHeightChange
		this.onNoteEdit = onNoteEdit
		this.mode = SHEET_OFF
		this.rows = []
		this.isEditing = false

		this.container = DomHelper.createDivWithId("sheetContainer")
		this.content = DomHelper.createDivWithId("sheetContent")
		this.cursor = DomHelper.createDivWithId("sheetCursor")
		this.container.appendChild(this.content)
		this.content.appendChild(this.cursor)
		this.container.addEventListener("scroll", () => this.renderVisibleRows())
		this.content.addEventListener("click", ev => this.onClick(ev))
		;[
			"sheetRows",
			"sheetScale",
			"sheetRowGap",
			"sheetKey",
			"sheetMeasureNumbers",
			"sheetChords",
			"sheetNoteNames",
			"noteLabels",
			"noteNameMode"
		].forEach(settingId =>
			setSettingCallback(settingId, () => this.refresh())
		)
		window.addEventListener("resize", () => this.refresh())
	}
	setMode(mode) {
		this.mode = mode
		this.container.classList.toggle("visible", mode != SHEET_OFF)
		document.body.classList.toggle("onlySheet", mode == SHEET_ONLY)
		this.updateHeight()
		this.refresh()
	}
	/**
	 * Rows get smaller on low screens, so that at least one fits completely above the falling notes.
	 */
	getScale() {
		const scale = getSetting("sheetScale") / 100
		return this.mode == SHEET_WITH_NOTES
			? Math.min(scale, (window.innerHeight * MAX_HEIGHT_RATIO) / ROW_HEIGHT)
			: scale
	}
	getHeight() {
		if (this.mode == SHEET_OFF) return 0
		const scale = this.getScale()
		const rowHeight = ROW_HEIGHT * scale + parseInt(getSetting("sheetRowGap"))
		return Math.round(
			Math.max(
				MIN_HEIGHT,
				Math.min(
					window.innerHeight * MAX_HEIGHT_RATIO,
					rowHeight * getSetting("sheetRows")
				)
			)
		)
	}
	updateHeight() {
		const height = this.getHeight()
		this.container.style.height = this.mode == SHEET_ONLY ? "" : height + "px"
		this.onHeightChange(this.mode == SHEET_ONLY ? 0 : height)
	}
	/**
	 * Creates the sheet again. Is delayed, because sliders call it many times in a row.
	 */
	refresh() {
		if (this.isPrinting) return
		window.clearTimeout(this.refreshTimeout)
		if (this.mode == SHEET_OFF || !getPlayer().song) return
		this.refreshTimeout = window.setTimeout(() => this.create(), 100)
	}
	async create(isForPrinting = false) {
		try {
			this.VF = await loadVexFlow()
		} catch (error) {
			Notification.create(error.message, 4000)
			return
		}
		this.updateHeight()
		this.rows.forEach(row => row.element.remove())
		this.activeRow = null
		this.scale = isForPrinting ? PRINT_SCALE : this.getScale()
		this.width =
			(isForPrinting ? PRINT_WIDTH : this.container.clientWidth) / this.scale

		const keyName = getSetting("sheetKey")
		const forcedKey = Object.keys(MAJOR_KEYS).find(
			key => MAJOR_KEYS[key] == keyName
		)
		this.notation = createNotation(
			getPlayer().song,
			note => isTrackDrawn(note.track),
			forcedKey === undefined ? null : parseInt(forcedKey)
		)
		this.rows = this.createRows()
		this.renderVisibleRows()
		this.update(getPlayer().getTime(), true)
	}
	createRows() {
		const rows = []
		let measures = []
		let usedWidth = 0
		this.notation.forEach(item => {
			const width = getMeasureWidth(item)
			if (measures.length && usedWidth + width > this.width - 30) {
				rows.push(measures)
				measures = []
			}
			if (!measures.length) usedWidth = getRowPrefixWidth(item.key)
			usedWidth += width
			measures.push(item)
		})
		rows.push(measures)
		return rows.map((rowMeasures, index) => {
			const element = DomHelper.createDivWithClass("sheetRow", {
				height: ROW_HEIGHT * this.scale + "px",
				marginBottom: getSetting("sheetRowGap") + "px"
			})
			this.content.appendChild(element)
			return {
				element,
				measures: rowMeasures,
				start: rowMeasures[0].measure.start,
				end: rowMeasures[rowMeasures.length - 1].measure.end,
				isLast: index == rows.length - 1,
				previousMeasure: index > 0 ? rows[index - 1].slice(-1)[0] : null
			}
		})
	}
	/**
	 * Long songs have hundreds of rows, so only the ones close to the visible part are drawn.
	 */
	renderVisibleRows() {
		const top = this.container.scrollTop
		const height = this.container.clientHeight
		this.rows.forEach(row => {
			const rowTop = row.element.offsetTop
			const isClose =
				rowTop + row.element.offsetHeight > top - height &&
				rowTop < top + 2 * height
			if (isClose) this.renderRow(row)
		})
	}
	renderRow(row) {
		if (row.result) return
		const drawing = DomHelper.createDiv({
			transform: `scale(${this.scale})`,
			transformOrigin: "0 0",
			width: this.width + "px"
		})
		row.element.appendChild(drawing)
		row.result = renderRow(this.VF, drawing, row.measures, {
			width: this.width,
			isLastRow: row.isLast,
			previousMeasure: row.previousMeasure,
			measureNumbers: getSetting("sheetMeasureNumbers"),
			showChords: getSetting("sheetChords"),
			showNoteNames: getSetting("sheetNoteNames"),
			showFingering: getSetting("noteLabels") == "Fingering" || this.isEditing,
			noteNameMode: getSetting("noteNameMode")
		})
	}
	/**
	 * Moves the cursor. Is called for every frame.
	 */
	update(time, isForced) {
		if (this.mode == SHEET_OFF || !this.rows.length || !this.VF) return
		const ms = Math.max(0, time * 1000)
		let row = this.activeRow
		if (!row || ms < row.start || ms >= row.end) {
			row =
				this.rows.find(other => ms >= other.start && ms < other.end) ||
				this.rows[this.rows.length - 1]
		}
		if (row != this.activeRow || isForced) {
			if (this.activeRow && this.activeRow.result) {
				this.highlightNotes(this.activeRow, -1)
			}
			this.activeRow = row
			this.renderRow(row)
			if (getSetting("sheetAutoScroll")) this.scrollToRow(row)
		}
		const x = getCursorPosition(row.result.anchors, ms) * this.scale
		this.cursor.style.height = row.element.offsetHeight + "px"
		this.cursor.style.transform = `translate(${x}px, ${row.element.offsetTop}px)`
		this.highlightNotes(row, ms)
	}
	scrollToRow(row) {
		//Shows the next rows as well if there is room for them
		this.container.scrollTo({
			top: row.element.offsetTop,
			behavior: getPlayer().paused ? "auto" : "smooth"
		})
	}
	highlightNotes(row, ms) {
		row.result.notes.forEach(note => {
			const isActive = note.start <= ms && note.end > ms
			if (isActive != !!note.isActive) {
				note.isActive = isActive
				note.element.classList.toggle("activeSheetNote", isActive)
			}
		})
	}
	setEditing(isEditing) {
		this.isEditing = isEditing
		this.container.classList.toggle("editing", isEditing)
		this.refresh()
	}
	onClick(ev) {
		const row = this.rows.find(other => other.element.contains(ev.target))
		if (!row || !row.result) return
		const bounds = row.element.getBoundingClientRect()
		const x = (ev.clientX - bounds.left) / this.scale
		if (this.isEditing) {
			const note = this.getClosestNote(row, ev)
			if (note) this.onNoteEdit(note.notes)
			return
		}
		if (getPlayer().mode != "song") return
		const anchor = row.result.anchors.reduce((best, other) =>
			Math.abs(other.x - x) < Math.abs(best.x - x) ? other : best
		)
		getPlayer().seek(anchor.ms / 1000)
	}
	getClosestNote(row, ev) {
		let closest = null
		let closestDistance = 40
		row.result.notes.forEach(note => {
			const rect = note.element.getBoundingClientRect()
			const distance = Math.hypot(
				Math.max(rect.left - ev.clientX, 0, ev.clientX - rect.right),
				Math.max(rect.top - ev.clientY, 0, ev.clientY - rect.bottom)
			)
			if (distance < closestDistance) {
				closest = note
				closestDistance = distance
			}
		})
		return closest
	}
	/**
	 * Opens the print dialog, which can also save the whole sheet as PDF.
	 */
	async print() {
		if (this.mode == SHEET_OFF) {
			Notification.create("Open the sheet music first", 2500)
			return
		}
		window.clearTimeout(this.refreshTimeout)
		this.isPrinting = true
		await this.create(true)
		this.rows.forEach(row => this.renderRow(row))
		//Not every browser tells when the print dialog closes, so touching the app counts as well
		const finish = () => {
			window.removeEventListener("afterprint", finish)
			window.removeEventListener("pointerdown", finish)
			this.isPrinting = false
			this.create()
		}
		window.addEventListener("afterprint", finish)
		window.addEventListener("pointerdown", finish)
		window.print()
	}
}

function getCursorPosition(anchors, ms) {
	let index = anchors.findIndex(anchor => anchor.ms > ms)
	if (index == -1) return anchors[anchors.length - 1].x
	if (index == 0) return anchors[0].x
	const from = anchors[index - 1]
	const to = anchors[index]
	const ratio = to.ms == from.ms ? 0 : (ms - from.ms) / (to.ms - from.ms)
	return from.x + (to.x - from.x) * ratio
}
