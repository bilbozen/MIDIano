import { createIcon } from "./Icons.js"

/**
 * Lets the title show and hide everything else in the container.
 *
 * @param {HTMLElement} container
 * @param {HTMLElement} title button inside of the container
 * @param {Boolean} isCollapsed
 */
export const makeCollapsible = (container, title, isCollapsed) => {
	const setCollapsed = collapsed => {
		container.classList.toggle("collapsed", collapsed)
		title.setAttribute("aria-expanded", !collapsed)
	}
	title.appendChild(createIcon("chevron-down"))
	title.addEventListener("click", () =>
		setCollapsed(!container.classList.contains("collapsed"))
	)
	setCollapsed(isCollapsed)
}
