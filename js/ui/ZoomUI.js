import { DomHelper } from "./DomHelper.js"

const LABELS = {
	zoomInButton: "Zoom in",
	zoomOutButton: "Zoom out",
	moveViewLeftButton: "Move view left",
	moveViewRightButton: "Move view right"
}

export class ZoomUI {
	getContentDiv(render, ui) {
		let cont = DomHelper.createDivWithClass("zoomGroup btn-group")
		//zoomIn
		cont.appendChild(
			DomHelper.createIconButton("zoomInButton", "zoom-in", () =>
				render.renderDimensions.zoomIn()
			)
		)

		//zoomOut
		cont.appendChild(
			DomHelper.createIconButton("zoomOutButton", "zoom-out", () =>
				render.renderDimensions.zoomOut()
			)
		)
		//moveLeft
		cont.appendChild(
			DomHelper.createIconButton("moveViewLeftButton", "arrow-left", () =>
				render.renderDimensions.moveViewLeft()
			)
		)

		//moveRight
		cont.appendChild(
			DomHelper.createIconButton("moveViewRightButton", "arrow-right", () =>
				render.renderDimensions.moveViewRight()
			)
		)
		const fitSongButton = DomHelper.createTextButton(
			"fitSongButton",
			"Fit song",
			() => ui.fitSong()
		)
		//FitSong
		cont.appendChild(fitSongButton)
		//ShowAll
		cont.appendChild(
			DomHelper.createTextButton("showAllButton", "Show all", () =>
				render.renderDimensions.showAll()
			)
		)
		cont.querySelectorAll(".btn").forEach(button => {
			const label = LABELS[button.id]
			if (!label) return
			button.title = label
			button.setAttribute("aria-label", label)
		})
		return cont
	}
}
