
const fs = require("node:fs/promises");
const path = require("node:path");

const DB_PATH = path.join(__dirname, "database.json");
const TEMP_PATH = path.join(__dirname, "database.tmp");

let database = { guilds: {} };
let saveQueue = Promise.resolve();

async function initDatabase() {
  try {
    const content = await fs.readFile(DB_PATH, "utf8");
    database = JSON.parse(content);

    if (!database.guilds) database.guilds = {};
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    database = { guilds: {} };
    await saveDatabase();
  }
}

function getGuild(guildId) {
  if (!database.guilds[guildId]) {
    database.guilds[guildId] = {
      settings: {
        currency: "Coins",
        dailyReward: 250
      },
      users: {}
    };
  }

  return database.guilds[guildId];
}

function getSettings(guildId) {
  return getGuild(guildId).settings;
}

function getUser(guildId, userId) {
  const guild = getGuild(guildId);

  if (!guild.users[userId]) {
    guild.users[userId] = {
      balance: 0,
      inventory: {},
      lastDaily: 0,
      lastWork: 0,
      lastSlut: 0,
      lastCrime: 0,
      lastAdventure: 0
    };
  }

  return guild.users[userId];
}

function addCoins(guildId, userId, amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    throw new Error("Cantidad inválida.");
  }

  const user = getUser(guildId, userId);

  if (!Number.isSafeInteger(user.balance + amount)) {
    throw new Error("Se alcanzó el límite de saldo.");
  }

  user.balance += amount;
  return user.balance;
}

function removeCoins(guildId, userId, amount) {
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return false;
  }

  const user = getUser(guildId, userId);

  if (user.balance < amount) return false;

  user.balance -= amount;
  return true;
}

function transferCoins(guildId, fromId, toId, amount) {
  if (
    fromId === toId ||
    !Number.isSafeInteger(amount) ||
    amount <= 0
  ) return false;

  const sender = getUser(guildId, fromId);
  const receiver = getUser(guildId, toId);

  if (sender.balance < amount) return false;

  if (!Number.isSafeInteger(receiver.balance + amount)) {
    return false;
  }

  sender.balance -= amount;
  receiver.balance += amount;

  return true;
}

function addItem(guildId, userId, itemId) {
  const user = getUser(guildId, userId);

  user.inventory[itemId] =
    (user.inventory[itemId] || 0) + 1;
}

async function saveDatabase() {
  saveQueue = saveQueue.catch(() => {}).then(async () => {
    const snapshot = JSON.stringify(database, null, 2);

    await fs.writeFile(TEMP_PATH, snapshot, "utf8");
    await fs.rename(TEMP_PATH, DB_PATH);
  });

  return saveQueue;
}

module.exports = {
  initDatabase,
  getGuild,
  getSettings,
  getUser,
  addCoins,
  removeCoins,
  transferCoins,
  addItem,
  saveDatabase
};
