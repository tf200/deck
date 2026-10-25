<!--
  - SPDX-FileCopyrightText: 2018 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->

<template>
	<div>
		<NcActionButton v-if="!hideDetailsEntry" :close-after-click="true" @click="openCard">
			<CardBulletedIcon slot="icon" :size="20" decorative />
			{{ t('deck', 'Card details') }}
		</NcActionButton>
		<NcActionButton v-if="canEdit && !isCombiBoard" :close-after-click="true" @click="editTitle">
			<template #icon>
				<PencilIcon :size="20" decorative />
			</template>
			{{ t('deck', 'Edit title') }}
		</NcActionButton>
		<NcActionButton v-if="canEdit && !isCombiBoard && !isCurrentUserAssigned"
			icon="icon-user"
			:close-after-click="true"
			@click="assignCardToMe()">
			{{ t('deck', 'Assign to me') }}
		</NcActionButton>
		<NcActionButton v-if="canEdit && !isCombiBoard && isCurrentUserAssigned"
			icon="icon-user"
			:close-after-click="true"
			@click="unassignCardFromMe()">
			{{ t('deck', 'Unassign myself') }}
		</NcActionButton>
		<NcActionButton v-if="canEdit && canEditBoard && !completionByStack && canVerify"
			icon="icon-checkmark"
			:close-after-click="true"
			:disabled="(isInDoneColumn && !!card.done) || (!card.done && hasUnmetDependencies)"
			:title="(!card.done && hasUnmetDependencies) ? t('deck', 'Not all dependent cards are done.') : ''"
			@click="changeCardDoneStatus()">
			{{ card.done ? t('deck', 'Mark as not done') : t('deck', 'Mark as done') }}
		</NcActionButton>
		<NcActionButton v-if="inzichtFace && canEdit && blockerLabel && canMoveCard"
			:close-after-click="true"
			@click="toggleBlocker">
			<template #icon>
				<AlertIcon :size="20" decorative />
			</template>
			{{ isBlocked ? t('deck', 'Remove {label}', { label: blockerLabel.title }) : t('deck', 'Mark as {label}', { label: blockerLabel.title }) }}
		</NcActionButton>
		<NcActionButton v-for="action in cardActions"
			:key="action.label"
			:close-after-click="true"
			:icon="action.icon"
			@click="action.callback(cardRichObject)">
			{{ action.label }}
		</NcActionButton>
		<NcActionButton v-if="canEditBoard && !isCombiBoard" :close-after-click="true" @click="archiveUnarchiveCard()">
			<template #icon>
				<ArchiveIcon :size="20" decorative />
			</template>
			{{ card.archived ? t('deck', 'Unarchive card') : t('deck', 'Archive card') }}
		</NcActionButton>
		<NcActionButton v-if="canEdit && !isCombiBoard"
			icon="icon-delete"
			:close-after-click="true"
			@click="deleteCard()">
			{{ t('deck', 'Delete card') }}
		</NcActionButton>
	</div>
</template>
<script>
import { NcActionButton } from '@nextcloud/vue'
import { mapGetters, mapState } from 'vuex'
import AlertIcon from 'vue-material-design-icons/AlertOutline.vue'
import ArchiveIcon from 'vue-material-design-icons/ArchiveOutline.vue'
import CardBulletedIcon from 'vue-material-design-icons/CardBulletedOutline.vue'
import PencilIcon from 'vue-material-design-icons/PencilOutline.vue'
import { generateUrl } from '@nextcloud/router'
import { getCurrentUser } from '@nextcloud/auth'
import { showUndo } from '@nextcloud/dialogs'

import '@nextcloud/dialogs/style.css'
import { useActionsStore } from '../../stores/actions.js'
import { boardUsesStackCompletion, canVerifyCard, hasCardMoveCapability, isCombiProjectBoard } from '../../utils/cardCapabilities.js'
import { blockerLabelOf, isBlockerLabel } from '../../utils/blockerLabel.js'
import { showError } from '../../helpers/errors.js'

export default {
	name: 'CardMenuEntries',
	components: { NcActionButton, AlertIcon, ArchiveIcon, CardBulletedIcon, PencilIcon },
	props: {
		card: {
			type: Object,
			default: null,
		},
		hideDetailsEntry: {
			type: Boolean,
			default: false,
		},
	},
	emits: ['edit-title'],
	setup() {
		const actionsStore = useActionsStore()
		return {
			cardActions: actionsStore.actions.card,
		}
	},
	computed: {
		...mapGetters([
			'isArchived',
			'boards',
			'stackById',
			'boardById',
		]),
		...mapState({
			showArchived: state => state.showArchived,
			currentBoard: state => state.currentBoard,
			inzichtFace: state => state.cardFace === 'inzicht',
		}),
		// The board's "Blokkade" label, which may be set even on Combi cards.
		blockerLabel() {
			return blockerLabelOf(this.boardById(this.boardId)) ?? blockerLabelOf(this.currentBoard)
		},
		isBlocked() {
			return (this.card.labels || []).some(isBlockerLabel)
		},
		canEdit() {
			return !this.card.archived
		},
		canVerify() {
			return canVerifyCard(this.card)
		},
		// Who may move the card may also mark it as Blokkade (CardService::assertLabelsCanBeChanged).
		canMoveCard() {
			return hasCardMoveCapability(this.card)
		},
		isInDoneColumn() {
			return this.stackById(this.card.stackId)?.isDoneColumn === true
		},
		completionByStack() {
			return boardUsesStackCompletion(this.boardById(this.boardId))
				|| (Number(this.currentBoard?.id) === Number(this.boardId) && boardUsesStackCompletion(this.currentBoard))
		},
		isCombiBoard() {
			return isCombiProjectBoard(this.boardById(this.boardId))
				|| (Number(this.currentBoard?.id) === Number(this.boardId) && isCombiProjectBoard(this.currentBoard))
		},
		hasUnmetDependencies() {
			return this.$store.getters.hasUnmetDependencies(this.card)
		},
		canEditBoard() {
			if (this.currentBoard) {
				return this.$store.getters.canEdit
			}
			const board = this.$store.getters.boards.find((item) => item.id === this.card.boardId)
			return !!board?.permissions?.PERMISSION_EDIT
		},
		isCurrentUserAssigned() {
			return this.card.assignedUsers.find((item) => (item.type === 0 || item.type === 6) && item.participant.uid === getCurrentUser()?.uid)
		},
		boardId() {
			// Embedded boards have no router and their cards no boardId: use the board on screen.
			return this.card?.boardId ? this.card.boardId : Number(this.$route?.params.id ?? this.currentBoard?.id)
		},
		cardRichObject() {
			return {
				id: '' + this.card.id,
				name: this.card.title,
				boardname: this.boardById(this.boardId)?.title,
				stackname: this.stackById(this.card.stackId)?.title,
				link: window.location.protocol + '//' + window.location.host + generateUrl('/apps/deck/') + `card/${this.card.id}`,
			}
		},
	},
	methods: {
		async toggleBlocker() {
			const label = this.blockerLabel
			const card = { ...this.card }
			try {
				if (this.isBlocked) {
					card.labels = card.labels.filter(item => !isBlockerLabel(item))
					await this.$store.dispatch('removeLabel', { card, labelId: label.id })
				} else {
					card.labels = [...card.labels, label]
					await this.$store.dispatch('addLabel', { card, labelId: label.id })
				}
			} catch (e) {
				showError(e)
			}
		},
		openCard() {
			const boardId = this.card?.boardId ? this.card.boardId : this.$route?.params.id ?? this.currentBoard.id

			if (this.$router) {
				this.$router?.push({ name: 'card', params: { id: boardId, cardId: this.card.id } }).catch(() => {})
				return
			}

			this.$root.$emit('open-card', this.card.id)
		},
		editTitle() {
			if (this.isCombiBoard) return
			this.$emit('edit-title', this.card.id)
		},
		deleteCard() {
			if (this.isCombiBoard) return
			this.$store.dispatch('deleteCard', this.card)
			const undoCard = { ...this.card, deletedAt: 0 }
			showUndo(t('deck', 'Card deleted'), () => this.$store.dispatch('cardUndoDelete', undoCard))
			if (this.$router?.currentRoute.name === 'card') {
				this.$router.push({ name: 'board' })
			}
		},
		changeCardDoneStatus() {
			this.$store.dispatch('changeCardDoneStatus', { ...this.card, done: !this.card.done })
		},
		archiveUnarchiveCard() {
			if (this.isCombiBoard) return
			this.$store.dispatch('archiveUnarchiveCard', { ...this.card, archived: !this.card.archived })
		},
		assignCardToMe() {
			this.$store.dispatch('assignCardToUser', {
				card: this.card,
				assignee: {
					userId: getCurrentUser()?.uid,
					type: 0,
				},
			})
		},
		unassignCardFromMe() {
			this.$store.dispatch('removeUserFromCard', {
				card: this.card,
				assignee: {
					userId: getCurrentUser()?.uid,
					type: 0,
				},
			})
		},
	},
}
</script>
