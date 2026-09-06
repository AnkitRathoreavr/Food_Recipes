require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Category = require('../server/models/Category');
const Saree = require('../server/models/Saree');

const mongoUri = process.env.MONGODB_URI;

if (!mongoUri) {
  console.error('MONGODB_URI is required.');
  process.exit(1);
}

function readJson(fileName) {
  return JSON.parse(
    fs.readFileSync(path.join(__dirname, '..', 'data', fileName), 'utf8')
  );
}

function imageToDataUrl(fileName) {
  if (!fileName || /^data:image\//i.test(fileName) || /^https?:\/\//i.test(fileName)) {
    return fileName;
  }

  const imagePath = path.join(__dirname, '..', 'public', 'uploads', fileName);
  if (!fs.existsSync(imagePath)) return fileName;

  const ext = path.extname(fileName).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
  const image = fs.readFileSync(imagePath).toString('base64');
  return `data:${mimeType};base64,${image}`;
}

async function seed() {
  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  const categories = readJson('categories.json');
  const sarees = readJson('sarees.json').map((saree) => ({
    ...saree,
    image: imageToDataUrl(saree.image)
  }));

  for (const category of categories) {
    await Category.updateOne(
      { name: category.name },
      { $set: category },
      { upsert: true }
    );
  }

  for (const saree of sarees) {
    await Saree.updateOne(
      { name: saree.name },
      { $set: saree },
      { upsert: true }
    );
  }

  console.log(`Seeded ${categories.length} collections and ${sarees.length} sarees.`);
  await mongoose.disconnect();
}

seed().catch(async(error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
