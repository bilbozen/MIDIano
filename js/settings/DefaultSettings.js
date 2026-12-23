import { getSetting, setSetting } from "./Settings.js"

export const getDefaultSettings = () => {
	let copy = {}
	for (let tab in defaultSettings) {
		copy[tab] = {}
		for (let category in defaultSettings[tab]) {
			copy[tab][category] = []
			defaultSettings[tab][category].forEach(setting => {
				let settingCopy = {}
				for (let attribute in setting) {
					settingCopy[attribute] = setting[attribute]
				}
				copy[tab][category].push(settingCopy)
			})
		}
	}
	return copy
}
const TAB_GENERAL = "General"
const TAB_AUDIO = "Audio"
const TAB_VIDEO = "Video"

const defaultSettings = {
	//tabs
	General: {
		//default or subcategory
		default: [
			{
				type: "slider",
				id: "countInBeats",
				label: "Count-in before playing (beats)",
				value: 0,
				min: 0,
				max: 8,
				step: 1,
				onChange: value => setSetting("countInBeats", parseFloat(value))
			},
			{
				type: "checkbox",
				id: "saveUploadedSongs",
				label: "Save uploaded songs in browser",
				value: true,
				onChange: ev => setSetting("saveUploadedSongs", ev.target.checked)
			},
			{
				type: "slider",
				id: "renderOffset",
				label: "Render offset (ms)",
				value: 0,
				min: -250,
				max: 250,
				step: 1,
				onChange: value => setSetting("renderOffset", value)
			},
			{
				type: "checkbox",
				id: "reverseNoteDirection",
				label: "Reverse note direction",
				value: false,
				onChange: ev => {
					setSetting("reverseNoteDirection", ev.target.checked)
					setSetting(
						"pianoPosition",
						Math.abs(parseInt(getSetting("pianoPosition")) + 1)
					)
				}
			},

			{
				type: "checkbox",
				id: "showBPM",
				label: "Show BPM",
				value: true,
				onChange: ev => setSetting("showBPM", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showMiliseconds",
				label: "Show milliseconds",
				value: true,
				onChange: ev => setSetting("showMiliseconds", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showNoteDebugInfo",
				label: "Enable debug info on hover over note",
				value: false,
				onChange: ev => setSetting("showNoteDebugInfo", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showMarkersSong",
				label: "Show markers in the song",
				value: false,
				onChange: ev => setSetting("showMarkersSong", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showMarkersTimeline",
				label: "Show markers on timeline",
				value: false,
				onChange: ev => setSetting("showMarkersTimeline", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showFps",
				label: "Show FPS",
				value: false,
				onChange: ev => setSetting("showFps", ev.target.checked)
			},
			{
				type: "color",
				id: "inputNoteColor",
				label: "Your note color",
				value: "rgba(40,155,155,0.8)",
				onChange: value => setSetting("inputNoteColor", value)
			}
		],
		"On Screen Piano": [
			{
				type: "checkbox",
				id: "clickablePiano",
				label: "Clickable piano",
				value: true,
				onChange: ev => setSetting("clickablePiano", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showKeyNamesOnPianoWhite",
				label: "Show white key names on piano",
				value: true,
				onChange: ev =>
					setSetting("showKeyNamesOnPianoWhite", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showKeyNamesOnPianoBlack",
				label: "Show black key names on piano",
				value: true,
				onChange: ev =>
					setSetting("showKeyNamesOnPianoBlack", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "highlightActivePianoKeys",
				label: "Color active piano keys",
				value: true,
				onChange: ev =>
					setSetting("highlightActivePianoKeys", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "drawPianoKeyHitEffect",
				label: "Piano Hit key effect",
				value: true,
				onChange: ev => setSetting("drawPianoKeyHitEffect", ev.target.checked)
			},
			{
				type: "slider",
				id: "pianoPosition",
				label: "Piano Position",
				value: 20,
				min: 0,
				max: 100,
				step: 1,
				onChange: value => setSetting("pianoPosition", value)
			},
			{
				type: "slider",
				id: "whiteKeyHeight",
				label: "Height (%) - White keys",
				value: 100,
				min: 0,
				max: 200,
				step: 1,
				onChange: value => setSetting("whiteKeyHeight", value)
			},
			{
				type: "slider",
				id: "blackKeyHeight",
				label: "Height (%) - Black keys",
				value: 100,
				min: 0,
				max: 200,
				step: 1,
				onChange: value => setSetting("blackKeyHeight", value)
			}
		],
		"Looping": [
			{
				type: "checkbox",
				id: "loopAutoReset",
				label: "Auto reset to loop start",
				value: true,
				onChange: ev => setSetting("loopAutoReset", ev.target.checked)
			},
			{
				type: "slider",
				id: "loopDelayBeats",
				label: "Loop delay (beats)",
				value: 4,
				min: 0,
				max: 16,
				step: 1,
				onChange: value => setSetting("loopDelayBeats", parseFloat(value))
			},
			{
				type: "checkbox",
				id: "loopCountIn",
				label: "Play beats before loop",
				value: true,
				onChange: ev => setSetting("loopCountIn", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "loopMuteOutside",
				label: "Mute notes outside of loop",
				value: true,
				onChange: ev => setSetting("loopMuteOutside", ev.target.checked)
			}
		],
		"Playalong": [
			{
				type: "checkbox",
				id: "playalongStrict",
				label: "Strict mode",
				value: false,
				onChange: ev => setSetting("playalongStrict", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "playalongRequireChords",
				label: "Require chords to be played together",
				value: true,
				onChange: ev => setSetting("playalongRequireChords", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "playalongMarkKeys",
				label: "Mark keys to play",
				value: true,
				onChange: ev => setSetting("playalongMarkKeys", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "playalongRestrictRange",
				label: "Restrict input to range for playalong",
				value: false,
				onChange: ev => setSetting("playalongRestrictRange", ev.target.checked)
			},
			{
				type: "slider",
				id: "playalongMinKey",
				label: "Minimum input key (1 - 88)",
				value: 1,
				min: 1,
				max: 88,
				step: 1,
				onChange: value => setSetting("playalongMinKey", parseFloat(value))
			},
			{
				type: "slider",
				id: "playalongMaxKey",
				label: "Maximum input key (1 - 88)",
				value: 88,
				min: 1,
				max: 88,
				step: 1,
				onChange: value => setSetting("playalongMaxKey", parseFloat(value))
			}
		],
		"Scored Mode": [
			{
				type: "checkbox",
				id: "scoredMuteOwnTracks",
				label: "Mute the hands you play",
				value: true,
				onChange: ev => setSetting("scoredMuteOwnTracks", ev.target.checked)
			}
		],
		"MIDI": [
			{
				type: "slider",
				id: "midiInputOffset",
				label: "Input timing offset (ms)",
				value: 0,
				min: -250,
				max: 250,
				step: 5,
				onChange: value => setSetting("midiInputOffset", parseFloat(value))
			},
			{
				type: "slider",
				id: "midiInputTranspose",
				label: "Transpose MIDI input",
				value: 0,
				min: -24,
				max: 24,
				step: 1,
				onChange: value => setSetting("midiInputTranspose", parseFloat(value))
			},
			{
				type: "checkbox",
				id: "midiInputSound",
				label: "Play sound for MIDI input",
				value: true,
				onChange: ev => setSetting("midiInputSound", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "midiLightKeys",
				label: "Highlight keyboard keys to be played",
				value: false,
				onChange: ev => setSetting("midiLightKeys", ev.target.checked)
			},
			{
				type: "slider",
				id: "midiLightChannel",
				label: "Highlight keys MIDI channel",
				value: 1,
				min: 1,
				max: 16,
				step: 1,
				onChange: value => setSetting("midiLightChannel", parseFloat(value))
			}
		],
		"Sheet Music": [
			{
				type: "slider",
				id: "sheetRows",
				label: "Rows shown",
				value: 1,
				min: 1,
				max: 4,
				step: 1,
				onChange: value => setSetting("sheetRows", parseFloat(value))
			},
			{
				type: "slider",
				id: "sheetScale",
				label: "Size (%)",
				value: 80,
				min: 40,
				max: 160,
				step: 5,
				onChange: value => setSetting("sheetScale", parseFloat(value))
			},
			{
				type: "slider",
				id: "sheetRowGap",
				label: "Row gap (px)",
				value: 10,
				min: 0,
				max: 120,
				step: 5,
				onChange: value => setSetting("sheetRowGap", parseFloat(value))
			},
			{
				type: "list",
				id: "sheetKey",
				label: "Key",
				value: "Song key",
				list: ["Song key", "Cb", "Gb", "Db", "Ab", "Eb", "Bb", "F", "C", "G", "D", "A", "E", "B", "F#", "C#"],
				onChange: value => setSetting("sheetKey", value)
			},
			{
				type: "list",
				id: "sheetMeasureNumbers",
				label: "Measure numbers",
				value: "Every row",
				list: ["Every row", "Every measure", "Never"],
				onChange: value => setSetting("sheetMeasureNumbers", value)
			},
			{
				type: "checkbox",
				id: "sheetChords",
				label: "Show chord names",
				value: false,
				onChange: ev => setSetting("sheetChords", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "sheetNoteNames",
				label: "Show note names",
				value: false,
				onChange: ev => setSetting("sheetNoteNames", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "sheetAutoScroll",
				label: "Follow the song",
				value: true,
				onChange: ev => setSetting("sheetAutoScroll", ev.target.checked)
			}
		],
		"Note Labels": [
			{
				type: "list",
				id: "noteLabels",
				label: "Labels on notes",
				value: "None",
				list: ["None", "Note names", "Fingering"],
				onChange: value => setSetting("noteLabels", value)
			},
			{
				type: "list",
				id: "noteNameMode",
				label: "Black keys as",
				value: "Sharps",
				list: ["Sharps", "Flats", "Song key"],
				onChange: value => setSetting("noteNameMode", value)
			},
			{
				type: "slider",
				id: "noteLabelSize",
				label: "Label size (px)",
				value: 14,
				min: 8,
				max: 40,
				step: 1,
				onChange: value => setSetting("noteLabelSize", parseFloat(value))
			},
			{
				type: "checkbox",
				id: "showChordNames",
				label: "Show chord names",
				value: false,
				onChange: ev => setSetting("showChordNames", ev.target.checked)
			},
			{
				type: "slider",
				id: "chordLabelSize",
				label: "Chord label size (px)",
				value: 18,
				min: 8,
				max: 48,
				step: 1,
				onChange: value => setSetting("chordLabelSize", parseFloat(value))
			},
			{
				type: "checkbox",
				id: "showKeyBindings",
				label: "Show key bindings on piano",
				value: false,
				onChange: ev => setSetting("showKeyBindings", ev.target.checked)
			}
		],
		"Tools": [
			{
				type: "action",
				id: "hotkeys",
				label: "Hotkeys and key bindings"
			},
			{
				type: "action",
				id: "midiSetup",
				label: "MIDI keyboard setup"
			},
			{
				type: "action",
				id: "offline",
				label: "Offline cache"
			},
			{
				type: "action",
				id: "backup",
				label: "Export and import"
			}
		]
	},

	Video: {
		default: [
			{
				type: "slider",
				id: "noteToHeightConst",
				label: "Seconds shown on screen",
				value: 3,
				min: 0.1,
				max: 30,
				step: 0.1,
				onChange: value => setSetting("noteToHeightConst", value)
			}
		],
		"Note Colors": [
			{
				type: "list",
				id: "noteColorMode",
				label: "Color notes by",
				value: "Track",
				list: ["Track", "Pitch", "Finger"],
				onChange: value => setSetting("noteColorMode", value)
			}
		],
		"Note Appearance": [
			{
				type: "checkbox",
				id: "showHitKeys",
				label: "Active Notes effect",
				value: true,
				onChange: ev => setSetting("showHitKeys", ev.target.checked)
			},

			{
				type: "checkbox",
				id: "strokeActiveNotes",
				label: "Stroke active notes",
				value: true,
				onChange: ev => setSetting("strokeActiveNotes", ev.target.checked)
			},
			{
				type: "color",
				id: "strokeActiveNotesColor",
				label: "Stroke color",
				value: "rgba(240,240,240,0.5)",
				onChange: value => setSetting("strokeActiveNotesColor", value)
			},
			{
				type: "slider",
				id: "strokeActiveNotesWidth",
				label: "Stroke width",
				value: "4",
				min: 1,
				max: 10,
				step: 0.5,
				onChange: value => setSetting("strokeActiveNotesWidth", value)
			},
			{
				type: "checkbox",
				id: "strokeNotes",
				label: "Stroke notes",
				value: true,
				onChange: ev => setSetting("strokeNotes", ev.target.checked)
			},
			{
				type: "color",
				id: "strokeNotesColor",
				label: "Stroke color",
				value: "rgba(0,0,0,1)",
				onChange: value => setSetting("strokeNotesColor", value)
			},
			{
				type: "slider",
				id: "strokeNotesWidth",
				label: "Stroke width",
				value: "1",
				min: 1,
				max: 10,
				step: 0.5,
				onChange: value => setSetting("strokeNotesWidth", value)
			},
			{
				type: "checkbox",
				id: "roundedNotes",
				label: "Rounded notes",
				value: true,
				onChange: ev => setSetting("roundedNotes", ev.target.checked)
			},
			//TODO fix getAlphaFromY in Noterender.
			// {
			// 	type: "checkbox",
			// 	id: "fadeInNotes",
			// 	label: "Enable fade in effect",
			// 	value: true,
			// 	onChange: ev => setSetting("fadeInNotes", ev.target.checked)
			// },
			{
				type: "slider",
				id: "noteBorderRadius",
				label: "Note border radius (%)",
				value: 15,
				min: 0,
				max: 50,
				step: 1,
				onChange: value => setSetting("noteBorderRadius", value)
			},
			{
				type: "slider",
				id: "minNoteHeight",
				label: "Minimum Note height (px)",
				value: 10,
				min: 1,
				max: 50,
				step: 1,
				onChange: value => setSetting("minNoteHeight", value)
			},
			{
				type: "slider",
				id: "noteEndedShrink",
				label: "Played Notes shrink speed",
				value: 1,
				min: 0,
				max: 5,
				step: 0.1,
				onChange: value => setSetting("noteEndedShrink", value)
			},
			{
				type: "slider",
				id: "playedNoteFalloffSpeed",
				label: "Played Note Speed",
				value: 1,
				min: 0.1,
				max: 10,
				step: 0.1,
				onChange: value => setSetting("playedNoteFalloffSpeed", value)
			}
		],
		Sustain: [
			{
				type: "checkbox",
				id: "showSustainOnOffs",
				label: "Draw Sustain On/Off Events",
				value: false,
				onChange: function (ev) {
					setSetting("showSustainOnOffs", ev.target.checked)
				}
			},
			{
				type: "checkbox",
				id: "showSustainPeriods",
				label: "Draw Sustain Periods",
				value: false,
				onChange: ev => setSetting("showSustainPeriods", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showSustainedNotes",
				label: "Draw Sustained Notes",
				value: false,
				onChange: ev => setSetting("showSustainedNotes", ev.target.checked)
			},
			{
				type: "slider",
				id: "sustainedNotesOpacity",
				label: "Sustained Notes Opacity (%)",
				value: 50,
				min: 0,
				max: 100,
				step: 1,
				onChange: value => setSetting("sustainedNotesOpacity", value)
			}
		],
		Particles: [
			{
				type: "checkbox",
				id: "showParticlesTop",
				label: "Enable top particles",
				value: true,
				onChange: ev => setSetting("showParticlesTop", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "showParticlesBottom",
				label: "Enable bottom particles ",
				value: true,
				onChange: ev => setSetting("showParticlesBottom", ev.target.checked)
			},
			{
				type: "checkbox",
				id: "particleStroke",
				label: "Stroke particles",
				value: true,
				onChange: ev => setSetting("particleStroke", ev.target.checked)
			},
			{
				type: "slider",
				id: "particleBlur",
				label: "Particle blur amount (px)",
				value: 3,
				min: 0,
				max: 10,
				step: 1,
				onChange: value => setSetting("particleBlur", value)
			},
			{
				type: "slider",
				id: "particleAmount",
				label: "Particle Amount (per frame)",
				value: 3,
				min: 0,
				max: 15,
				step: 1,
				onChange: value => setSetting("particleAmount", value)
			},
			{
				type: "slider",
				id: "particleSize",
				label: "Particle Size",
				value: 6,
				min: 0,
				max: 10,
				step: 1,
				onChange: value => setSetting("particleSize", value)
			},
			{
				type: "slider",
				id: "particleLife",
				label: "Particle Duration",
				value: 20,
				min: 1,
				max: 150,
				step: 1,
				onChange: value => setSetting("particleLife", value)
			},
			{
				type: "slider",
				id: "particleSpeed",
				label: "Particle Speed",
				value: 4,
				min: 1,
				max: 15,
				step: 1,
				onChange: value => setSetting("particleSpeed", value)
			}
		],
		Background: [
			{
				type: "action",
				id: "backgroundImage",
				label: "Choose background image"
			},
			{
				type: "action",
				id: "removeBackgroundImage",
				label: "Remove background image"
			},
			{
				type: "color",
				id: "bgColBlack",
				label: "Black key lanes",
				value: "rgba(0,0,0,0)",
				onChange: value => setSetting("bgColBlack", value)
			},
			{
				type: "color",
				id: "bgCol1",
				label: "Background fill color 1",
				value: "rgba(40,40,40,0.8)",
				onChange: value => {
					setSetting("bgCol1", value)
				}
			},
			{
				type: "color",
				id: "bgCol2",
				label: "Background fill color 2",
				value: "rgba(25,25,25,1)",
				onChange: value => {
					setSetting("bgCol2", value)
				}
			},
			{
				type: "color",
				id: "bgCol3",
				label: "Background stroke color",
				value: "rgba(10,10,10,0.5)",
				onChange: value => {
					setSetting("bgCol3", value)
				}
			}
		]
	},
	Audio: {
		default: [
			{
				type: "slider",
				id: "masterVolume",
				label: "Master volume",
				value: 100,
				min: 0,
				max: 100,
				step: 1,
				onChange: value => setSetting("masterVolume", parseFloat(value))
			},
			{
				type: "list",
				id: "soundfontName",
				label: "Soundfont",
				value: "MusyngKite",
				list: ["MusyngKite", "FluidR3_GM", "FatBoy"],
				onChange: newVal => setSetting("soundfontName", newVal)
			},
			{
				type: "checkbox",
				id: "sustainEnabled",
				label: "Enable Sustain",
				value: true,
				onChange: function (ev) {
					setSetting("sustainEnabled", ev.target.checked)
				}.bind(this)
			},
			{
				type: "checkbox",
				id: "enableMetronome",
				label: "Enable Metronome",
				value: false,
				onChange: function (ev) {
					setSetting("enableMetronome", ev.target.checked)
				}.bind(this)
			},
			{
				type: "slider",
				id: "metronomeVolume",
				label: "Metronome Volume",
				value: 0.5,
				min: 0,
				max: 1,
				step: 0.1,
				onChange: value => setSetting("metronomeVolume", value)
			}
		],
		Equalizer: [
			{
				type: "slider",
				id: "eq60",
				label: "60 Hz (dB)",
				value: 0,
				min: -12,
				max: 12,
				step: 1,
				onChange: value => setSetting("eq60", parseFloat(value))
			},
			{
				type: "slider",
				id: "eq250",
				label: "250 Hz (dB)",
				value: 0,
				min: -12,
				max: 12,
				step: 1,
				onChange: value => setSetting("eq250", parseFloat(value))
			},
			{
				type: "slider",
				id: "eq1000",
				label: "1 kHz (dB)",
				value: 0,
				min: -12,
				max: 12,
				step: 1,
				onChange: value => setSetting("eq1000", parseFloat(value))
			},
			{
				type: "slider",
				id: "eq4000",
				label: "4 kHz (dB)",
				value: 0,
				min: -12,
				max: 12,
				step: 1,
				onChange: value => setSetting("eq4000", parseFloat(value))
			},
			{
				type: "slider",
				id: "eq12000",
				label: "12 kHz (dB)",
				value: 0,
				min: -12,
				max: 12,
				step: 1,
				onChange: value => setSetting("eq12000", parseFloat(value))
			}
		],
		"ADSR Envelope": [
			{
				type: "slider",
				id: "adsrAttack",
				label: "Attack (Seconds)",
				value: 0,
				min: 0,
				max: 2,
				step: 0.01,
				onChange: value => setSetting("adsrAttack", value)
			},
			{
				type: "slider",
				id: "adsrDecay",
				label: "Decay (Seconds)",
				value: 0,
				min: 0,
				max: 0.5,
				step: 0.01,
				onChange: value => setSetting("adsrDecay", value)
			},
			{
				type: "slider",
				id: "adsrSustain",
				label: "Sustain (%)",
				value: 100,
				min: 0,
				max: 100,
				step: 1,
				onChange: value => setSetting("adsrSustain", value)
			},
			{
				type: "slider",
				id: "adsrReleaseKey",
				label: "Release - Key (Seconds)",
				value: 0.2,
				min: 0,
				max: 2,
				step: 0.01,
				onChange: value => setSetting("adsrReleaseKey", value)
			},
			{
				type: "slider",
				id: "adsrReleasePedal",
				label: "Release - Pedal (Seconds)",
				value: 0.2,
				min: 0,
				max: 2,
				step: 0.01,
				onChange: value => setSetting("adsrReleasePedal", value)
			}
		]
	}
}
