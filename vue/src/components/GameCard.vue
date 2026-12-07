<script>
// displays one game's details and action buttons
// all actions emitted up to GameList then App - nothing handled here
export default {
  name: 'GameCard',
  props: {
    game: { type: Object, required: true },
    isUpdating: { type: Boolean, default: false },
    isDeleting: { type: Boolean, default: false },
    visibleFields: { type: Object, required: true }
  },
  emits: ['rental-toggle', 'edit-game', 'remove-game'],
  data() {
    return { imgBroken: false }
  },
  watch: {
    // reset broken-image flag when cover URL changes
    'game.coverImage'() {
      this.imgBroken = false
    }
  },
  computed: {
    coverSrc() {
      return this.game.coverImage && !this.imgBroken
        ? this.game.coverImage
        : '/images/game-cover-placeholder.svg'
    },
    coverAlt() {
      return this.game.coverImage ? `Cover image for ${this.game.title}` : 'Game cover placeholder'
    },
    formattedReleaseDate() {
      const d = new Date(this.game.releaseDate)
      const year = d.getUTCFullYear()
      const month = new Intl.DateTimeFormat('en-US', { month: 'long', timeZone: 'UTC' }).format(d)
      const day = d.getUTCDate()
      return `${year} ${month} ${day}`
    },
    platformList() {
      const info = this.game.nintendoSwitchExclusive
      const list = info && Array.isArray(info.platforms) ? info.platforms : []
      return list.length ? list : ['Not provided']
    },
    statusLabel() {
      if (this.game.rentalStatus) return this.game.rentalStatus
      return this.game.isCheckedOut ? 'Checked Out' : 'Available'
    },
    statusStyle() {
      return {
        Available: 'status-available',
        'Checked Out': 'status-rented',
        Overdue: 'status-overdue'
      }[this.statusLabel]
    },
    dueDateDisplay() {
      return this.formatDate(this.game.dueDate, true)
    },
    checkedOutDisplay() {
      return this.formatDate(this.game.checkedOutAt)
    },
    returnedDisplay() {
      return this.formatDate(this.game.returnedAt)
    }
  },
  methods: {
    // formats ISO date strings for display
    // due dates include time (11:59 PM), checkout/return dates are date-only
    formatDate(val, showTime = false) {
      if (!val) return 'Not recorded'
      const d = new Date(val)
      if (Number.isNaN(d.getTime())) {
        throw new Error(`Game "${this.game.title}" has an invalid rental date.`)
      }
      const opts = { dateStyle: 'medium' }
      if (showTime) opts.timeStyle = 'short'
      return new Intl.DateTimeFormat('en-US', opts).format(d)
    }
  }
}
</script>

<template>
  <li class="game" :class="{ 'has-cover': visibleFields.coverImage }">
    <div v-if="visibleFields.coverImage" class="game-cover-frame">
      <img
        class="game-cover"
        :src="coverSrc"
        :alt="coverAlt"
        @error="imgBroken = true"
      >
    </div>
    <div class="game-details">
      <table class="game-table">
        <tbody>
          <tr v-if="visibleFields.title">
            <th scope="row">Title:</th>
            <td><strong class="game-title">{{ game.title }}</strong></td>
          </tr>
          <tr v-if="visibleFields.sku">
            <th scope="row">SKU:</th>
            <td>{{ game.sku }}</td>
          </tr>
          <tr v-if="visibleFields.condition">
            <th scope="row">Condition:</th>
            <td>{{ game.condition }}</td>
          </tr>
          <tr v-if="visibleFields.status">
            <th scope="row">Status:</th>
            <td>
              <span class="rental-status-badge" :class="statusStyle">
                {{ statusLabel }}
              </span>
            </td>
          </tr>
          <tr v-if="visibleFields.renterName && game.isCheckedOut">
            <th scope="row">Renter:</th>
            <td>{{ game.renterName }}</td>
          </tr>
          <tr v-if="visibleFields.dueDate && game.isCheckedOut">
            <th scope="row">Due Date:</th>
            <td>{{ dueDateDisplay }}</td>
          </tr>
          <tr v-if="visibleFields.checkedOutAt && game.checkedOutAt">
            <th scope="row">Last Checked Out:</th>
            <td>{{ checkedOutDisplay }}</td>
          </tr>
          <tr v-if="visibleFields.returnedAt && game.returnedAt">
            <th scope="row">Last Returned:</th>
            <td>{{ returnedDisplay }}</td>
          </tr>
          <tr v-if="visibleFields.releaseDate">
            <th scope="row">Release Date:</th>
            <td>{{ formattedReleaseDate }}</td>
          </tr>
          <tr v-if="visibleFields.switchExclusive">
            <th scope="row">Switch Exclusive:</th>
            <td>{{ game.nintendoSwitchExclusive.isExclusive ? 'Yes' : 'No' }}</td>
          </tr>
          <tr v-if="visibleFields.platforms">
            <th scope="row">Platforms:</th>
            <td>
              <div class="detail-tags">
                <span v-for="p in platformList" :key="p" class="detail-tag">{{ p }}</span>
              </div>
            </td>
          </tr>
          <tr v-if="visibleFields.genre">
            <th scope="row">Genre:</th>
            <td>
              <div class="detail-tags">
                <span v-for="g in game.genres" :key="g" class="detail-tag">{{ g }}</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
    <div class="game-actions">
      <button
        class="primary"
        type="button"
        :disabled="isUpdating || isDeleting"
        @click="$emit('rental-toggle', { id: game._id, isCheckedOut: !game.isCheckedOut, game })"
      >
        <span v-if="isUpdating">Saving...</span>
        <span v-else-if="game.isCheckedOut">Mark as<br>Returned</span>
        <span v-else>Checkout</span>
      </button>
      <button
        type="button"
        :disabled="isUpdating || isDeleting"
        @click="$emit('edit-game', game)"
      >
        Edit
      </button>
      <button
        class="danger"
        type="button"
        :disabled="isUpdating || isDeleting"
        @click="$emit('remove-game', { id: game._id, title: game.title })"
      >
        {{ isDeleting ? 'Removing...' : 'Remove' }}
      </button>
    </div>
  </li>
</template>

<style scoped>
/* flexbox keeps cover image, details, buttons side by side */
.game {
  display: flex;
  gap: 12px;
  justify-content: flex-start;
  align-items: stretch;
  height: 100%;
  min-width: 0;
}
.game-cover-frame {
  display: flex;
  flex: 0 0 auto;
  max-width: 21%;
  min-width: 0;
}
.game-cover {
  align-self: flex-start;
  display: block;
  width: auto;
  height: auto;
  max-width: 100%;
  max-height: 336px;
  object-fit: contain;
  border: 1px solid var(--border);
  background: var(--surface-sunken);
}
.game-details { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.game-details { flex: 1 1 0; }
.game-table { width: 100%; table-layout: fixed; border-collapse: collapse; text-align: left; }
/* wider label column gives timestamp values room */
.game-table th { width: 170px; }
.game-table th { padding: 9px 16px 9px 0; font-weight: bold; vertical-align: top; white-space: nowrap; }
.game-table td { padding: 9px 0; overflow-wrap: anywhere; }
.game-table tr:not(:last-child) th,
.game-table tr:not(:last-child) td { border-bottom: 1px solid var(--border); }
.game-title { font-size: 1.17em; }
.status-available { color: var(--status-available); }
.status-rented { color: var(--status-rented); }
.status-overdue { color: var(--status-overdue); }
.rental-status-badge { font-weight: 700; }
.detail-tags { display: flex; flex-wrap: wrap; gap: 6px; }
.detail-tag {
  display: inline-block;
  padding: 3px 8px;
  border-radius: 4px;
  color: var(--accent-contrast);
  background: var(--accent-2);
}
.game-actions {
  flex: 0 0 92px;
  flex-direction: column;
  align-items: stretch;
  justify-content: flex-start;
  min-width: 92px;
}
.game-actions button { width: 100%; }
.game-actions button:disabled { cursor: wait; opacity: .6; }

/* stack everything vertically on small screens */
@media (max-width: 560px) {
  .game { flex-direction: column; }
  .game-cover-frame { width: 100%; max-width: none; }
  .game-cover {
    width: 100%;
    height: auto;
    max-width: 100%;
    max-height: none;
  }
  .game.has-cover .game-actions {
    flex-direction: row;
    justify-content: flex-start;
  }
  .game.has-cover .game-actions button { width: auto; flex: 1; }
  .game:not(.has-cover) .game-actions { justify-content: flex-start; }
}
</style>
