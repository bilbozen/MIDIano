import { DomHelper } from "./DomHelper.js"
import { createText, Screen } from "./Screen.js"

/**
 * @param {Array} entries [{ title, text, glyph, onClick }]
 */
export const createMainMenu = entries => {
	const screen = new Screen("Midiano", { canClose: false })
	const list = DomHelper.createDivWithClass("mainMenu")
	entries.forEach(({ title, text, glyph, onClick }) => {
		const tile = DomHelper.createElement(
			"button",
			{},
			{ className: "menuTile", type: "button", onclick: onClick }
		)
		tile.append(
			DomHelper.getGlyphicon(glyph),
			createText("b", title),
			createText("small", text)
		)
		list.appendChild(tile)
	})
	screen.add(list)
	return screen
}
