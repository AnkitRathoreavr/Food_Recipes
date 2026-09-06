const express = require('express');
const expressLayouts = require('express-ejs-layouts');
const fileUpload = require('express-fileupload');
const session = require('express-session');
const cookieParser = require('cookie-parser');
const flash = require('connect-flash');
const path = require('path');

const app = express();
const port = process.env.PORT || 3000;

require('dotenv').config();

app.use(express.urlencoded( { extended: true } ));
app.use(express.static(path.join(__dirname, 'public')));
app.use(expressLayouts);

app.use(cookieParser('RathoreSareeCenterSecure'));
app.use(session({
  secret: process.env.SESSION_SECRET || 'RathoreSareeCenterSecretSession',
  saveUninitialized: true,
  resave: true
}));
app.use(flash());
app.use(fileUpload());

app.set('layout', './layouts/main');
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.locals.productImage = function(image) {
  if (!image) return '/img/hero-image.png';
  if (/^data:image\//i.test(image)) return image;
  if (/^https?:\/\//i.test(image)) return image;
  return `/uploads/${image}`;
};

const routes = require('./server/routes/sareeRoutes.js')
app.use('/', routes);

if (require.main === module) {
  app.listen(port, ()=> console.log(`Listening to port ${port}`));
}

module.exports = app;
