import {
	downloadGroup,
	getMissingUrls,
	getOfflineGroups,
	isOfflineSupported
} from "../storage/OfflineCache.js"
import { DomHelper } from "./DomHelper.js"
import { createButton, createText, Screen } from "./Screen.js"

/**
 * Downloads everything that is needed to use the app without internet.
 */
export class OfflineScreen extends Screen {
	constructor(onClose) {
		super("Offline cache", { onClose })
	}
	open() {
		super.open()
		this.render()
		return this
	}
	render() {
		this.clear()
		if (!isOfflineSupported()) {
			this.add(
				createText(
					"p",
					"This browser can't save the app for offline use. A secure connection (https) is required."
				)
			)
			return
		}
		this.add(
			createText(
				"p",
				"Download the app and its sounds to use them without internet. On iPhone, open the share menu in Safari and choose “Add to Home Screen” to get the app in full screen.",
				"hint"
			)
		)
		getOfflineGroups().forEach(group => this.add(this.createGroup(group)))
	}
	createGroup(group) {
		const status = createText("span", "Checking", "status")
		const button = createButton("Download", async () => {
			button.disabled = true
			const failed = await downloadGroup(group, (finished, total) => {
				status.textContent = `${finished} / ${total}`
			})
			button.disabled = false
			if (failed) {
				status.textContent = `${failed} files failed`
				return
			}
			update()
		})
		const update = async () => {
			try {
				const missing = await getMissingUrls(group)
				status.textContent = missing.length
					? missing.length + (missing.length == 1 ? " file" : " files") + " missing"
					: "✓ Saved"
				button.style.visibility = missing.length ? "" : "hidden"
			} catch (error) {
				status.textContent = "Not available"
			}
		}
		update()
		const text = DomHelper.createDiv()
		text.append(createText("b", group.label), createText("small", group.description))
		const entry = DomHelper.createDivWithClass("offlineGroup")
		entry.append(text, status, button)
		return entry
	}
}
