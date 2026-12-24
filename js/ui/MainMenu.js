import { DomHelper } from "./DomHelper.js"
import { createIcon } from "./Icons.js"
import { createText, Screen } from "./Screen.js"

/**
 * @param {Array} modes [{ title, text, icon, onClick }]
 * @param {Array} tools the same, shown smaller below the modes
 */
export const createMainMenu = (modes, tools) => {
	const screen = new Screen("Midiano", { canClose: false })
	screen.element.classList.add("menuScreen")
	screen.add(createTiles(modes, "modeTiles"), createTiles(tools, "toolTiles"))
	return screen
}

const createTiles = (entries, className) => {
	const list = DomHelper.createDivWithClass(className)
	entries.forEach(({ title, text, icon, onClick }) => {
		const tile = DomHelper.createElement(
			"button",
			{},
			{ className: "menuTile", type: "button", onclick: onClick }
		)
		tile.append(
			createIcon(icon),
			createText("b", title),
			createText("small", text)
		)
		list.appendChild(tile)
	})
	return list
}
