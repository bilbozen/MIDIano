import { groupByOnset } from "./Chords.js"

//Comfortable distance in semitones between neighbouring fingers
const FINGER_POSITION = { 1: 0, 2: 2.5, 3: 4.5, 4: 6, 5: 8 }
const BLACK_KEYS = [1, 3, 6, 8, 10]

const combinations = {}
for (let bits = 1; bits < 32; bits++) {
	const fingers = [1, 2, 3, 4, 5].filter(finger => bits & (1 << (finger - 1)))
	combinations[fingers.length] = combinations[fingers.length] || []
	combinations[fingers.length].push(fingers)
}

/**
 * Suggests a finger for every note and sets note.suggestedFinger. Uses dynamic programming to find the
 * assignment with the least stretching and jumping for each hand.
 */
export const suggestFingerings = song => {
	;["right", "left"].forEach(hand => {
		const notes = song
			.getNoteSequence()
			.filter(note => note.channel != 9 && note.hand == hand)
		suggestForHand(notes, hand == "right" ? 1 : -1)
	})
}

function suggestForHand(notes, direction) {
	const groups = groupByOnset(notes).map(group =>
		//From thumb to little finger. Mirroring the left hand lets both use the same rules.
		group
			.slice(0)
			.sort((a, b) => direction * (a.midiNoteNumber - b.midiNoteNumber))
			.slice(0, 5)
	)
	if (!groups.length) return

	const steps = []
	groups.forEach((group, index) => {
		const pitches = group.map(note => note.midiNoteNumber * direction)
		const previous = steps[index - 1]
		steps.push({
			group,
			pitches,
			options: combinations[group.length].map(fingers => {
				const ownCost = getChordCost(group, pitches, fingers)
				if (!previous) return { fingers, cost: ownCost, from: -1 }
				let cost = Infinity
				let from = -1
				previous.options.forEach((option, optionIndex) => {
					const total =
						option.cost +
						getMoveCost(previous.pitches, option.fingers, pitches, fingers)
					if (total < cost) {
						cost = total
						from = optionIndex
					}
				})
				return { fingers, cost: cost + ownCost, from }
			})
		})
	})

	const lastOptions = steps[steps.length - 1].options
	let best = lastOptions.reduce(
		(bestIndex, option, index) =>
			option.cost < lastOptions[bestIndex].cost ? index : bestIndex,
		0
	)
	for (let i = steps.length - 1; i >= 0; i--) {
		const option = steps[i].options[best]
		steps[i].group.forEach(
			(note, index) => (note.suggestedFinger = option.fingers[index])
		)
		best = option.from
	}
}

function getChordCost(group, pitches, fingers) {
	let cost = 0
	fingers.forEach((finger, index) => {
		const isBlackKey = BLACK_KEYS.includes(group[index].midiNoteNumber % 12)
		if (isBlackKey && finger == 1) cost += 1
		if (isBlackKey && finger == 5) cost += 0.5
		if (finger == 4) cost += 0.2
		if (index > 0) {
			cost += getStretch(
				pitches[index] - pitches[index - 1],
				fingers[index - 1],
				finger
			)
		}
	})
	return cost
}

const getStretch = (distance, fromFinger, toFinger) => {
	const ideal = FINGER_POSITION[toFinger] - FINGER_POSITION[fromFinger]
	return Math.max(0, Math.abs(distance - ideal) - 0.75)
}

function getMoveCost(fromPitches, fromFingers, toPitches, toFingers) {
	let cost = 0
	let count = 0
	fromPitches.forEach((fromPitch, i) =>
		toPitches.forEach((toPitch, j) => {
			cost += getStepCost(toPitch - fromPitch, fromFingers[i], toFingers[j])
			count++
		})
	)
	return cost / count
}

function getStepCost(distance, from, to) {
	if (distance == 0) return from == to ? 0 : 1.5
	if (from == to) return 2 + Math.min(4, Math.abs(distance) / 3)
	//Thumb passes under or a finger crosses over the thumb
	const passesThumb =
		(distance > 0 && to == 1 && from < 5) || (distance < 0 && from == 1 && to < 5)
	if (passesThumb && Math.abs(distance) <= 4) {
		//Passing the third finger is the most comfortable
		return 1.2 + Math.abs(Math.max(from, to) - 3) * 0.6
	}
	//Large jumps are possible with any finger, so the cost is limited
	return Math.min(5, getStretch(distance, from, to))
}
