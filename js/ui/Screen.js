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
		this.onClose = onClose
		this.element = DomHelper.createDivWithClass("screen")
		const header = DomHelper.createDivWithClass("screenHeader")
		if (canClose) {
			const back = DomHelper.createGlyphiconButton("", "arrow-left", () =>
				this.close()
			)
			back.setAttribute("aria-label", "Back")
			header.appendChild(back)
		}
		header.appendChild(createText("h1", title))
		this.content = DomHelper.createDivWithClass("screenContent")
		DomHelper.appendChildren(this.element, [header, this.content])
	}
	open() {
		if (!openScreens.includes(this)) {
			openScreens.push(this)
			document.body.appendChild(this.element)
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
