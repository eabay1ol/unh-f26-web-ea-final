require('dotenv').config()

const express = require('express')
const { randomUUID } = require('node:crypto')
const mongoose = require('mongoose')
const Game = require('./models/Game')
// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
const AppState = require('./models/AppState')

const app = express()
const PORT = Number(process.env.PORT) || 3000

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// default UI settings stored in MongoDB on first run
// keeps every new device starting from same state
function defaultUiState() {
  return {
    isDarkMode: true,
    searchQuery: '',
    rentalStatusFilter: 'all',
    conditionFilter: 'all',
    releaseDateComparison: 'before',
    releaseDateFilter: '',
    switchExclusiveFilter: false,
    isFiltersExpanded: false,
    isAddGameExpanded: false,
    isAppliedFiltersExpanded: true,
    isLogExpanded: true,
    isHistoryDialogOpen: false,
    activeDialog: '',
    editingGameId: null,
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
    }
  }
}

// CORS middleware - lets Vue frontend on a different domain reach this API
// browser blocks cross-origin requests without these headers
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*')
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')

  // OPTIONS = browser preflight check before sending real request
  if (req.method === 'OPTIONS') {
    return res.sendStatus(204)
  }

  next()
})

app.use(express.json())

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// Need this for hosting this web app on Netlify (needs "npm install serverless-http")
let dbReadyPromise = null
function ensureDatabase() {
  if (!dbReadyPromise) {
    dbReadyPromise = connectDatabase().catch((err) => {
      dbReadyPromise = null
      throw err
    })
  }
  return dbReadyPromise
}
app.use(async (req, res, next) => {
  try {
    await ensureDatabase()
    next()
  } catch (err) {
    next(err)
  }
})

// connects to MongoDB, waits for model indexes before starting server
async function connectDatabase() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Set MONGODB_URI before starting the Express API.')
  }
  await mongoose.connect(process.env.MONGODB_URI)
  await Promise.all([Game.init(), AppState.init()])
  await loadAppState()
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// reads shared app state from MongoDB
// first run - creates document with defaults via $setOnInsert
// subsequent reads - returns existing document unchanged
async function loadAppState() {
  return AppState.findOneAndUpdate(
    { _id: 'shared' },
    {
      $setOnInsert: {
        uiState: defaultUiState(),
        historyActions: [],
        historyCursor: 0,
        historyLog: []
      }
    },
    { new: true, upsert: true }
  ).lean()
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// writes full app state back to MongoDB after any change
async function saveAppState(currentState) {
  return AppState.findByIdAndUpdate(
    'shared',
    {
      $set: {
        uiState: currentState.uiState,
        historyActions: currentState.historyActions,
        historyCursor: currentState.historyCursor,
        historyLog: currentState.historyLog
      }
    },
    { new: true, runValidators: true }
  ).lean()
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// deep clone via JSON so history entries never share references with live data
// storing references would cause undo to mutate the history itself
function deepClone(val) {
  return val === null ? null : JSON.parse(JSON.stringify(val))
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// packages history fields into shape the frontend expects
function buildHistoryPayload(currentState) {
  return {
    actions: currentState.historyActions,
    cursor: currentState.historyCursor,
    log: currentState.historyLog,
    uiState: currentState.uiState,
    canUndo: currentState.historyCursor > 0,
    canRedo: currentState.historyCursor < currentState.historyActions.length
  }
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// adds action to history stack
// slices at cursor first - drops any future actions if user had previously undone something
// same behavior as most undo systems: undo then do new thing = old redo gone
function pushHistoryAction(currentState, action) {
  currentState.historyActions = currentState.historyActions.slice(0, currentState.historyCursor)
  currentState.historyActions.push({ ...action, id: randomUUID() })
  currentState.historyCursor = currentState.historyActions.length
  currentState.historyLog.push(action.label)
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// validates UI state snapshot from client before storing
// prevents bad data from corrupting shared history in MongoDB
function isValidUiState(state) {
  const fields = state && state.visibleFields
  const requiredFields = [
    'coverImage', 'title', 'sku', 'condition', 'status',
    'renterName', 'dueDate', 'checkedOutAt', 'returnedAt',
    'releaseDate', 'switchExclusive', 'platforms', 'genre'
  ]

  return state
    && typeof state === 'object'
    && typeof state.isDarkMode === 'boolean'
    && typeof state.searchQuery === 'string'
    && ['all', 'Available', 'Checked Out', 'Overdue'].includes(state.rentalStatusFilter)
    && ['all', 'Mint', 'Good', 'Case Missing', 'Damaged'].includes(state.conditionFilter)
    && typeof state.releaseDateComparison === 'string'
    && typeof state.releaseDateFilter === 'string'
    && typeof state.switchExclusiveFilter === 'boolean'
    && typeof state.isFiltersExpanded === 'boolean'
    && typeof state.isAddGameExpanded === 'boolean'
    && typeof state.isAppliedFiltersExpanded === 'boolean'
    && typeof state.isLogExpanded === 'boolean'
    && typeof state.isHistoryDialogOpen === 'boolean'
    && ['', 'edit', 'checkout'].includes(state.activeDialog)
    && (state.editingGameId === null || typeof state.editingGameId === 'string')
    && fields
    && requiredFields.every((f) => typeof fields[f] === 'boolean')
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// applies one history action in either direction
// undo = restore 'before' snapshot, redo = restore 'after' snapshot
// UI actions just swap uiState, game actions update/delete the document in MongoDB
async function applyHistoryAction(currentState, action, direction) {
  const targetSnapshot = direction === 'undo' ? action.before : action.after

  if (action.kind === 'ui') {
    currentState.uiState = deepClone(targetSnapshot)
    return
  }

  // before or after always has the _id reference
  const ref = action.before || action.after
  if (targetSnapshot) {
    const { _id, ...fields } = deepClone(targetSnapshot)
    await Game.findByIdAndUpdate(
      ref._id,
      { $set: fields },
      { new: true, upsert: true, runValidators: true }
    )
  } else {
    // null targetSnapshot means this direction should delete the game
    await Game.findByIdAndDelete(ref._id)
  }
}

// checks array is non-empty with no blank string entries
function isValidList(arr) {
  return Array.isArray(arr)
    && arr.length > 0
    && arr.every((item) => typeof item === 'string' && item.trim())
}

// validates incoming game object - checks types, formats, exclusivity rules
// cover image must be path under /images/games/ if provided
// exclusive games can't list non-Switch platforms
function isValidGame(game) {
  if (!game || typeof game !== 'object' || Array.isArray(game)) return false

  if (
    typeof game.coverImage !== 'undefined'
    && (typeof game.coverImage !== 'string'
      || (game.coverImage.trim() !== ''
        && (!/^\/images\/games\/[^/\\]+$/.test(game.coverImage)
          || game.coverImage.includes('..'))))
  ) {
    return false
  }

  const switchInfo = game.nintendoSwitchExclusive
  const platformList = switchInfo && switchInfo.platforms

  // only count platforms starting with "Nintendo Switch" for exclusivity check
  const switchOnlyPlatforms = Array.isArray(platformList)
    ? platformList.filter((p) => /^Nintendo Switch(?:\s|$)/i.test(p))
    : []

  if (
    typeof game.sku !== 'string'
    || !/^[A-Z0-9-]{1,32}$/i.test(game.sku.trim())
    || !['Mint', 'Good', 'Case Missing', 'Damaged'].includes(game.condition)
    || !switchInfo
    || typeof switchInfo.isExclusive !== 'boolean'
    || !isValidList(platformList)
    || !switchOnlyPlatforms.length
    || (switchInfo.isExclusive && switchOnlyPlatforms.length !== platformList.length)
    || (!switchInfo.isExclusive && switchOnlyPlatforms.length === platformList.length)
  ) {
    return false
  }

  return typeof game.title === 'string'
    && game.title.trim().length > 0
    && isValidList(game.genres)
    && typeof game.releaseDate === 'string'
    && !Number.isNaN(Date.parse(game.releaseDate))
}

// trims/normalizes game fields before writing to DB
function cleanGameData(game) {
  return {
    sku: game.sku.trim().toUpperCase(),
    title: game.title.trim(),
    coverImage: typeof game.coverImage === 'string' ? game.coverImage.trim() : '',
    condition: game.condition,
    nintendoSwitchExclusive: {
      isExclusive: game.nintendoSwitchExclusive.isExclusive,
      platforms: game.nintendoSwitchExclusive.platforms.map((p) => p.trim())
    },
    genres: game.genres.map((g) => g.trim()),
    releaseDate: new Date(game.releaseDate).toISOString()
  }
}

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// flags checked-out games past due date as Overdue before every GET /api response
// runs inline so frontend always gets current overdue status without a separate background job
async function markOverdueGames() {
  const now = new Date().toISOString()
  const lateGames = await Game.find({
    isCheckedOut: true,
    rentalStatus: 'Checked Out',
    dueDate: { $lte: now }
  }).lean()

  if (!lateGames.length) return

  await Game.updateMany(
    { _id: { $in: lateGames.map((g) => g._id) } },
    { $set: { rentalStatus: 'Overdue' } }
  )

  // log each transition so it shows in History panel
  const appState = await loadAppState()
  lateGames.forEach((g) => appState.historyLog.push(`${g.title} is now Overdue.`))
  await saveAppState(appState)
}

// returns full game list sorted by SKU - checks overdue status first
app.get('/api', async (req, res, next) => {
  try {
    await markOverdueGames()
    res.json(await Game.find().sort({ sku: 1 }).lean())
  } catch (err) {
    next(err)
  }
})

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// history routes - persist/restore UI state across sessions and devices

app.get('/api/history', async (req, res, next) => {
  try {
    res.json(buildHistoryPayload(await loadAppState()))
  } catch (err) {
    next(err)
  }
})

// records UI-only action (filter change, panel toggle etc.) into history stack
app.post('/api/history/ui', async (req, res, next) => {
  const { label, before, after } = req.body || {}

  if (!typeof label !== 'string' || !label.trim() || !isValidUiState(before) || !isValidUiState(after)) {
    return res.status(400).json({ error: 'Provide a label and valid UI state snapshots.' })
  }

  try {
    const appState = await loadAppState()
    appState.uiState = deepClone(after)
    pushHistoryAction(appState, {
      kind: 'ui',
      label: label.trim(),
      before: deepClone(before),
      after: deepClone(after)
    })
    await saveAppState(appState)
    res.status(201).json(buildHistoryPayload(appState))
  } catch (err) {
    next(err)
  }
})

app.post('/api/history/undo', async (req, res, next) => {
  try {
    const appState = await loadAppState()
    if (appState.historyCursor === 0) {
      return res.status(409).json({ error: 'There is no action to undo.' })
    }

    const action = appState.historyActions[appState.historyCursor - 1]
    await applyHistoryAction(appState, action, 'undo')
    appState.historyCursor -= 1
    appState.historyLog.push(`Undid: ${action.label}`)
    await saveAppState(appState)

    const games = await Game.find().sort({ sku: 1 }).lean()
    res.json({ games, history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

app.post('/api/history/redo', async (req, res, next) => {
  try {
    const appState = await loadAppState()
    if (appState.historyCursor >= appState.historyActions.length) {
      return res.status(409).json({ error: 'There is no action to redo.' })
    }

    const action = appState.historyActions[appState.historyCursor]
    await applyHistoryAction(appState, action, 'redo')
    appState.historyCursor += 1
    appState.historyLog.push(`Redid: ${action.label}`)
    await saveAppState(appState)

    const games = await Game.find().sort({ sku: 1 }).lean()
    res.json({ games, history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

// --- game CRUD routes ---

// POST - creates new game, sets rental fields to defaults
app.post('/api/games', async (req, res, next) => {
  const incoming = req.body || {}

  if (!isValidGame(incoming)) {
    return res.status(400).json({ error: 'Provide valid game details for every required field.' })
  }

  try {
    const created = await Game.create({
      ...cleanGameData(incoming),
      rentalStatus: 'Available',
      isCheckedOut: false,
      renterName: null,
      checkedOutAt: null,
      dueDate: null,
      returnedAt: null
    })
    const saved = created.toObject()
    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    const appState = await loadAppState()
    pushHistoryAction(appState, {
      kind: 'game',
      label: `${saved.title} added to the library.`,
      before: null,
      after: deepClone(saved)
    })
    await saveAppState(appState)
    res.status(201).json({ game: saved, history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

// PUT - replaces editable metadata on existing game, not rental fields
app.put('/api/games/:id', async (req, res, next) => {
  const incoming = req.body || {}

  if (!isValidGame(incoming)) {
    return res.status(400).json({ error: 'Provide valid game details for every required field.' })
  }

  try {
    const before = await Game.findById(req.params.id).lean()
    if (!before) return res.status(404).json({ error: 'Game not found.' })

    const updated = await Game.findByIdAndUpdate(
      req.params.id,
      { $set: cleanGameData(incoming) },
      { new: true, runValidators: true }
    ).lean()

    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    const appState = await loadAppState()
    pushHistoryAction(appState, {
      kind: 'game',
      label: `${updated.title} updated.`,
      before: deepClone(before),
      after: deepClone(updated)
    })
    await saveAppState(appState)
    res.json({ game: updated, history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

// PATCH - updates only rental fields (checkout/return)
// PATCH used here instead of PUT because only a subset of fields change
app.patch('/api/games/:id', async (req, res, next) => {
  const { isCheckedOut, renterName, dueDate } = req.body || {}

  if (typeof isCheckedOut !== 'boolean') {
    return res.status(400).json({ error: 'isCheckedOut must be true or false.' })
  }

  // checkout requires valid renter name and future due date
  if (
    isCheckedOut
    && (typeof renterName !== 'string'
      || !renterName.trim()
      || typeof dueDate !== 'string'
      || Number.isNaN(Date.parse(dueDate))
      || Date.parse(dueDate) <= Date.now())
  ) {
    return res.status(400).json({ error: 'Provide a renter name and a future due date.' })
  }

  try {
    const before = await Game.findById(req.params.id).lean()
    if (!before) return res.status(404).json({ error: 'Game not found.' })
    if (before.isCheckedOut === isCheckedOut) {
      return res.status(409).json({ error: 'Game already has that rental status.' })
    }

    const now = new Date().toISOString()
    const rentalFields = isCheckedOut
      ? {
          rentalStatus: 'Checked Out',
          isCheckedOut: true,
          renterName: renterName.trim(),
          checkedOutAt: now,
          dueDate: new Date(dueDate).toISOString(),
          returnedAt: null
        }
      : {
          rentalStatus: 'Available',
          isCheckedOut: false,
          renterName: null,
          dueDate: null,
          returnedAt: now
        }

    const updated = await Game.findByIdAndUpdate(
      req.params.id,
      { $set: rentalFields },
      { new: true, runValidators: true }
    ).lean()

    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    const appState = await loadAppState()
    pushHistoryAction(appState, {
      kind: 'game',
      label: isCheckedOut ? `${updated.title} checked out.` : `${updated.title} returned.`,
      before: deepClone(before),
      after: deepClone(updated)
    })
    await saveAppState(appState)
    res.json({ game: updated, history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

// DELETE - removes game, stores snapshot so undo can restore it
app.delete('/api/games/:id', async (req, res, next) => {
  try {
    const removed = await Game.findByIdAndDelete(req.params.id).lean()
    if (!removed) return res.status(404).json({ error: 'Game not found.' })

    // EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
    const appState = await loadAppState()
    pushHistoryAction(appState, {
      kind: 'game',
      label: `${removed.title} removed from the library.`,
      before: deepClone(removed),
      after: null
    })
    await saveAppState(appState)
    res.json({ history: buildHistoryPayload(appState) })
  } catch (err) {
    next(err)
  }
})

// catch-all 404 for unmatched routes
app.use((req, res) => {
  res.status(404).json({ error: 'Route not found.' })
})

// global error handler - catches anything passed to next(err)
app.use((err, req, res, next) => {
  console.error(err)

  if (err.status === 400 && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body.' })
  }
  if (err.code === 11000) {
    return res.status(409).json({ error: 'SKU must be unique.' })
  }
  if (err.name === 'ValidationError' || err.name === 'CastError') {
    return res.status(400).json({ error: err.message })
  }

  res.status(500).json({ error: 'The server could not complete the request.' })
})

// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// Need this for hosting this web app on Netlify (needs "npm install serverless-http")
if (require.main === module) {
  ensureDatabase()
    .then(() => {
      app.listen(PORT, () => {
        console.log(`Game API listening at http://localhost:${PORT}`)
      })
    })
    .catch((err) => {
      console.error('The API could not connect to MongoDB.', err)
      process.exit(1)
    })
}
module.exports = app