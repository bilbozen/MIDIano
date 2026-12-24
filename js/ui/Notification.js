import { DomHelper } from "./DomHelper.js"

export class Notification {
	static create(message, time) {
		time = time || 1500
		document.querySelectorAll(".notification").forEach(old => old.remove())
		let notifEl = DomHelper.createDivWithClass("notification")
		notifEl.setAttribute("role", "status")
		notifEl.textContent = message
		document.body.appendChild(notifEl)
		window.setTimeout(() => notifEl.remove(), time)
	}
}
