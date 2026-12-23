import { getPlayer, MODE_SONG } from "../player/Player.js"
import { getTrack } from "../player/Tracks.js"
import { getSetting, setSetting } from "../settings/Settings.js"

const SPEED_STEP = 0.05
const SKIP_SECONDS = 3

const changeLoop = change => getPlayer().changeLoop(change)

const togglePlayalong = (trackId, ui) => {
	const track = getTrack(trackId)
	if (!track) return
	track.requiredToPlay = !track.requiredToPlay
	getPlayer().playalong.reset()
	getPlayer().saveSongSettings()
	ui.updateTracks()
}

//Hotkeys that change the playback position or the song. They only work in Song Mode.
const songActions = {
	togglePlay: () => getPlayer().togglePlay(),
	restart: () => getPlayer().restart(),
	speedUp: () => getPlayer().increaseSpeed(SPEED_STEP),
	speedDown: () => getPlayer().increaseSpeed(-SPEED_STEP),
	skipBack: () => getPlayer().seek(getPlayer().getTime() - SKIP_SECONDS),
	skipForward: () => getPlayer().seek(getPlayer().getTime() + SKIP_SECONDS),
	metronome: () => setSetting("enableMetronome", !getSetting("enableMetronome")),
	sheet: ui => ui.toggleSheet(),
	playalong1: ui => togglePlayalong(0, ui),
	playalong2: ui => togglePlayalong(1, ui),
	transposeUp: () => getPlayer().setTranspose(getPlayer().song.transpose + 1),
	transposeDown: () => getPlayer().setTranspose(getPlayer().song.transpose - 1),
	loopToggle: () => changeLoop(loop => (loop.enabled = !loop.enabled)),
	loopForward: () => changeLoop(loop => loop.move(1)),
	loopBack: () => changeLoop(loop => loop.move(-1)),
	loopExpandStart: () =>
		changeLoop(loop => loop.setRange(loop.start - 1, loop.end)),
	loopExpandEnd: () =>
		changeLoop(loop => loop.setRange(loop.start, loop.end + 1)),
	loopShrinkStart: () =>
		changeLoop(loop => loop.setRange(Math.min(loop.end, loop.start + 1), loop.end)),
	loopShrinkEnd: () =>
		changeLoop(loop => loop.setRange(loop.start, loop.end - 1)),
	loopJump: () => getPlayer().seek(getPlayer().loop.getStartTime())
}
for (let i = 0; i < 10; i++) {
	songActions["jump" + i] = () =>
		getPlayer().seek(((getPlayer().song.getEnd() / 1000) * i) / 10)
}

const generalActions = {
	mute: () => getPlayer().setMuted(!getPlayer().muted),
	volumeUp: () => getPlayer().changeVolume(5),
	volumeDown: () => getPlayer().changeVolume(-5),
	fitSong: ui => ui.fitSong(),
	showAll: ui => ui.render.renderDimensions.showAll(),
	record: ui => ui.freeMode.toggleRecording()
}

export const runHotkey = (id, ui) => {
	if (generalActions[id]) {
		generalActions[id](ui)
	} else if (
		songActions[id] &&
		getPlayer().song &&
		getPlayer().mode == MODE_SONG
	) {
		songActions[id](ui)
	}
}
