import { DomHelper } from "./DomHelper.js"
import { createButton, createText } from "./Screen.js"

/**
 * Opens a dialog on top of everything. It keeps the focus until it is closed and gives it back afterwards.
 *
 * @param {String} title
 * @param {Array} content elements
 */
export const openDialog = (title, content) => {
	const dialog = DomHelper.createElement("dialog", {}, { className: "dialog" })
	const heading = createText("h2", title)
	heading.id = "dialogTitle"
	dialog.setAttribute("aria-labelledby", heading.id)
	dialog.append(heading, ...content)
	dialog.addEventListener("close", () => dialog.remove())
	document.querySelectorAll("dialog").forEach(open => open.close())
	document.body.appendChild(dialog)
	dialog.showModal()
	return dialog
}

export const isDialogOpen = () => !!document.querySelector("dialog[open]")

/**
 * Asks before something is done that can't be undone.
 */
export const confirmAction = (title, text, actionLabel, onConfirm) => {
	const buttons = DomHelper.createDivWithClass("dialogButtons")
	const dialog = openDialog(title, [createText("p", text), buttons])
	const cancel = createButton("Cancel", () => dialog.close())
	buttons.append(
		cancel,
		createButton(
			actionLabel,
			() => {
				dialog.close()
				onConfirm()
			},
			"danger"
		)
	)
	cancel.focus()
}
