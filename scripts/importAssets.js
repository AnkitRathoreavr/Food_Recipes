require('dotenv').config();
const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const Saree = require('../server/models/Saree');

const root = path.join(__dirname, '..');
const assetsDir = process.argv[2] || process.env.ASSETS_DIR || path.join(root, 'assets');
const uploadsDir = path.join(root, 'public', 'uploads');
const sareesPath = path.join(root, 'data', 'sarees.json');
const allowedExtensions = new Set(['.jpg', '.jpeg', '.png', '.webp']);
const categoryCycle = ['Banarasi', 'Kanjivaram', 'Chanderi', 'Cotton', 'Silk', 'Bridal'];
const ignoredFileNames = new Set([
  'logo.png',
  'dark-mode-button.png',
  'light-mode-button.png',
  'orange-pattern.jpg',
  'footer-pattern.jpg',
  'vite.svg'
]);

function readSarees() {
  return JSON.parse(fs.readFileSync(sareesPath, 'utf8'));
}

function writeSarees(sarees) {
  fs.writeFileSync(sareesPath, JSON.stringify(sarees, null, 2));
}

function walkImages(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(directory, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === '.git') return [];
      return walkImages(fullPath);
    }

    if (!entry.isFile()) return [];
    if (ignoredFileNames.has(entry.name.toLowerCase())) return [];
    if (!allowedExtensions.has(path.extname(entry.name).toLowerCase())) return [];
    return [fullPath];
  });
}

function safeName(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  const relativeName = path.relative(assetsDir, filePath);
  const base = relativeName
    .slice(0, -ext.length)
    .replace(/[^a-z0-9]+/gi, '-')
    .replace(/^-|-$/g, '')
    .toLowerCase();
  return `asset-saree-${base || 'photo'}${ext}`;
}

function titleFromFile(filePath, index) {
  const base = path.basename(filePath, path.extname(filePath)).replace(/[-_]+/g, ' ').trim();
  const folder = path.basename(path.dirname(filePath)).replace(/[-_]+/g, ' ').trim();
  const prefix = folder && folder.toLowerCase() !== path.basename(assetsDir).toLowerCase()
    ? `${folder.replace(/\b\w/g, (letter) => letter.toUpperCase())} `
    : '';
  const title = base.replace(/\b\w/g, (letter) => letter.toUpperCase());
  return title ? `${prefix}${title} Saree` : `Rathore Saree ${index + 1}`;
}

function imageToDataUrl(fileName) {
  const imagePath = path.join(uploadsDir, fileName);
  const ext = path.extname(fileName).toLowerCase();
  const mimeType = ext === '.png' ? 'image/png' : ext === '.webp' ? 'image/webp' : 'image/jpeg';
  return `data:${mimeType};base64,${fs.readFileSync(imagePath).toString('base64')}`;
}

async function seedMongo(sarees) {
  if (!process.env.MONGODB_URI || sarees.length === 0) return;

  await mongoose.connect(process.env.MONGODB_URI, {
    useNewUrlParser: true,
    useUnifiedTopology: true
  });

  for (const saree of sarees) {
    await Saree.updateOne(
      { name: saree.name },
      { $set: { ...saree, image: imageToDataUrl(saree.image) } },
      { upsert: true }
    );
  }

  await mongoose.disconnect();
}

async function importAssets() {
  if (!fs.existsSync(assetsDir)) {
    console.log('No assets folder found. Create an assets folder and add saree images there.');
    return;
  }

  fs.mkdirSync(uploadsDir, { recursive: true });

  const sarees = readSarees();
  const existingSources = new Set(sarees.map((saree) => saree.assetSource).filter(Boolean));
  const files = walkImages(assetsDir);

  const imported = [];

  files.forEach((filePath, index) => {
    const assetSource = path.relative(assetsDir, filePath).replace(/\\/g, '/');
    const targetName = safeName(filePath);
    if (existingSources.has(assetSource)) return;

    fs.copyFileSync(filePath, path.join(uploadsDir, targetName));

    const category = categoryCycle[(sarees.length + index) % categoryCycle.length];
    imported.push({
      name: titleFromFile(filePath, sarees.length + index),
      description: `A fresh ${category} saree from Rathore Saree Center, selected for festive styling, gifting, and elegant daily wear.`,
      email: 'sales@rathoresareecenter.com',
      highlights: [
        'Boutique selected design',
        'Blouse piece availability on request',
        'Contact store for exact fabric and care details'
      ],
      category,
      price: 2499 + (index * 500),
      fabric: `${category} fabric`,
      image: targetName,
      assetSource
    });
  });

  if (imported.length === 0) {
    console.log('No new saree images found in assets.');
    return;
  }

  writeSarees([...sarees, ...imported]);
  await seedMongo(imported);
  console.log(`Imported ${imported.length} saree images from assets.`);
}

importAssets().catch(async(error) => {
  console.error(error.message);
  await mongoose.disconnect();
  process.exit(1);
});
