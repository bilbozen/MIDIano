import { DomHelper } from "./DomHelper.js"
import {
	getTrack,
	getTrackColor,
	getTracks,
	setTrackColor
} from "../player/Tracks.js"
import { getPlayer } from "../player/Player.js"
import { makeCollapsible } from "./Collapsible.js"
import { SettingUI } from "./SettingUI.js"

/**
 *  Handles creation of the Track-Divs that give control over volume, diplay, color...
 *
 *  Directly changes values in the track objects
 */

export const createTrackDivs = () => {
	return Object.keys(getTracks()).map(trackId => createTrackDiv(trackId))
}

export const createTrackDiv = trackId => {
	const trackObj = getTrack(trackId)
	let volumeSlider,
		muteButton,
		hideButton,
		trackName,
		instrumentName,
		requireToPlayAlongButton,
		clickableTitleDiv

	let trackDiv = DomHelper.createDivWithIdAndClass(
		"trackDiv" + trackId,
		"innerMenuContDiv settingGroupContainer",
		{ borderLeftColor: getTrackColor(trackId).white }
	)

	clickableTitleDiv = DomHelper.createElementWithClass(
		"clickableTitle",
		"button",
		{},
		{ type: "button" }
	)

	//Name
	trackName = DomHelper.createDivWithIdAndClass(
		"trackName" + trackId,
		"trackName"
	)
	trackName.textContent = trackObj.name

	//Instrument
	let currentInstrument = getPlayer().getCurrentTrackInstrument(trackObj.index)
	instrumentName = DomHelper.createDivWithIdAndClass(
		"instrumentName" + trackObj.index,
		"instrumentName"
	)
	instrumentName.textContent = formatInstrument(currentInstrument)

	let btnGrp = DomHelper.createButtonGroup(false)

	//Track Volume
	volumeSlider = SettingUI.createSettingDiv({
		type: "slider",
		label: "Volume ",
		value: trackObj.volume,
		min: 0,
		max: 200,
		step: 1,
		onChange: value => {
			if (trackObj.volume == 0 && value != 0) {
				muteButton.querySelector("input").checked = false
			} else if (trackObj.volume != 0 && value == 0) {
				muteButton.querySelector("input").checked = true
			}
			trackObj.volume = parseInt(value)
		}
	})

	//Hide Track
	hideButton = SettingUI.createSettingDiv({
		type: "checkbox",
		label: "Show track",
		value: trackObj.draw,
		onChange: () => {
			if (trackObj.draw) {
				trackObj.draw = false
			} else {
				trackObj.draw = true
			}
		}
	})

	//Mute Track
	muteButton = SettingUI.createSettingDiv({
		type: "checkbox",
		label: "Mute track",
		value: trackObj.volume == 0,
		onChange: () => {
			let volumeSliderInput = volumeSlider.querySelector("input")
			let volumeSliderLabel = volumeSlider.querySelector(".sliderVal")
			if (trackObj.volume == 0) {
				let volume = trackObj.volumeAtMute || 100
				trackObj.volume = volume
				volumeSliderInput.value = volume
				trackObj.volumeAtMute = 0
				volumeSliderLabel.innerHTML = volume
			} else {
				trackObj.volumeAtMute = trackObj.volume
				trackObj.volume = 0
				volumeSliderInput.value = 0
				volumeSliderLabel.innerHTML = 0
			}
		}
	})

	//Require Track to play along
	requireToPlayAlongButton = SettingUI.createSettingDiv({
		type: "checkbox",
		label: "Require playalong",
		value: trackObj.requiredToPlay,
		onChange: () => {
			trackObj.requiredToPlay = !trackObj.requiredToPlay
			getPlayer().playalong.reset()
		}
	})

	let colorPickerWhite = SettingUI.createColorSettingDiv({
		type: "color",
		label: "White note color",
		value: getTrackColor(trackId).white,
		onChange: colorString => {
			trackDiv.style.borderLeftColor = colorString
			setTrackColor(trackId, "white", colorString)
			getPlayer().saveSongSettings()
		}
	})
	let colorPickerBlack = SettingUI.createColorSettingDiv({
		type: "color",
		label: "Black note color",
		value: getTrackColor(trackId).black,
		onChange: colorString => {
			setTrackColor(trackId, "black", colorString)
			getPlayer().saveSongSettings()
		}
	})

	DomHelper.appendChildren(btnGrp, [
		hideButton,
		muteButton,
		requireToPlayAlongButton,
		colorPickerWhite,
		colorPickerBlack
	])

	const names = DomHelper.createDivWithClass("trackNames")
	names.append(trackName, instrumentName)
	clickableTitleDiv.appendChild(names)
	DomHelper.appendChildren(trackDiv, [
		clickableTitleDiv,
		volumeSlider,
		btnGrp
	])

	makeCollapsible(trackDiv, clickableTitleDiv, false)

	const save = () => getPlayer().saveSongSettings()
	trackDiv.addEventListener("change", save)
	trackDiv.addEventListener("click", save)
	return trackDiv
}

/**
 * "acoustic_grand_piano" to "Acoustic grand piano"
 */
const formatInstrument = name =>
	name.charAt(0).toUpperCase() + name.slice(1).replace(/_/g, " ")
