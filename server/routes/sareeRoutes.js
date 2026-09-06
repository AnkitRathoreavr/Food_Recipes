const express = require('express');
const router = express.Router();
const sareeController = require('../controllers/sareeController');

router.get('/', sareeController.homepage);
router.get('/saree/:id', sareeController.exploreSaree);
router.get('/categories', sareeController.exploreCategories);
router.get('/categories/:id', sareeController.exploreCategory);
router.post('/search', sareeController.searchSarees);
router.get('/explore-latest', sareeController.exploreLatest);
router.get('/explore-random', sareeController.exploreFeatured);
router.get('/add-saree', sareeController.addSaree);
router.post('/add-saree', sareeController.addSareeOnPost);

module.exports = router;
