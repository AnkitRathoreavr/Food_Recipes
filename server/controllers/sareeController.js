const databaseConnection = require('../models/database');
const Category = require('../models/Category');
const Saree = require('../models/Saree');
const mongoose = require('mongoose');
const fs = require('fs');
const path = require('path');
const cloudinary = require('cloudinary').v2;

const SAREE_CATEGORIES = ['Banarasi', 'Kanjivaram', 'Chanderi', 'Cotton', 'Silk', 'Bridal'];

function readSeedData(fileName) {
  const filePath = path.join(__dirname, '..', '..', 'data', fileName);
  if (!fs.existsSync(filePath)) return [];
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeSeedData(fileName, data) {
  const filePath = path.join(__dirname, '..', '..', 'data', fileName);
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
}

function normalizeItem(item, index) {
  return {
    ...item,
    _id: item._id?.$oid || item._id || item.id || `saree-${index + 1}`
  };
}

function seedCategories() {
  return readSeedData('categories.json').map(normalizeItem);
}

function seedSarees() {
  return readSeedData('sarees.json').map(normalizeItem);
}

function titleCase(value) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function staleAssetImportNames() {
  const sarees = seedSarees();
  return sarees
    .filter((item) => item.assetSource)
    .map((item) => {
      const fileName = item.assetSource.split('/').pop().replace(/\.[^.]+$/, '');
      return `${titleCase(fileName.replace(/[-_]+/g, ' ').trim())} Saree`;
    })
    .filter((name) => !sarees.some((item) => item.name === name));
}

function visibleSareeQuery(extraQuery = {}) {
  return {
    category: { $in: SAREE_CATEGORIES },
    name: { $nin: staleAssetImportNames() },
    ...extraQuery
  };
}

function isDatabaseReady() {
  return mongoose.connection.readyState === 1;
}

async function ensureDatabaseReady() {
  if (isDatabaseReady()) return true;
  if (!databaseConnection) return false;

  try {
    await Promise.race([
      databaseConnection,
      new Promise((resolve) => setTimeout(resolve, 9000))
    ]);
  } catch (error) {
    return false;
  }

  return isDatabaseReady();
}

async function fromDatabaseOrSeed(databaseQuery, seedQuery) {
  if (!await ensureDatabaseReady()) return seedQuery();

  try {
    return await databaseQuery();
  } catch (error) {
    return seedQuery();
  }
}

function uploadImageToCloudinary(imageUploadFile) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'rathore-saree-center',
        resource_type: 'image'
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result.secure_url);
      }
    );

    stream.end(imageUploadFile.data);
  });
}

async function saveUploadedImage(req) {
  if (!req.files || Object.keys(req.files).length === 0) return undefined;

  const imageUploadFile = req.files.image;
  const maxMongoImageSize = 3 * 1024 * 1024;

  if (process.env.CLOUDINARY_URL) {
    return uploadImageToCloudinary(imageUploadFile);
  }

  if (process.env.NODE_ENV === 'production') {
    if (imageUploadFile.size > maxMongoImageSize) {
      throw new Error('Image must be smaller than 3 MB for MongoDB storage.');
    }

    return `data:${imageUploadFile.mimetype};base64,${imageUploadFile.data.toString('base64')}`;
  }

  const newImageName = Date.now() + imageUploadFile.name;
  const uploadPath = path.join(__dirname, '..', '..', 'public', 'uploads', newImageName);
  await imageUploadFile.mv(uploadPath);
  return newImageName;
}

function createSareeFromBody(body, image) {
  return {
    name: body.name,
    description: body.description,
    email: body.email,
    highlights: Array.isArray(body.highlights) ? body.highlights : [body.highlights].filter(Boolean),
    category: body.category,
    price: body.price,
    fabric: body.fabric,
    image
  };
}

exports.homepage = async(req, res) => {
  try {
    const limitNumber = 6;
    const categories = await fromDatabaseOrSeed(
      () => Category.find({ name: { $in: SAREE_CATEGORIES } }).limit(limitNumber),
      () => seedCategories().slice(0, limitNumber)
    );
    const latest = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery()).sort({_id: -1}).limit(limitNumber),
      () => seedSarees().slice(-limitNumber).reverse()
    );
    const carousel = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({ featuredCarousel: true })).sort({ carouselOrder: 1 }).limit(10),
      () => seedSarees()
        .filter(item => item.featuredCarousel)
        .sort((a, b) => (a.carouselOrder || 0) - (b.carouselOrder || 0))
        .slice(0, 10)
    );
    const banarasi = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({ category: 'Banarasi' })).limit(limitNumber),
      () => seedSarees().filter(item => item.category === 'Banarasi').slice(0, limitNumber)
    );
    const kanjivaram = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({ category: 'Kanjivaram' })).limit(limitNumber),
      () => seedSarees().filter(item => item.category === 'Kanjivaram').slice(0, limitNumber)
    );
    const chanderi = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({ category: 'Chanderi' })).limit(limitNumber),
      () => seedSarees().filter(item => item.category === 'Chanderi').slice(0, limitNumber)
    );

    const sareeSections = { latest, carousel, banarasi, kanjivaram, chanderi };
    res.render('index', { title: 'Rathore Saree Center - Home', categories, sareeSections } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.exploreCategories = async(req, res) => {
  try {
    const limitNumber = 20;
    const categories = await fromDatabaseOrSeed(
      () => Category.find({ name: { $in: SAREE_CATEGORIES } }).limit(limitNumber),
      () => seedCategories().slice(0, limitNumber)
    );
    res.render('categories', { title: 'Rathore Saree Center - Collections', categories } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.exploreCategory = async(req, res) => {
  try {
    const categoryId = req.params.id;
    const limitNumber = 20;
    const categorySarees = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({ category: categoryId })).limit(limitNumber),
      () => seedSarees().filter(item => item.category === categoryId).slice(0, limitNumber)
    );
    res.render('categories', { title: `Rathore Saree Center - ${categoryId}`, categorySarees } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.exploreSaree = async(req, res) => {
  try {
    const sareeId = req.params.id;
    const saree = await fromDatabaseOrSeed(
      () => Saree.findById(sareeId),
      () => seedSarees().find(item => String(item._id) === String(sareeId))
    );
    res.render('saree', { title: 'Rathore Saree Center - Saree Details', saree } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.searchSarees = async(req, res) => {
  try {
    const searchTerm = req.body.searchTerm;
    const term = searchTerm.toLowerCase();
    const sarees = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery({
        $text: { $search: searchTerm, $diacriticSensitive: true }
      })),
      () => seedSarees().filter(item => {
        return [item.name, item.description, item.category, item.fabric].join(' ').toLowerCase().includes(term);
      })
    );
    res.render('search', { title: 'Rathore Saree Center - Search', sarees } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.exploreLatest = async(req, res) => {
  try {
    const limitNumber = 20;
    const sarees = await fromDatabaseOrSeed(
      () => Saree.find(visibleSareeQuery()).sort({ _id: -1 }).limit(limitNumber),
      () => seedSarees().slice(-limitNumber).reverse()
    );
    res.render('explore-latest', { title: 'Rathore Saree Center - New Arrivals', sarees } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.exploreFeatured = async(req, res) => {
  try {
    const saree = await fromDatabaseOrSeed(
      async() => {
        const count = await Saree.find(visibleSareeQuery()).countDocuments();
        const random = Math.floor(Math.random() * count);
        return Saree.findOne(visibleSareeQuery()).skip(random).exec();
      },
      () => {
        const sarees = seedSarees();
        return sarees[Math.floor(Math.random() * sarees.length)];
      }
    );
    res.render('explore-random', { title: 'Rathore Saree Center - Featured Pick', saree } );
  } catch (error) {
    res.status(500).send({message: error.message || 'Error occurred' });
  }
}

exports.addSaree = async(req, res) => {
  const infoErrorsObj = req.flash('infoErrors');
  const infoSubmitObj = req.flash('infoSubmit');
  res.render('add-saree', { title: 'Rathore Saree Center - Add Saree', infoErrorsObj, infoSubmitObj } );
}

exports.addSareeOnPost = async(req, res) => {
  try {
    const newImageName = await saveUploadedImage(req);
    const saree = createSareeFromBody(req.body, newImageName);

    if (isDatabaseReady()) {
      const newSaree = new Saree(saree);
      await newSaree.save();
    } else {
      const sarees = seedSarees();
      sarees.push({
        ...saree,
        _id: `saree-${Date.now()}`
      });
      writeSeedData('sarees.json', sarees);
    }

    req.flash('infoSubmit', 'Saree has been added to the catalogue.');
    res.redirect('/add-saree');
  } catch (error) {
    req.flash('infoErrors', error);
    res.redirect('/add-saree');
  }
}
