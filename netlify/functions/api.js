// EA NOTE: Not expected to be graded; This part is fully AI-assisted code for functionality purposes.
// Need this for hosting this web app on Netlify (needs "npm install serverless-http")
const serverless = require('serverless-http')
const app = require('../../express/server')
module.exports.handler = serverless(app)