import { createBackup, restoreBackup } from "../storage/Backup.js"
import { DomHelper } from "./DomHelper.js"
import { Notification } from "./Notification.js"
import { createButton, createText, Screen } from "./Screen.js"

export const downloadFile = (content, fileName, type) => {
	const url = URL.createObjectURL(new Blob([content], { type }))
	const link = DomHelper.createElement("a", {}, { href: url, download: fileName })
	document.body.appendChild(link)
	link.click()
	link.remove()
	window.setTimeout(() => URL.revokeObjectURL(url), 60000)
}

/**
 * Moves settings and songs to another browser or device.
 */
export class BackupScreen extends Screen {
	constructor(onClose) {
		super("Export and import", { onClose })
		const createExport = (label, parts) =>
			createButton(label, async () => {
				const date = new Date().toISOString().slice(0, 16).replace(/[T:]/g, "-")
				downloadFile(
					await createBackup(parts),
					`Midiano Settings ${date}.txt`,
					"text/plain"
				)
			})
		const buttons = DomHelper.createDivWithClass("buttonList")
		buttons.append(
			createExport("Export settings", { settings: true }),
			createExport("Export songs", { songs: true }),
			createExport("Export all", { settings: true, songs: true })
		)
		this.result = DomHelper.createDiv()
		this.add(
			createText("h2", "Export"),
			createText(
				"p",
				"Songs include their loop, tracks, transposition, fingerings and favorites. Scores and offline files are not exported.",
				"hint"
			),
			buttons,
			createText("h2", "Import"),
			createText(
				"p",
				"Imported settings replace the current ones. Songs are added to your library.",
				"hint"
			),
			DomHelper.createFileInput("Choose file", ev => this.import(ev.target)),
			this.result
		)
	}
	async import(input) {
		const file = input.files[0]
		input.value = ""
		if (!file) return
		try {
			const imported = await restoreBackup(await file.text())
			this.result.innerHTML = ""
			this.result.append(
				createText("p", "Imported: " + imported.join(", ")),
				createButton("Reload page", () => window.location.reload())
			)
		} catch (error) {
			Notification.create(error.message, 4000)
		}
	}
}
