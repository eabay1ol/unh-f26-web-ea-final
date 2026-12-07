<script>
// used for both adding new game and editing existing one
// initialGame provided = pre-fills form, emits 'update-game'
// initialGame null = empty form, emits 'add-game'
export default {
  name: 'GameForm',
  props: {
    isSubmitting: { type: Boolean, default: false },
    resetToken: { type: Number, required: true },
    errorMessage: { type: String, default: '' },
    initialGame: { type: Object, default: null },
    isEditing: { type: Boolean, default: false }
  },
  emits: ['add-game', 'update-game'],
  data() {
    const g = this.initialGame
    return {
      sku: g ? g.sku || '' : '',
      title: g ? g.title : '',
      coverImage: g ? g.coverImage || '' : '',
      condition: g ? g.condition || '' : '',
      isExclusive: g ? g.nintendoSwitchExclusive.isExclusive : false,
      platformsText: g ? g.nintendoSwitchExclusive.platforms.join(', ') : '',
      releaseDate: g ? g.releaseDate.slice(0, 10) : '',
      genresText: g ? g.genres.join(', ') : '',
      formError: ''
    }
  },
  watch: {
    // resetToken increments after successful add - clears form fields
    resetToken() {
      this.resetForm()
    }
  },
  methods: {
    // splits comma-separated string into cleaned array, drops blanks
    parseList(raw) {
      return raw.split(',').map((s) => s.trim()).filter(Boolean)
    },
    submitForm() {
      const genres = this.parseList(this.genresText)
      const platforms = this.parseList(this.platformsText)

      // platform counts as Switch if it starts with "Nintendo Switch"
      const switchPlatforms = platforms.filter((p) =>
        /^Nintendo Switch(?:\s|$)/i.test(p)
      )

      if (!this.sku.trim() || !this.condition) {
        this.formError = 'Provide a SKU and cartridge condition.'
        return
      }

      if (!this.title.trim() || !this.releaseDate || !genres.length || !platforms.length) {
        this.formError = 'Complete every field and provide at least one platform and genre.'
        return
      }

      if (!switchPlatforms.length) {
        this.formError = 'Include at least one Nintendo Switch platform.'
        return
      }

      if (this.isExclusive && switchPlatforms.length !== platforms.length) {
        this.formError = 'An exclusive game cannot list non-Switch platforms.'
        return
      }

      if (!/^[A-Z0-9-]+$/i.test(this.sku.trim())) {
        this.formError = 'Enter a SKU using letters, numbers, and hyphens.'
        return
      }

      if (!this.isExclusive && switchPlatforms.length === platforms.length) {
        this.formError = 'Include a non-Switch platform or mark the game exclusive.'
        return
      }

      this.formError = ''
      const gameData = {
        sku: this.sku.trim().toUpperCase(),
        title: this.title.trim(),
        coverImage: this.coverImage.trim(),
        condition: this.condition,
        nintendoSwitchExclusive: {
          isExclusive: this.isExclusive,
          platforms
        },
        releaseDate: this.releaseDate,
        genres
      }

      if (this.isEditing) {
        this.$emit('update-game', { id: this.initialGame._id, game: gameData })
      } else {
        this.$emit('add-game', gameData)
      }
    },
    resetForm() {
      this.sku = ''
      this.title = ''
      this.coverImage = ''
      this.condition = ''
      this.isExclusive = false
      this.platformsText = ''
      this.releaseDate = ''
      this.genresText = ''
      this.formError = ''
    }
  }
}
</script>

<template>
  <form class="dialog-form game-form" @submit.prevent="submitForm">
    <div class="form-rows">
      <label class="dialog-row">
        <span>SKU</span>
        <input v-model.trim="sku" type="text" maxlength="32" placeholder="NSW-ZEL-001" required>
      </label>

      <label class="dialog-row">
        <span>Title</span>
        <textarea v-model="title" rows="1" maxlength="160" placeholder="Video game title" required></textarea>
      </label>

      <label class="dialog-row">
        <span>Cover Image</span>
        <input type="text" placeholder="Choosing a cover image is not yet implemented." readonly>
      </label>

      <!-- status is read-only here - changed via checkout/return buttons on each card -->
      <label class="dialog-row">
        <span>Status</span>
        <div class="dialog-row-control">
          <input
            type="text"
            :value="isEditing ? initialGame.rentalStatus : 'Available'"
            readonly
          >
          <small>Rental status and renter details are updated using the Catalogue rental buttons.</small>
        </div>
      </label>

      <label class="dialog-row">
        <span>Condition</span>
        <select v-model="condition" required>
          <option value="" disabled>Select condition</option>
          <option>Mint</option>
          <option>Good</option>
          <option>Case Missing</option>
          <option>Damaged</option>
        </select>
      </label>

      <label class="dialog-row">
        <span>Release Date</span>
        <input v-model="releaseDate" type="date" required>
      </label>

      <div class="dialog-row">
        <span>Switch Exclusive</span>
        <label class="checkbox-field">
          <input v-model="isExclusive" type="checkbox">
          <span>Nintendo Switch exclusive</span>
        </label>
      </div>

      <label class="dialog-row">
        <span>Platforms</span>
        <div class="dialog-row-control">
          <textarea
            v-model="platformsText"
            rows="1"
            placeholder="Nintendo Switch, Nintendo Switch 2, PC"
            required
          ></textarea>
          <small>Separate with commas.</small>
        </div>
      </label>

      <label class="dialog-row">
        <span>Genre</span>
        <div class="dialog-row-control">
          <textarea v-model="genresText" rows="2" placeholder="Adventure, Action" required></textarea>
          <small>Separate with commas.</small>
        </div>
      </label>
    </div>

    <p v-if="formError || errorMessage" class="form-error" role="alert">
      {{ formError || errorMessage }}
    </p>
    <div class="dialog-actions">
      <button class="primary" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? (isEditing ? 'Saving changes...' : 'Adding game...') : isEditing ? 'Save Changes' : 'Add Game' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.game-form { display: grid; gap: 0; }
.form-rows { display: grid; }
.game-form input,
.game-form select { min-width: 0; width: 100%; }
.game-form textarea { min-width: 0; width: 100%; resize: vertical; }
.game-form input[readonly] { color: var(--text-muted); }
.game-form input[type="checkbox"] { width: auto; }
.checkbox-field { display: flex !important; align-items: center; gap: .5rem !important; }
.game-form small { display: block; margin-top: .25rem; }
.form-error { margin: 0; color: #a22; }
</style>
