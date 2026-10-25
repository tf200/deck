/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The "Blokkade" label, which projectcreatoraio adds to every project board.
// People put it on a card that is stuck. On the In Zicht card face it comes
// first and in red, and it is the one label that may be set on Combi cards,
// where the other labels are locked (CardService::assertLabelsCanBeChanged).
export const BLOCKER_LABEL_TITLES = ['blokkade', 'blocker']

/**
 * Whether a label is the board's Blokkade label.
 *
 * @param {object} label A Deck label
 * @return {boolean}
 */
export function isBlockerLabel(label) {
	return BLOCKER_LABEL_TITLES.includes(String(label?.title ?? '').trim().toLowerCase())
}

/**
 * The board's Blokkade label, if it has one.
 *
 * @param {object} board A Deck board with its labels
 * @return {object|null}
 */
export function blockerLabelOf(board) {
	return (board?.labels ?? []).find(isBlockerLabel) ?? null
}
