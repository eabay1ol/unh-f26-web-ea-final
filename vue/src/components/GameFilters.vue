<script>
// manages draft (uncommitted) filter values
// user adjusts filters without immediately affecting displayed list
// emits 'apply-search' only when Apply button clicked
export default {
  name: 'GameFilters',
  props: {
    searchQuery: { type: String, required: true },
    rentalStatusFilter: { type: String, required: true },
    conditionFilter: { type: String, required: true },
    releaseDateComparison: { type: String, required: true },
    releaseDateFilter: { type: String, required: true },
    switchExclusiveFilter: { type: Boolean, required: true }
  },
  emits: ['apply-search'],
  data() {
    return {
      pendingQuery: this.searchQuery,
      pendingStatus: this.rentalStatusFilter,
      pendingCondition: this.conditionFilter,
      pendingDateComparison: this.releaseDateComparison,
      pendingDate: this.releaseDateFilter,
      pendingExclusive: this.switchExclusiveFilter
    }
  },
  // keep pending drafts in sync when filters reset from outside
  // e.g. Reset search filters button in parent
  watch: {
    searchQuery(val) { this.pendingQuery = val },
    rentalStatusFilter(val) { this.pendingStatus = val },
    conditionFilter(val) { this.pendingCondition = val },
    releaseDateComparison(val) { this.pendingDateComparison = val },
    releaseDateFilter(val) { this.pendingDate = val },
    switchExclusiveFilter(val) { this.pendingExclusive = val }
  },
  methods: {
    applySearch() {
      this.$emit('apply-search', {
        searchQuery: this.pendingQuery,
        rentalStatusFilter: this.pendingStatus,
        conditionFilter: this.pendingCondition,
        releaseDateComparison: this.pendingDateComparison,
        releaseDateFilter: this.pendingDate,
        switchExclusiveFilter: this.pendingExclusive
      })
    }
  }
}
</script>

<template>
  <form class="dialog-form search-form" role="search" @submit.prevent="applySearch">
    <label class="dialog-row">
      <span>Keywords</span>
      <div class="dialog-row-control">
        <textarea
          v-model="pendingQuery"
          rows="1"
          placeholder="Title, platform, genre, etc."
        ></textarea>
      </div>
    </label>

    <label class="dialog-row">
      <span>Status</span>
      <div class="dialog-row-control">
        <select v-model="pendingStatus">
          <option value="all">All statuses</option>
          <option>Available</option>
          <option>Checked Out</option>
          <option>Overdue</option>
        </select>
      </div>
    </label>

    <label class="dialog-row">
      <span>Condition</span>
      <div class="dialog-row-control">
        <select v-model="pendingCondition">
          <option value="all">All conditions</option>
          <option>Mint</option>
          <option>Good</option>
          <option>Case Missing</option>
          <option>Damaged</option>
        </select>
      </div>
    </label>

    <!-- release date filter uses before/after dropdown paired with date picker -->
    <div class="dialog-row">
      <span>Release Date</span>
      <div class="dialog-row-control comparison-control">
        <select v-model="pendingDateComparison" aria-label="Release date comparison">
          <option value="before">Before</option>
          <option value="after">After</option>
        </select>
        <input
          v-model="pendingDate"
          type="date"
          aria-label="Release date"
        >
      </div>
    </div>

    <div class="dialog-row">
      <span>Switch Exclusive</span>
      <label class="checkbox-field">
        <input v-model="pendingExclusive" type="checkbox">
        <span>Only show Switch exclusive games</span>
      </label>
    </div>

    <div class="dialog-actions">
      <button class="primary" type="submit">Apply</button>
    </div>
  </form>
</template>

<style scoped>
.search-form input:not([type="checkbox"]),
.search-form select { min-width: 0; width: 100%; }
.search-form textarea { min-width: 0; width: 100%; resize: vertical; }
/* force browser date placeholder text to uppercase for consistency */
.search-form input[type="date"] { text-transform: uppercase; }
.comparison-control { grid-template-columns: minmax(0, .9fr) minmax(0, 1.1fr); gap: .5rem; }
.search-form input[type="checkbox"] { width: auto; }
.checkbox-field { display: flex; align-items: center; gap: .5rem; }
</style>
