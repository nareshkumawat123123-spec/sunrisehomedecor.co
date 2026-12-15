const fs = require('fs');
const path = require('path');
const { hashPassword } = require('./auth');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'site-data.json');
const DEFAULT_PATH = path.join(DATA_DIR, 'default-site.json');
const AUTH_PATH = path.join(DATA_DIR, 'admin-auth.json');

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, 'utf8'));
}

function writeJsonAtomic(filePath, data) {
  const tmpPath = `${filePath}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function ensureInitialized() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const defaults = readJson(DEFAULT_PATH);
    writeJsonAtomic(DB_PATH, defaults);
  }
  if (!fs.existsSync(AUTH_PATH)) {
    writeJsonAtomic(AUTH_PATH, {
      username: 'admin',
      passwordHash: hashPassword('Shreeganesh@123'),
      updatedAt: new Date().toISOString()
    });
  }
}

function getSiteData() {
  ensureInitialized();
  return readJson(DB_PATH);
}

function saveSiteData(data) {
  ensureInitialized();
  writeJsonAtomic(DB_PATH, data);
  return data;
}

function getPublicSiteData() {
  const data = getSiteData();
  const { orders, inquiries, subscribers, ...publicData } = data;
  return publicData;
}

function resetSiteData() {
  const defaults = readJson(DEFAULT_PATH);
  writeJsonAtomic(DB_PATH, defaults);
  return defaults;
}

function getAdminAuth() {
  ensureInitialized();
  return readJson(AUTH_PATH);
}

function saveAdminAuth(authRecord) {
  ensureInitialized();
  writeJsonAtomic(AUTH_PATH, authRecord);
  return authRecord;
}

module.exports = {
  ensureInitialized,
  getSiteData,
  saveSiteData,
  getPublicSiteData,
  resetSiteData,
  getAdminAuth,
  saveAdminAuth
};
