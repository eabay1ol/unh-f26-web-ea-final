<script>
// App is the root component, owns all shared state
// child components receive data via props, communicate back via emitted events
import GameFilters from './components/GameFilters.vue'
import GameForm from './components/GameForm.vue'
import GameList from './components/GameList.vue'
import RentalCheckoutForm from './components/RentalCheckoutForm.vue'
import {
  createGame,
  deleteGame,
  getGames,
  getHistory,
  redoHistory,
  recordUiAction,
  undoHistory,
  updateGame as updateGameRequest,
  updateRental
} from './services/gamesApi'

export default {
  name: 'App',
  components: { GameFilters, GameForm, GameList, RentalCheckoutForm },
  data() {
    return {
      games: [],
      isDarkMode: true,
      searchQuery: '',
      rentalStatusFilter: 'all',
      conditionFilter: 'all',
      releaseDateComparison: 'before',
      releaseDateFilter: '',
      switchExclusiveFilter: false,
      activeDialog: '',
      // both subcards start collapsed so game list is visible right away
      isFiltersExpanded: false,
      isAddGameExpanded: false,
      // these two start expanded so applied-filters summary and log visible on load
      isAppliedFiltersExpanded: true,
      isLogExpanded: true,
      editingGame: null,
      editingGameId: null,
      // tracks which fields show up on each game card
      visibleFields: {
        coverImage: true,
        title: true,
        sku: true,
        condition: true,
        status: true,
        renterName: true,
        dueDate: true,
        checkedOutAt: true,
        returnedAt: true,
        releaseDate: true,
        switchExclusive: true,
        platforms: true,
        genre: true
      },
      // track in-progress operations so buttons can show loading states
      updatingIds: [],
      deletingIds: [],
      isCreatingGame: false,
      isUpdatingGame: false,
      // incrementing this token tells GameForm to reset fields after successful add
      createFormResetToken: 0,
      formErrorMessage: '',
      isLoading: true,
      errorMessage: '',
      notice: '',
      // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
      // history state - kept in sync with server responses
      historyActions: [],
      historyCursor: 0,
      historyLog: [],
      isHistoryBusy: false,
      isHistoryDialogOpen: false
    }
  },
  computed: {
    dialogTitle() {
      return this.activeDialog === 'checkout' ? 'Checkout a game' : 'Edit a game'
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // joins log array into single string for read-only history textarea
    historyText() {
      return this.historyLog.join('\n')
    },
    canUndo() {
      return this.historyCursor > 0
    },
    canRedo() {
      return this.historyCursor < this.historyActions.length
    },
    // reset button only active when something differs from defaults
    canResetSearchFilters() {
      return this.appliedSearchFilters.length > 0
        || this.rentalStatusFilter !== 'all'
        || this.conditionFilter !== 'all'
        || Object.values(this.visibleFields).some((v) => !v)
    },
    // builds list of active filters shown in Applied search filters section
    appliedSearchFilters() {
      const active = []
      const q = this.searchQuery.trim()

      if (q) active.push({ name: 'Keywords', value: q })
      if (this.rentalStatusFilter !== 'all') active.push({ name: 'Status', value: this.rentalStatusFilter })
      if (this.conditionFilter !== 'all') active.push({ name: 'Condition', value: this.conditionFilter })

      if (this.releaseDateFilter) {
        const label = this.releaseDateComparison === 'before' ? 'Before' : 'After'
        active.push({ name: 'Release Date', value: `${label} ${this.releaseDateFilter}` })
      }

      if (this.switchExclusiveFilter) active.push({ name: 'Switch Exclusive', value: 'Yes' })

      return active
    },
    // Returns only the games that pass all currently active filters
    filteredGames() {
      const q = this.searchQuery.trim().toLowerCase()

      return this.games.filter((game) => {
        // keyword search stringifies whole object - simple but covers all fields
        const matchesSearch = !q || JSON.stringify(game).toLowerCase().includes(q)
        const matchesStatus = this.rentalStatusFilter === 'all'
          || game.rentalStatus === this.rentalStatusFilter
        const matchesCondition = this.conditionFilter === 'all'
          || game.condition === this.conditionFilter
        // compare date strings directly - ISO format sorts correctly as strings
        const gameDate = game.releaseDate.slice(0, 10)
        const matchesDate = !this.releaseDateFilter
          || (this.releaseDateComparison === 'before' && gameDate < this.releaseDateFilter)
          || (this.releaseDateComparison === 'after' && gameDate > this.releaseDateFilter)
        const matchesExclusive = !this.switchExclusiveFilter
          || game.nintendoSwitchExclusive.isExclusive

        return matchesSearch && matchesStatus && matchesCondition && matchesDate && matchesExclusive
      })
    }
  },
  mounted() {
    this.refreshData()
  },
  methods: {
    async loadGames(minTime = 0) {
      const start = Date.now()
      this.isLoading = true
      this.errorMessage = ''

      try {
        this.games = await getGames()
        // keep editing game reference current after reload
        this.editingGame = this.editingGameId
          ? this.games.find((g) => g._id === this.editingGameId) || null
          : null
      } catch (err) {
        this.errorMessage = err.message
      } finally {
        // enforce minimum loading time so spinner doesn't just flash
        const wait = minTime - (Date.now() - start)
        if (wait > 0) await new Promise((r) => setTimeout(r, wait))
        this.isLoading = false
      }
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // fetches history/UI state from server and applies it
    async loadHistory() {
      try {
        this.applyHistoryResponse(await getHistory())
        if (this.historyLog.length) {
          this.notice = this.historyLog[this.historyLog.length - 1]
        }
      } catch (err) {
        this.errorMessage = err.message
      }
    },
    // runs both fetches in parallel - independent requests
    async refreshData(minTime = 0) {
      await Promise.all([this.loadGames(minTime), this.loadHistory()])
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // snapshots current UI settings for storing as history entry
    currentUiState() {
      return {
        isDarkMode: this.isDarkMode,
        searchQuery: this.searchQuery,
        rentalStatusFilter: this.rentalStatusFilter,
        conditionFilter: this.conditionFilter,
        releaseDateComparison: this.releaseDateComparison,
        releaseDateFilter: this.releaseDateFilter,
        switchExclusiveFilter: this.switchExclusiveFilter,
        isFiltersExpanded: this.isFiltersExpanded,
        isAddGameExpanded: this.isAddGameExpanded,
        isAppliedFiltersExpanded: this.isAppliedFiltersExpanded,
        isLogExpanded: this.isLogExpanded,
        isHistoryDialogOpen: this.isHistoryDialogOpen,
        activeDialog: this.activeDialog,
        editingGameId: this.editingGameId,
        visibleFields: { ...this.visibleFields }
      }
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // restores UI settings from snapshot - called during undo/redo
    applyUiState(saved) {
      this.isDarkMode = saved.isDarkMode
      this.searchQuery = saved.searchQuery
      this.rentalStatusFilter = saved.rentalStatusFilter
      this.conditionFilter = saved.conditionFilter
      this.releaseDateComparison = saved.releaseDateComparison
      this.releaseDateFilter = saved.releaseDateFilter
      this.switchExclusiveFilter = saved.switchExclusiveFilter
      this.isFiltersExpanded = saved.isFiltersExpanded
      this.isAddGameExpanded = saved.isAddGameExpanded
      this.isAppliedFiltersExpanded = saved.isAppliedFiltersExpanded
      this.isLogExpanded = saved.isLogExpanded
      this.isHistoryDialogOpen = saved.isHistoryDialogOpen
      this.activeDialog = saved.activeDialog
      this.editingGameId = saved.editingGameId
      this.visibleFields = { ...saved.visibleFields }
      // guard for older saved states that didn't include platforms field
      if (typeof this.visibleFields.platforms !== 'boolean') {
        this.visibleFields.platforms = true
      }
      this.editingGame = this.editingGameId
        ? this.games.find((g) => g._id === this.editingGameId) || null
        : null
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // takes full history response from server, updates local state
    applyHistoryResponse(resp) {
      this.historyActions = resp.actions
      this.historyCursor = resp.cursor
      this.historyLog = resp.log
      this.applyUiState(resp.uiState)
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // sends UI action to server for shared history storage
    // rolls back to previous state if request fails
    async persistUiAction(label, before, after) {
      this.isHistoryBusy = true
      this.errorMessage = ''
      try {
        this.applyHistoryResponse(await recordUiAction({ label, before, after }))
        this.notice = label
      } catch (err) {
        this.applyUiState(before)
        this.errorMessage = err.message
      } finally {
        this.isHistoryBusy = false
      }
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // changes one UI field and immediately records it as history entry
    async setUiField(field, val, label) {
      const before = this.currentUiState()
      this[field] = val
      const after = this.currentUiState()
      await this.persistUiAction(label, before, after)
    },
    toggleTheme() {
      const next = !this.isDarkMode
      this.setUiField('isDarkMode', next, `Switched to ${next ? 'dark' : 'light'} mode.`)
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // generic expand/collapse handler - records state change in history
    toggleDisclosure(field, wasExpanded, label) {
      this.setUiField(field, !wasExpanded, `${wasExpanded ? 'Collapsed' : 'Expanded'} ${label}.`)
    },
    async toggleVisibleField(field, event) {
      const before = this.currentUiState()
      this.visibleFields[field] = event.target.checked
      const after = this.currentUiState()
      await this.persistUiAction(`${field} display ${event.target.checked ? 'enabled' : 'disabled'}.`, before, after)
    },
    openDialog(name, game = null) {
      const before = this.currentUiState()
      this.errorMessage = ''
      this.formErrorMessage = ''
      this.editingGame = game
      this.editingGameId = game ? game._id : null
      this.activeDialog = name
      const label = name === 'checkout' ? 'Checkout' : 'Edit a game'
      this.persistUiAction(`Opened the ${label} dialog.`, before, this.currentUiState())
    },
    openEdit(game) {
      this.openDialog('edit', game)
    },
    closeDialog() {
      const before = this.currentUiState()
      const label = this.activeDialog === 'checkout' ? 'Checkout' : 'Edit a game'
      this.activeDialog = ''
      this.editingGame = null
      this.editingGameId = null
      this.persistUiAction(`Closed the ${label} dialog.`, before, this.currentUiState())
    },
    applySearch(filters) {
      const before = this.currentUiState()
      this.searchQuery = filters.searchQuery
      this.rentalStatusFilter = filters.rentalStatusFilter
      this.conditionFilter = filters.conditionFilter
      this.releaseDateComparison = filters.releaseDateComparison
      this.releaseDateFilter = filters.releaseDateFilter
      this.switchExclusiveFilter = filters.switchExclusiveFilter
      this.persistUiAction('Applied search filters.', before, this.currentUiState())
    },
    clearSearchFilters() {
      const before = this.currentUiState()
      this.searchQuery = ''
      this.rentalStatusFilter = 'all'
      this.conditionFilter = 'all'
      this.releaseDateComparison = 'before'
      this.releaseDateFilter = ''
      this.switchExclusiveFilter = false
      this.visibleFields = {
        coverImage: true, title: true, sku: true, condition: true,
        status: true, renterName: true, dueDate: true, checkedOutAt: true,
        returnedAt: true, releaseDate: true, switchExclusive: true,
        platforms: true, genre: true
      }
      this.persistUiAction('Reset search filters.', before, this.currentUiState())
    },
    // handles both checkout and return
    // if checking out without renter name, opens checkout dialog first
    async changeRentalStatus({ id, isCheckedOut, game, renterName, dueDate }) {
      if (isCheckedOut && !renterName) {
        this.openDialog('checkout', game || this.games.find((g) => g._id === id))
        return
      }
      if (this.updatingIds.includes(id)) return

      this.updatingIds.push(id)
      this.errorMessage = ''
      this.notice = ''
      this.formErrorMessage = ''

      try {
        const result = await updateRental(id, { isCheckedOut, renterName, dueDate })
        this.games = this.games.map((g) => g._id === id ? result.game : g)
        this.applyHistoryResponse(result.history)
        this.notice = result.history.log[result.history.log.length - 1]
        if (isCheckedOut) this.closeDialog()
      } catch (err) {
        if (isCheckedOut) {
          this.formErrorMessage = err.message
        } else {
          this.errorMessage = err.message
        }
      } finally {
        this.updatingIds = this.updatingIds.filter((gid) => gid !== id)
      }
    },
    async addGame(game) {
      if (this.isCreatingGame) return
      this.isCreatingGame = true
      this.formErrorMessage = ''
      this.errorMessage = ''
      this.notice = ''

      try {
        const result = await createGame(game)
        this.games = [result.game, ...this.games]
        this.applyHistoryResponse(result.history)
        // bump token so GameForm resets its fields
        this.createFormResetToken += 1
        this.notice = result.history.log[result.history.log.length - 1]
      } catch (err) {
        this.formErrorMessage = err.message
      } finally {
        this.isCreatingGame = false
      }
    },
    async updateGame({ id, game }) {
      if (this.isUpdatingGame) return
      this.isUpdatingGame = true
      this.formErrorMessage = ''
      this.errorMessage = ''
      this.notice = ''

      try {
        const result = await updateGameRequest(id, game)
        this.games = this.games.map((g) => g._id === id ? result.game : g)
        this.applyHistoryResponse(result.history)
        this.closeDialog()
        this.notice = result.history.log[result.history.log.length - 1]
      } catch (err) {
        this.formErrorMessage = err.message
      } finally {
        this.isUpdatingGame = false
      }
    },
    async removeGame({ id, title }) {
      if (this.deletingIds.includes(id)) return
      if (!window.confirm(`Remove "${title}" from the game library?`)) return

      this.deletingIds.push(id)
      this.errorMessage = ''
      this.notice = ''

      try {
        const result = await deleteGame(id)
        this.games = this.games.filter((g) => g._id !== id)
        this.applyHistoryResponse(result.history)
        this.notice = result.history.log[result.history.log.length - 1]
      } catch (err) {
        this.errorMessage = err.message
      } finally {
        this.deletingIds = this.deletingIds.filter((gid) => gid !== id)
      }
    },
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    // undo rewinds last action - server handles actual data reversal
    async undo() {
      if (!this.canUndo || this.isHistoryBusy) return
      this.isHistoryBusy = true
      this.errorMessage = ''
      try {
        const result = await undoHistory()
        this.games = result.games
        this.applyHistoryResponse(result.history)
        this.notice = result.history.log[result.history.log.length - 1]
      } catch (err) {
        this.errorMessage = err.message
      } finally {
        this.isHistoryBusy = false
      }
    },
    async redo() {
      if (!this.canRedo || this.isHistoryBusy) return
      this.isHistoryBusy = true
      this.errorMessage = ''
      try {
        const result = await redoHistory()
        this.games = result.games
        this.applyHistoryResponse(result.history)
        this.notice = result.history.log[result.history.log.length - 1]
      } catch (err) {
        this.errorMessage = err.message
      } finally {
        this.isHistoryBusy = false
      }
    }
  }
}
</script>

<template>
  <div class="app-shell" :class="{ 'dark-mode': isDarkMode }">
    <main class="container">
      <header class="app-header">
        <h1>Video Game Rental System</h1>
        <button
          class="mode-toggle"
          type="button"
          :aria-pressed="isDarkMode"
          @click="toggleTheme"
        >
          {{ isDarkMode ? 'Light mode' : 'Dark mode' }}
        </button>
      </header>

      <!-- Edit and Checkout dialogs — clicking the backdrop closes them -->
      <div
        v-if="activeDialog"
        class="modal-backdrop"
        @click.self="closeDialog"
      >
        <section
          class="modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="dialog-title"
        >
          <div class="modal-header">
            <h1 id="dialog-title">{{ dialogTitle }}</h1>
            <button type="button" @click="closeDialog">Close</button>
          </div>
          <hr class="form-divider">
          <GameForm
            v-if="activeDialog === 'edit' && editingGame"
            :initial-game="editingGame"
            :is-editing="true"
            :is-submitting="isUpdatingGame"
            :reset-token="createFormResetToken"
            :error-message="formErrorMessage"
            @update-game="updateGame"
          />
          <RentalCheckoutForm
            v-else-if="activeDialog === 'checkout' && editingGame"
            :game="editingGame"
            :is-submitting="updatingIds.includes(editingGameId)"
            :error-message="formErrorMessage"
            @checkout="changeRentalStatus"
          />
          <p v-else class="hint">Loading game details...</p>
        </section>
      </div>

      <!-- History popup — shows the full log as a scrollable read-only textarea -->
      <div
        v-if="isHistoryDialogOpen"
        class="modal-backdrop"
        @click.self="setUiField('isHistoryDialogOpen', false, 'Closed history.')"
      >
        <section
          class="modal-card"
          role="dialog"
          aria-modal="true"
          aria-labelledby="history-title"
        >
          <div class="modal-header">
            <h1 id="history-title">History</h1>
            <button
              type="button"
              @click="setUiField('isHistoryDialogOpen', false, 'Closed history.')"
            >
              Close
            </button>
          </div>
          <hr class="form-divider">
          <textarea
            class="history-text"
            aria-label="Activity history"
            :value="historyText"
            readonly
          ></textarea>
        </section>
      </div>

      <section class="panel">
        <div class="panel-title-row">
          <h1>Catalogue</h1>
          <button type="button" :disabled="isLoading" @click="refreshData(500)">Refresh</button>
        </div>
        <p>Displays a list of games in the catalogue based on search filters. Can edit the details of each game, and can add or remove a game from the catalogue.</p>
        <p class="hint">{{ isLoading ? 'Loading...' : `${filteredGames.length} games shown` }}</p>

        <!-- Add new game — collapsed by default so the list is the first thing you see -->
        <section class="catalogue-subcard" aria-labelledby="add-game-title">
          <div class="subcard-header">
            <h1 id="add-game-title" class="subcard-title">Add new game</h1>
            <button
              type="button"
              :aria-expanded="isAddGameExpanded"
              aria-controls="add-game-form"
              @click="toggleDisclosure('isAddGameExpanded', isAddGameExpanded, 'Add new game')"
            >
              {{ isAddGameExpanded ? 'Collapse' : 'Expand' }}
            </button>
          </div>
          <div id="add-game-form" v-show="isAddGameExpanded">
            <hr class="form-divider">
            <GameForm
              :is-submitting="isCreatingGame"
              :reset-token="createFormResetToken"
              :error-message="formErrorMessage"
              @add-game="addGame"
            />
          </div>
        </section>

        <!-- Search filters — also collapsed by default -->
        <section class="catalogue-subcard" aria-labelledby="apply-filters-title">
          <div class="subcard-header">
            <h1 id="apply-filters-title" class="subcard-title">Apply new search filters</h1>
            <button
              type="button"
              :aria-expanded="isFiltersExpanded"
              aria-controls="apply-filters-form"
              @click="toggleDisclosure('isFiltersExpanded', isFiltersExpanded, 'search filters')"
            >
              {{ isFiltersExpanded ? 'Collapse' : 'Expand' }}
            </button>
          </div>
          <div id="apply-filters-form" v-show="isFiltersExpanded">
            <hr class="form-divider">
            <GameFilters
              :search-query="searchQuery"
              :rental-status-filter="rentalStatusFilter"
              :condition-filter="conditionFilter"
              :release-date-comparison="releaseDateComparison"
              :release-date-filter="releaseDateFilter"
              :switch-exclusive-filter="switchExclusiveFilter"
              @apply-search="applySearch"
            />
          </div>
        </section>

        <!-- Shows which filters are currently active + the detail visibility checkboxes -->
        <div class="applied-filters">
          <div class="subcard-header">
            <h1 class="subcard-title">Applied search filters</h1>
            <button
              type="button"
              :aria-expanded="isAppliedFiltersExpanded"
              aria-controls="applied-filters-content"
              @click="toggleDisclosure('isAppliedFiltersExpanded', isAppliedFiltersExpanded, 'applied search filters')"
            >
              {{ isAppliedFiltersExpanded ? 'Collapse' : 'Expand' }}
            </button>
          </div>
          <div id="applied-filters-content" v-show="isAppliedFiltersExpanded">
            <hr class="form-divider">
            <section class="details-settings" aria-labelledby="details-settings-title">
              <div class="details-settings-header">
                <div class="details-settings-left">
                  <h2 id="details-settings-title" class="details-settings-title">Toggle which details to display for each game listed in the catalogue</h2>
                  <div class="detail-toggles">
                    <label><input :checked="visibleFields.coverImage" type="checkbox" @change="toggleVisibleField('coverImage', $event)"> Cover Image</label>
                    <label><input :checked="visibleFields.title" type="checkbox" @change="toggleVisibleField('title', $event)"> Title</label>
                    <label><input :checked="visibleFields.sku" type="checkbox" @change="toggleVisibleField('sku', $event)"> SKU</label>
                    <label><input :checked="visibleFields.condition" type="checkbox" @change="toggleVisibleField('condition', $event)"> Condition</label>
                    <label><input :checked="visibleFields.status" type="checkbox" @change="toggleVisibleField('status', $event)"> Status</label>
                    <label><input :checked="visibleFields.renterName" type="checkbox" @change="toggleVisibleField('renterName', $event)"> Renter</label>
                    <label><input :checked="visibleFields.dueDate" type="checkbox" @change="toggleVisibleField('dueDate', $event)"> Due Date</label>
                    <label><input :checked="visibleFields.checkedOutAt" type="checkbox" @change="toggleVisibleField('checkedOutAt', $event)"> Last Checkout</label>
                    <label><input :checked="visibleFields.returnedAt" type="checkbox" @change="toggleVisibleField('returnedAt', $event)"> Last Return</label>
                    <label><input :checked="visibleFields.releaseDate" type="checkbox" @change="toggleVisibleField('releaseDate', $event)"> Release Date</label>
                    <label><input :checked="visibleFields.switchExclusive" type="checkbox" @change="toggleVisibleField('switchExclusive', $event)"> Switch Exclusive</label>
                    <label><input :checked="visibleFields.platforms" type="checkbox" @change="toggleVisibleField('platforms', $event)"> Platforms</label>
                    <label><input :checked="visibleFields.genre" type="checkbox" @change="toggleVisibleField('genre', $event)"> Genre</label>
                  </div>
                </div>
                <button
                  type="button"
                  :disabled="!canResetSearchFilters"
                  @click="clearSearchFilters"
                >
                  Reset search filters
                </button>
              </div>
            </section>
            <div v-if="appliedSearchFilters.length" class="applied-filter-list">
              <div v-for="filter in appliedSearchFilters" :key="filter.name" class="applied-filter-row">
                <strong>{{ filter.name }}:</strong> {{ filter.value }}
              </div>
            </div>
            <div v-else>
              <hr class="form-divider">
              <p class="hint">No search filters are applied.</p>
            </div>
          </div>
        </div>

        <!-- Log card shows the most recent activity and houses undo/redo/history -->
        <section class="catalogue-subcard activity-log" aria-labelledby="activity-log-title">
          <div class="subcard-header">
            <h1 id="activity-log-title" class="subcard-title">Log</h1>
            <button
              type="button"
              :aria-expanded="isLogExpanded"
              aria-controls="activity-log-content"
              @click="toggleDisclosure('isLogExpanded', isLogExpanded, 'Log')"
            >
              {{ isLogExpanded ? 'Collapse' : 'Expand' }}
            </button>
          </div>
          <div id="activity-log-content" v-show="isLogExpanded" class="log-row">
            <p class="message log-status" role="status">{{ notice || 'No activity yet.' }}</p>
            <div class="log-actions">
              <button type="button" :disabled="!canUndo || isHistoryBusy" @click="undo">Undo</button>
              <button type="button" :disabled="!canRedo || isHistoryBusy" @click="redo">Redo</button>
              <button
                type="button"
                :disabled="isHistoryBusy"
                @click="setUiField('isHistoryDialogOpen', true, 'Opened history.')"
              >
                History
              </button>
            </div>
          </div>
        </section>

        <div v-if="errorMessage" class="message error" role="alert">
          {{ errorMessage }}
          <button type="button" @click="refreshData">Retry</button>
        </div>
        <p v-if="isLoading" class="message" role="status">Loading the game catalog...</p>
        <GameList
          v-else-if="games.length || !errorMessage"
          :games="filteredGames"
          :updating-ids="updatingIds"
          :deleting-ids="deletingIds"
          :visible-fields="visibleFields"
          @rental-toggle="changeRentalStatus"
          @edit-game="openEdit"
          @remove-game="removeGame"
        />
      </section>
    </main>
  </div>
</template>

<style>
:root {
  font-family: Arial, sans-serif;
}

* { box-sizing: border-box; }
body { margin: 0; }

/* CSS custom properties for theming - switching dark/light mode just swaps these values */
.app-shell {
  --bg: #f6f7fb;
  --surface: #fff;
  --surface-sunken: #eef0f6;
  --surface-elevated: #fff;
  --border: #dde1ea;
  --text: #151a23;
  --text-muted: #5b6676;
  --accent: #5b45e6;
  --accent-contrast: #fff;
  --accent-2: #0b7a72;
  --status-available: #4ade80;
  --status-available-bg: #dcfce7;
  --status-rented: #f5b14c;
  --status-rented-bg: #fef3c7;
  --status-overdue: #b91c1c;
  --status-overdue-bg: #fee2e2;
  --shadow-card: 0 1px 2px rgba(21, 26, 35, .06), 0 4px 12px rgba(21, 26, 35, .06);
  --shadow-elevated: 0 8px 24px rgba(21, 26, 35, .12);
  min-height: 100vh;
  display: flow-root;
  background: var(--bg);
  color: var(--text);
}
.app-shell.dark-mode {
  --bg: #0e1116;
  --surface: #161b22;
  --surface-elevated: #1f2630;
  --surface-sunken: #1f2630;
  --border: #2a3340;
  --text: #e6eaf0;
  --text-muted: #9aa4b2;
  --accent: #8b7cff;
  --accent-contrast: #0e1116;
  --accent-2: #4fd1c5;
  --status-available: #4ade80;
  --status-available-bg: #16301f;
  --status-rented: #f5b14c;
  --status-rented-bg: #342719;
  --status-overdue: #f87171;
  --status-overdue-bg: #351f22;
  --shadow-card: 0 1px 2px rgba(0, 0, 0, .18), 0 4px 12px rgba(0, 0, 0, .12);
  --shadow-elevated: 0 8px 24px rgba(0, 0, 0, .32);
  color-scheme: dark;
}
.container { width: calc(100% - 64px); max-width: 1280px; margin: 32px auto; padding: 0; }
h1 { margin: 0 0 12px; }
h2 { margin-top: 0; font-size: 1.2rem; }
.panel {
  background: var(--surface);
  border: 1px solid var(--border);
  border-radius: 8px;
  padding: 20px;
  margin-bottom: 16px;
  box-shadow: var(--shadow-card);
}
.app-header { display: flex; justify-content: space-between; align-items: center; gap: 16px; margin-bottom: 16px; }
.app-header h1 { flex: 1; min-width: 0; margin: 0; font-size: clamp(1.75rem, 4vw, 2.4rem); font-weight: 800; line-height: 1.15; }
.panel h1 { font-size: 1.5rem; }
.panel-title-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.panel-title-row h1 { margin-bottom: 12px; }
.mode-toggle { flex: 0 0 auto; }
.top-actions,
.game,
.game-actions {
  display: flex;
  gap: 10px;
  align-items: center;
}
.game { justify-content: space-between; }
/* keep secondary text smaller; 16px minimum on mobile so browser won't auto-zoom inputs */
small, .hint, .game-metadata { font-size: .875rem; }
.hint { color: var(--text-muted); }
.hint { margin: 6px 0 0; }
input,
select,
textarea,
button { font: inherit; padding: 8px; }
input,
select {
  color: var(--text);
  background: var(--surface-sunken);
  border: 1px solid var(--border);
  border-radius: 4px;
}
input:not([type="checkbox"]) {
  color: var(--text);
  background: var(--surface-sunken);
}
input { border-color: var(--border); }
textarea {
  width: 100%;
  min-width: 0;
  min-height: 2.5rem;
  color: var(--text);
  background: var(--surface-sunken);
  border: 1px solid var(--border);
  border-radius: 4px;
  resize: vertical;
}
button {
  color: var(--text);
  background: var(--surface-elevated);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
}
button:hover { background: var(--surface-sunken); }
button.primary {
  color: var(--accent-contrast);
  background: var(--accent);
  border-color: var(--accent);
}
button.primary:hover { filter: brightness(1.06); }
button.danger { color: var(--status-overdue); }
.mode-toggle { color: var(--accent-2); border-color: var(--accent-2); }
input[type="checkbox"] { accent-color: var(--accent); }
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.top-actions { gap: 10px; }
.top-actions button { min-width: 74px; }
.catalogue-subcard,
.applied-filters { margin: 16px 0; padding: 12px; border: 1px solid var(--border); border-radius: 6px; background: var(--surface-sunken); }
.panel .details-settings-title,
.panel .subcard-title { margin: 0; font-size: 1rem; }
.subcard-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 8px; }
.form-divider { margin: 0 0 8px; border: 0; border-top: 1px solid var(--border); }
.details-settings { margin: 12px 0; }
.details-settings-header { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 8px; }
.details-settings-left { display: flex; flex-direction: column; gap: 8px; flex: 1; min-width: 0; }
.details-settings-title { flex: none; min-width: 0; }
.applied-filter-list { display: grid; }
.applied-filter-row { padding: 8px 0; border-bottom: 1px solid var(--border); overflow-wrap: anywhere; }
.applied-filter-row:last-child { border-bottom: 0; }
.applied-filters .hint { margin: 0; }
.panel .details-settings-title { margin-bottom: 0; }
.detail-toggles { display: flex; flex-wrap: wrap; gap: 8px 14px; }
.detail-toggles label { display: inline-flex; align-items: center; gap: 5px; }
.detail-toggles input { margin: 0; }
.log-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.log-status { flex: 1; min-width: 0; margin: 0; overflow-wrap: anywhere; }
.log-actions { display: flex; flex: 0 0 auto; gap: 8px; }
.history-text { width: 100%; height: min(60vh, 360px); min-height: 180px; overflow-y: auto; resize: none; white-space: pre; }
.message { color: var(--status-available); }
.message.error { color: var(--status-overdue); }
.game-list { display: grid; grid-auto-rows: 1fr; gap: 10px; list-style: none; padding: 0; margin: 0; }
.game {
  padding: 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
  background: var(--surface);
  box-shadow: var(--shadow-card);
}
.game { align-items: flex-start; }
.game-details { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
.game-details p { margin: 0; }
.game-title { font-weight: bold; overflow-wrap: anywhere; }
.game-actions { flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
.game-metadata { margin: 0; color: var(--text-muted); }
.empty { padding: 18px 0; color: var(--text-muted); }
.error-text { color: var(--status-overdue); }
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 10;
  display: grid;
  place-items: center;
  padding: 16px;
  background: rgb(0 0 0 / 40%);
}
.modal-card {
  width: min(620px, 100%);
  max-height: calc(100vh - 32px);
  overflow: auto;
  padding: 20px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-elevated);
  box-shadow: var(--shadow-elevated);
}
.dialog-form { display: grid; }
.dialog-row {
  display: grid;
  grid-template-columns: 150px minmax(0, 1fr);
  align-items: start;
  gap: 12px;
  padding: 10px 0;
  border-bottom: 1px solid var(--border);
}
.dialog-row > span:first-child { padding-top: 8px; }
.dialog-row-control { display: grid; gap: .25rem; min-width: 0; }
.dialog-actions { display: flex; justify-content: flex-end; padding-top: 12px; }
.modal-header { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.modal-header h1 { margin: 0; font-size: 1.5rem; }

/* responsive adjustments for small screens */
@media (max-width: 560px) {
  .container { width: calc(100% - 32px); margin: 16px auto; }
  .app-header { gap: 8px; }
  .app-header h1 { font-size: clamp(1.7rem, 6vw, 2rem); }
  .subcard-header { align-items: flex-start; }
  .log-row { align-items: flex-start; flex-direction: column; }
  .log-actions { flex-wrap: wrap; }
  .game { flex-direction: column; align-items: stretch; }
  .game-actions { justify-content: flex-start; }
  .detail-toggles { gap: 8px 12px; }
  .dialog-row { grid-template-columns: 1fr; gap: 6px; }
  .dialog-row > span:first-child { padding-top: 0; }
}
</style>
