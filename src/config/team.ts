// Team settings: scout roster and the current event. Edit this file before each event.
import { demoSeason } from '../seasons/demo'

/** Scout names shown in the "pick your name" list. Replace with the real 2027 roster. */
export const ROSTER = ['Scout 1', 'Scout 2', 'Scout 3', 'Scout 4', 'Scout 5', 'Scout 6', 'Scout 7', 'Scout 8']

/** TBA event key of the current event (e.g. "2027twtp"). */
export const EVENT_KEY = '2027demo'

/** The season config the app is running. Switch to the 2027 config after kickoff. */
export const SEASON = demoSeason

/** Matches per scouting shift in the rotation (about one hour). */
export const SHIFT_LENGTH = 10

/** Our team number: our matches are highlighted on the hub. */
export const TEAM_NUMBER = 6083
