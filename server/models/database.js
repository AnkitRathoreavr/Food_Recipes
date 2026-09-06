const mongoose = require('mongoose');
const mongoUri = process.env.MONGODB_URI;
let connectionPromise = null;

if (mongoUri) {
  connectionPromise = mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
    serverSelectionTimeoutMS: 8000
  }).catch(function(error) {
    console.log('MongoDB unavailable. Using local saree catalogue data.');
    console.log(error.message);
  });
} else {
  console.log('MONGODB_URI is not set. Using local saree catalogue data.');
}

const db = mongoose.connection;
db.on('error', function(error) {
  console.log('MongoDB connection error:', error.message);
});
db.once('open', function(){
  console.log('Connected')
});

// Models
require('./Category');
require('./Saree');

module.exports = connectionPromise;

