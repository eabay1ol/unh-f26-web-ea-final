const mongoose = require('mongoose')
const { randomUUID } = require('node:crypto')

// UUID string as _id instead of default ObjectId
// keeps IDs stable when seeding from db.json
// sku has unique index - no two cartridges share a SKU
const gameSchema = new mongoose.Schema({
  _id: { type: String, default: () => randomUUID() },
  sku: {
    type: String,
    required: true,
    trim: true,
    uppercase: true,
    maxlength: 32,
    unique: true
  },
  title: { type: String, required: true, trim: true, maxlength: 160 },
  coverImage: { type: String, default: '' },
  condition: {
    type: String,
    required: true,
    enum: ['Mint', 'Good', 'Case Missing', 'Damaged']
  },
  // nested object - tracks exclusivity and platform list
  nintendoSwitchExclusive: {
    isExclusive: { type: Boolean, required: true },
    platforms: {
      type: [String],
      required: true,
      validate: {
        validator: (platforms) => platforms.length > 0,
        message: 'Provide at least one platform.'
      }
    }
  },
  genres: {
    type: [String],
    required: true,
    validate: {
      validator: (genres) => genres.length > 0,
      message: 'Provide at least one genre.'
    }
  },
  releaseDate: { type: String, required: true },
  // rentalStatus = display label, isCheckedOut = boolean for logic checks
  rentalStatus: {
    type: String,
    required: true,
    enum: ['Available', 'Checked Out', 'Overdue'],
    default: 'Available'
  },
  isCheckedOut: { type: Boolean, required: true, default: false },
  renterName: { type: String, default: null },
  checkedOutAt: { type: String, default: null },
  dueDate: { type: String, default: null },
  returnedAt: { type: String, default: null }
}, {
  collection: 'games',
  versionKey: false
})

module.exports = mongoose.model('Game', gameSchema)
