<script>
// collects renter name and due date before emitting checkout request to parent
export default {
  name: 'RentalCheckoutForm',
  props: {
    game: { type: Object, required: true },
    isSubmitting: { type: Boolean, default: false },
    errorMessage: { type: String, default: '' }
  },
  emits: ['checkout'],
  data() {
    return {
      renterName: '',
      dueDate: '',
      formError: ''
    }
  },
  computed: {
    // prevents picking past date in date picker
    minDueDate() {
      const today = new Date()
      const y = today.getFullYear()
      const m = String(today.getMonth() + 1).padStart(2, '0')
      const d = String(today.getDate()).padStart(2, '0')
      return `${y}-${m}-${d}`
    }
  },
  methods: {
    submitForm() {
      const name = this.renterName.trim()
      // set due date to end of day so "today" doesn't immediately fail future-date check
      const deadline = this.dueDate
        ? new Date(`${this.dueDate}T23:59:59.999`)
        : null

      if (!name || !deadline || Number.isNaN(deadline.getTime()) || deadline <= new Date()) {
        this.formError = 'Enter a renter name and a future due date.'
        return
      }

      this.formError = ''
      this.$emit('checkout', {
        id: this.game._id,
        isCheckedOut: true,
        renterName: name,
        dueDate: deadline.toISOString()
      })
    }
  }
}
</script>

<template>
  <form class="dialog-form rental-checkout-form" @submit.prevent="submitForm">
    <p>Record the renter and due date for <strong>{{ game.title }}</strong>.</p>
    <label class="dialog-row">
      <span>Renter Name</span>
      <input v-model="renterName" type="text" maxlength="120" autocomplete="name" required>
    </label>
    <label class="dialog-row">
      <span>Due Date</span>
      <div class="dialog-row-control">
        <input v-model="dueDate" type="date" :min="minDueDate" required>
        <small>The cartridge is due by the end of the selected date.</small>
      </div>
    </label>
    <p v-if="formError || errorMessage" class="form-error" role="alert">
      {{ formError || errorMessage }}
    </p>
    <div class="dialog-actions">
      <button class="primary" type="submit" :disabled="isSubmitting">
        {{ isSubmitting ? 'Saving checkout...' : 'Record Checkout' }}
      </button>
    </div>
  </form>
</template>

<style scoped>
.rental-checkout-form > p:first-child { margin: 0 0 8px; }
.rental-checkout-form input { min-width: 0; width: 100%; }
</style>
