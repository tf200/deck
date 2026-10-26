<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<template>
	<div class="card-face-inzicht">
		<ul v-if="labels.length" class="card-face-inzicht__labels">
			<li v-for="label in labels"
				:key="label.id ?? label.title"
				:class="{ 'card-face-inzicht__blocker': isBlocker(label) }"
				:style="isBlocker(label) ? null : labelStyle(label)">
				<AlertIcon v-if="isBlocker(label)" :size="12" decorative />
				<span @click.stop="$emit('label', label)">{{ label.title }}</span>
			</li>
		</ul>

		<div class="card-face-inzicht__title">
			<slot name="title" />
		</div>

		<p v-if="excerpt" class="card-face-inzicht__description" dir="auto">
			{{ excerpt }}
		</p>

		<div v-if="card.done || card.duedate || card.assignedUsers.length" class="card-face-inzicht__row">
			<span v-if="card.done" class="card-face-inzicht__due card-face-inzicht__due--done" :title="t('deck', 'Done')">
				<CheckCircleIcon :size="16" decorative />{{ dateLabel(card.done) }}
			</span>
			<span v-else-if="card.duedate"
				class="card-face-inzicht__due"
				:class="{ 'card-face-inzicht__due--late': overdue }"
				:title="overdue ? t('deck', 'Overdue') : t('deck', 'Due date')">
				<CalendarIcon :size="16" decorative />{{ dateLabel(card.duedate) }}
			</span>
			<span v-else />
			<NcAvatarList v-if="card.assignedUsers.length" :users="card.assignedUsers" :size="26" />
		</div>

		<div v-if="waitsFor || checklist.total || card.attachmentCount > 0 || card.commentsCount > 0 || excerpt" class="card-face-inzicht__counts">
			<span v-if="waitsFor" :title="n('deck', 'Waits for %n card that is not done yet', 'Waits for %n cards that are not done yet', waitsFor)">
				<TimerSandIcon :size="15" decorative />{{ t('deck', 'Waits for {count}', { count: waitsFor }) }}
			</span>
			<span v-if="checklist.total" :title="t('deck', 'Todo items')">
				<ChecklistIcon :size="15" decorative />{{ checklist.done }}/{{ checklist.total }}
			</span>
			<span v-if="card.attachmentCount > 0" :title="t('deck', 'Attachments')">
				<AttachmentIcon :size="15" decorative />{{ card.attachmentCount }}
			</span>
			<button v-if="card.commentsCount > 0"
				type="button"
				class="card-face-inzicht__comments"
				:title="t('deck', 'Comments')"
				@click.stop="$emit('comments')">
				<CommentIcon :size="15" decorative />{{ card.commentsCount }}
			</button>
			<span v-if="excerpt" :title="t('deck', 'Description')">
				<TextIcon :size="15" decorative />
			</span>
		</div>

		<slot name="menu" />
	</div>
</template>

<script>
import { getCanonicalLocale } from '@nextcloud/l10n'
import AlertIcon from 'vue-material-design-icons/Alert.vue'
import AttachmentIcon from 'vue-material-design-icons/Paperclip.vue'
import CalendarIcon from 'vue-material-design-icons/CalendarBlankOutline.vue'
import CheckCircleIcon from 'vue-material-design-icons/CheckCircle.vue'
import ChecklistIcon from 'vue-material-design-icons/CheckboxMarkedOutline.vue'
import CommentIcon from 'vue-material-design-icons/CommentOutline.vue'
import TextIcon from 'vue-material-design-icons/Text.vue'
import TimerSandIcon from 'vue-material-design-icons/TimerSand.vue'
import NcAvatarList from './AvatarList.vue'
import labelStyle from '../../mixins/labelStyle.js'
import { isBlockerLabel } from '../../utils/blockerLabel.js'

const CHECKBOX = /^\s*([*+-]|(\d\.))\s+\[\s*(\s|x)\s*\](.*)$/i

// A closed card as projectcreatoraio's new layout shows it: labels, title,
// a short description, the date and who is on it, then the counts. Only used
// when the board is embedded with cardFace: 'inzicht'.
export default {
	name: 'CardFaceInzicht',
	components: { AlertIcon, AttachmentIcon, CalendarIcon, CheckCircleIcon, ChecklistIcon, CommentIcon, NcAvatarList, TextIcon, TimerSandIcon },
	mixins: [labelStyle],
	props: {
		card: {
			type: Object,
			required: true,
		},
	},
	emits: ['label', 'comments'],
	computed: {
		// The blocker first, then the rest by name, as the other cards sort them.
		labels() {
			const labels = [...(this.card.labels || [])].sort((a, b) => (a.title < b.title ? -1 : 1))
			return [...labels.filter(isBlockerLabel), ...labels.filter(label => !isBlockerLabel(label))]
		},
		// The description without its checklist and Markdown, two lines' worth.
		excerpt() {
			const text = (this.card.description || '')
				.split('\n')
				.filter(line => line.trim() && !CHECKBOX.test(line))
				.join(' ')
				.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1')
				.replace(/[#>*_`~|]/g, '')
				.replace(/\s+/g, ' ')
				.trim()
			return text.length > 220 ? text.slice(0, 219).trimEnd() + '…' : text
		},
		checklist() {
			const lines = (this.card.description || '').split('\n').filter(line => CHECKBOX.test(line))
			return { total: lines.length, done: lines.filter(line => /\[\s*x\s*\]/i.test(line)).length }
		},
		// Earlier cards this one depends on that are not done yet.
		waitsFor() {
			return (this.card.dependentCards || []).filter(id => {
				const dependency = this.$store.getters.cardById(parseInt(id, 10))
				return dependency && !dependency.done
			}).length
		},
		overdue() {
			return !this.card.done && !!this.card.duedate && new Date(this.card.duedate) < new Date(this.$root.time || Date.now())
		},
	},
	methods: {
		isBlocker: isBlockerLabel,
		// "28 okt. 2026" or "28 Oct 2026", in the person's own locale.
		dateLabel(value) {
			const date = new Date(value)
			if (Number.isNaN(date.getTime())) {
				return ''
			}
			try {
				return new Intl.DateTimeFormat(getCanonicalLocale(), { day: 'numeric', month: 'short', year: 'numeric' }).format(date)
			} catch (e) {
				return date.toLocaleDateString()
			}
		},
	},
}
</script>

<style lang="scss" scoped>
.card-face-inzicht {
	display: flex;
	flex-direction: column;
	gap: 8px;
	min-width: 0;

	&__labels {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin: 0;
		padding: 0 26px 0 0;
		list-style: none;

		li {
			display: inline-flex;
			align-items: center;
			gap: 3px;
			max-width: 100%;
			padding: 1px 7px;
			border-radius: 4px;
			font-size: 11px;
			font-weight: 600;
			line-height: 18px;

			span {
				overflow: hidden;
				text-overflow: ellipsis;
				white-space: nowrap;
				cursor: pointer;
			}
		}
	}

	// Deeper than the bright red other labels often use, so it stands apart.
	&__blocker {
		background-color: color-mix(in srgb, var(--color-error, #c62828) 78%, #000);
		color: #fff;
	}

	&__title {
		padding-inline-end: 26px;

		:deep(h4) {
			margin: 0;
			font-size: 13px;
			font-weight: 700;
			line-height: 1.4;
			overflow-wrap: break-word;
		}
	}

	&__description {
		display: -webkit-box;
		margin: 0;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		font-size: 12px;
		line-height: 1.45;
		color: var(--color-text-maxcontrast);
	}

	&__row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 4px 8px;
		min-height: 28px;
	}

	&__due {
		display: inline-flex;
		flex-shrink: 0;
		align-items: center;
		gap: 5px;
		white-space: nowrap;
		font-size: 12px;
		font-weight: 600;
		color: var(--color-main-text);

		.material-design-icon {
			color: var(--color-text-maxcontrast);
		}

		&--late,
		&--late .material-design-icon {
			color: var(--color-error-text, var(--color-error));
		}

		&--done .material-design-icon {
			color: var(--color-success-text, var(--color-success));
		}
	}

	&__counts {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 12px;
		padding-top: 6px;
		border-top: 1px solid var(--color-border);
		font-size: 12px;
		color: var(--color-text-maxcontrast);

		> span,
		> button {
			display: inline-flex;
			align-items: center;
			gap: 3px;
		}
	}

	&__comments {
		min-height: 0;
		margin: 0;
		padding: 0;
		border: 0;
		background: none;
		font: inherit;
		color: inherit;
		cursor: pointer;

		&:hover,
		&:focus-visible {
			color: var(--color-main-text);
		}
	}
}
</style>
