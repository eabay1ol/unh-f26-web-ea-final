// seed.js - one-time utility to load db.json into MongoDB
// not used at runtime; run manually with: npm run seed
// requires MONGODB_URI in express/.env
require('dotenv').config()

const fs = require('node:fs/promises')
const path = require('node:path')
const mongoose = require('mongoose')
const Game = require('./models/Game')

async function seedGames() {
  if (!process.env.MONGODB_URI) {
    throw new Error('Set MONGODB_URI before seeding the game collection.')
  }

  try {
    await mongoose.connect(process.env.MONGODB_URI)
    await Game.init()

    const fileContents = JSON.parse(await fs.readFile(path.join(__dirname, 'db.json'), 'utf8'))
    if (!Array.isArray(fileContents.games)) {
      throw new Error('express/db.json must contain a games array.')
    }

    // bulkWrite with replaceOne + upsert - safe to run multiple times
    // matches on _id, replaces document, no duplicates created
    const ops = fileContents.games.map((game) => ({
      replaceOne: {
        filter: { _id: game._id },
        replacement: game,
        upsert: true
      }
    }))

    const result = await Game.bulkWrite(ops)
    console.log(`Seeded ${fileContents.games.length} games; inserted ${result.upsertedCount} new records.`)
  } finally {
    await mongoose.disconnect()
  }
}

seedGames().catch((error) => {
  console.error('The game collection could not be seeded.', error)
  process.exitCode = 1
})
