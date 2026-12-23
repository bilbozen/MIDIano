let promise = null

/**
 * VexFlow is large, so it is loaded when the sheet music is shown for the first time.
 */
export const loadVexFlow = () => {
	if (!promise) {
		promise = new Promise((resolve, reject) => {
			const script = document.createElement("script")
			script.src = "./lib/vexflow/vexflow-bravura.js"
			script.onload = () => resolve(window.Vex.Flow)
			script.onerror = () => {
				promise = null
				reject(new Error("Couldn't load the sheet music library"))
			}
			document.head.appendChild(script)
		})
	}
	return promise
}
