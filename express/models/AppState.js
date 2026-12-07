const mongoose = require('mongoose')

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// stores shared UI state and undo/redo action history
// only ever one document in this collection (id = 'shared')
// Mixed type lets uiState and action objects hold any shape
const appStateSchema = new mongoose.Schema({
  _id: { type: String, required: true },
  uiState: { type: mongoose.Schema.Types.Mixed, required: true },
  historyActions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  historyCursor: { type: Number, min: 0, default: 0 },
  historyLog: { type: [String], default: [] }
}, {
  collection: 'app_state',
  versionKey: false
})

module.exports = mongoose.model('AppState', appStateSchema)
