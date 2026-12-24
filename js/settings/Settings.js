import { getDefaultSettings } from "./DefaultSettings.js"
import { SettingUI } from "../ui/SettingUI.js"
import {
	getGlobalSavedSettings,
	saveCurrentSettings
} from "./LocalStorageHandler.js"

//Has to be increased when saved values of an earlier version should not be used anymore
const SETTINGS_VERSION = 2

class Settings {
	constructor(ui) {
		this.settings = getDefaultSettings()
		let savedSettings = getGlobalSavedSettings()
		//The piano is at the edge of the screen since version 2
		if (!(savedSettings.version >= 2)) delete savedSettings.pianoPosition

		this.settingsById = {}
		Object.keys(this.settings).forEach(tabId =>
			Object.keys(this.settings[tabId]).forEach(categoryId =>
				this.settings[tabId][categoryId].forEach(setting => {
					this.settingsById[setting.id] = setting

					if (savedSettings.hasOwnProperty(setting.id)) {
						setting.value = savedSettings[setting.id]
					}
				})
			)
		)
		this.settingsUi = new SettingUI()
	}
	setSettingValue(settingId, value) {
		this.settingsById[settingId].value = value
	}
}

const globalSettings = new Settings()
export const getSetting = settingId => {
	if (globalSettings == null) {
		globalSettings = new Settings()
	}
	return globalSettings.settingsById[settingId]
		? globalSettings.settingsById[settingId].value
		: null
}
export const setSetting = (settingId, value) => {
	globalSettings.settingsById[settingId].value = value
	if (settingCallbacks.hasOwnProperty(settingId)) {
		settingCallbacks[settingId].forEach(callback => callback())
	}
	saveCurrentSettings()
}
export const getSettingDefinition = settingId =>
	globalSettings.settingsById[settingId]
export const getSettingsDiv = () => {
	return globalSettings.settingsUi.getSettingsDiv(globalSettings.settings)
}
var settingCallbacks = {}
export const setSettingCallback = (settingId, callback) => {
	if (!settingCallbacks.hasOwnProperty(settingId)) {
		settingCallbacks[settingId] = []
	}
	settingCallbacks[settingId].push(callback)
}
const actions = {}
/**
 * Registers what happens when the button of a setting with the type "action" is clicked.
 */
export const setSettingAction = (settingId, callback) => {
	actions[settingId] = callback
}
export const runSettingAction = settingId => {
	if (actions[settingId]) actions[settingId]()
}
export const getSettingObject = () => {
	let obj = { version: SETTINGS_VERSION }
	for (let key in globalSettings.settingsById) {
		if (globalSettings.settingsById[key].type == "action") continue
		obj[key] = globalSettings.settingsById[key].value
	}
	return obj
}

export const resetSettingsToDefault = () => {
	let defaultSettings = getDefaultSettings()
	Object.keys(defaultSettings).forEach(tabId =>
		Object.keys(defaultSettings[tabId]).forEach(categoryId =>
			defaultSettings[tabId][categoryId].forEach(setting => {
				globalSettings.settingsById[setting.id].value = setting.value
			})
		)
	)

	Object.keys(settingCallbacks).forEach(settingId =>
		settingCallbacks[settingId].forEach(callback => callback())
	)
	saveCurrentSettings()

	let parent = globalSettings.settingsUi.getSettingsDiv(globalSettings.settings)
		.parentElement
	parent.removeChild(
		globalSettings.settingsUi.getSettingsDiv(globalSettings.settings)
	)
	globalSettings.settingsUi.mainDiv = null
	parent.appendChild(getSettingsDiv())
}
