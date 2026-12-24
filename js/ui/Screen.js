import { DomHelper } from "./DomHelper.js"

const openScreens = []

/**
 * A page that covers the whole player, for example the main menu or the song library.
 */
export class Screen {
	/**
	 * @param {String} title
	 * @param {Object} options { canClose, onClose }
	 */
	constructor(title, { canClose = true, onClose } = {}) {
		this.canClose = canClose
		this.onClose = onClose
		this.element = DomHelper.createDivWithClass("screen")
		const header = DomHelper.createDivWithClass("screenHeader")
		if (canClose) {
			const back = DomHelper.createIconButton("", "arrow-left", () =>
				this.close()
			)
			back.setAttribute("aria-label", "Back")
			header.appendChild(back)
		}
		this.heading = createText("h1", title)
		//Gets the focus when the screen opens, so that the keyboard continues from there
		this.heading.tabIndex = -1
		header.appendChild(this.heading)
		this.content = DomHelper.createDivWithClass("screenContent")
		DomHelper.appendChildren(this.element, [header, this.content])
	}
	open() {
		if (!openScreens.includes(this)) {
			openScreens.push(this)
			this.opener = document.activeElement
			document.body.appendChild(this.element)
			updateInert()
			this.heading.focus({ preventScroll: true })
		}
		return this
	}
	close() {
		this.hide()
		if (this.onClose) this.onClose()
	}
	/**
	 * Removes the screen without calling onClose
	 */
	hide() {
		const index = openScreens.indexOf(this)
		if (index == -1) return
		openScreens.splice(index, 1)
		this.element.remove()
		updateInert()
		if (this.opener && this.opener.isConnected) this.opener.focus()
	}
	clear() {
		this.content.innerHTML = ""
	}
	add(...elements) {
		DomHelper.appendChildren(this.content, elements)
		return this
	}
}

export const isAnyScreenOpen = () => openScreens.length > 0

/**
 * @returns {Boolean} whether there was a screen that could be closed
 */
export const closeTopScreen = () => {
	const screen = openScreens[openScreens.length - 1]
	if (!screen || !screen.canClose) return false
	screen.close()
	return true
}

/**
 * Only the screen on top can be reached with the keyboard.
 */
const updateInert = () => {
	document
		.querySelectorAll(".toolbar, .sidePanel, .zoomGroup, .modeBar, #sheetContainer")
		.forEach(element => (element.inert = openScreens.length > 0))
	openScreens.forEach(
		(screen, index) => (screen.element.inert = index < openScreens.length - 1)
	)
}

/**
 * Text is set as textContent, because song names come from files of the user.
 */
export const createText = (tag, text, className = "") =>
	DomHelper.createElement(tag, {}, { textContent: text, className })

export const createButton = (text, onClick, className = "") => {
	const button = DomHelper.createTextButton("", "", onClick)
	button.prepend(text)
	if (className) button.classList.add(...className.split(" "))
	return button
}

export const createSelect = (label, options, value, onChange) => {
	const container = DomHelper.createElement(
		"label",
		{},
		{ className: "selectField" }
	)
	const select = DomHelper.createElement("select", {}, { className: "inputSelect" })
	options.forEach(option => {
		const { text, value: optionValue } =
			typeof option == "object" ? option : { text: option, value: option }
		select.appendChild(
			DomHelper.createElement(
				"option",
				{},
				{ textContent: text, value: optionValue }
			)
		)
	})
	select.value = value
	select.onchange = () => onChange(select.value)
	container.append(label, select)
	return container
}

export const formatDate = timestamp =>
	timestamp ? new Date(timestamp).toLocaleDateString() : "Never"
