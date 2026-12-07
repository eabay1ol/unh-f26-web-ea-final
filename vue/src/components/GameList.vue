<script>
// thin wrapper - renders GameCard for each game
// passes events back up to App without handling them here
import GameCard from './GameCard.vue'

export default {
  name: 'GameList',
  components: { GameCard },
  props: {
    games: { type: Array, required: true },
    updatingIds: { type: Array, required: true },
    deletingIds: { type: Array, required: true },
    visibleFields: { type: Object, required: true }
  },
  emits: ['rental-toggle', 'edit-game', 'remove-game']
}
</script>

<template>
  <ul v-if="games.length" class="game-list">
    <GameCard
      v-for="game in games"
      :key="game._id"
      :game="game"
      :is-updating="updatingIds.includes(game._id)"
      :is-deleting="deletingIds.includes(game._id)"
      :visible-fields="visibleFields"
      @rental-toggle="$emit('rental-toggle', $event)"
      @edit-game="$emit('edit-game', $event)"
      @remove-game="$emit('remove-game', $event)"
    />
  </ul>
  <p v-else class="empty">No games match the current filters.</p>
</template>

<style scoped>
.game-list { list-style: none; padding: 0; margin: 0; }
.empty { padding: 18px 0; color: #666; }
</style>
