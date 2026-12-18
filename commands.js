
const {
  SlashCommandBuilder,
  EmbedBuilder
} = require("discord.js");

const db = require("./economy");
const crypto = require("node:crypto");

const COOLDOWNS = {
  daily: 86400000,
  work: 3600000,
  slut: 1800000,
  crime: 2700000,
  adventure: 3600000
};

const SHOP = {
  coffee: { name: "Café", price: 50 },
  chest: { name: "Cofre", price: 250 },
  crown: { name: "Corona", price: 1000 }
};

const commands = [
  new SlashCommandBuilder()
    .setName("balance")
    .setDescription("Consulta tu saldo")
    .addUserOption(o =>
      o.setName("usuario")
        .setDescription("Usuario que deseas consultar")
    ),

  new SlashCommandBuilder()
    .setName("daily")
    .setDescription("Reclama tu recompensa diaria"),

  new SlashCommandBuilder()
    .setName("work")
    .setDescription("Trabaja para ganar Coins"),

  new SlashCommandBuilder()
    .setName("pay")
    .setDescription("Transfiere Coins")
    .addUserOption(o =>
      o.setName("usuario")
        .setDescription("Destinatario")
        .setRequired(true)
    )
    .addIntegerOption(o =>
      o.setName("cantidad")
        .setDescription("Cantidad de Coins")
        .setMinValue(1)
        .setRequired(true)
    ),

  new SlashCommandBuilder()
    .setName("shop")
    .setDescription("Consulta la tienda"),

  new SlashCommandBuilder()
    .setName("buy")
    .setDescription("Compra un objeto")
    .addStringOption(o =>
      o.setName("objeto")
        .setDescription("Objeto que deseas comprar")
        .setRequired(true)
        .addChoices(
          { name: "Café - 50 Coins", value: "coffee" },
          { name: "Cofre - 250 Coins", value: "chest" },
          { name: "Corona - 1000 Coins", value: "crown" }
        )
    ),

  new SlashCommandBuilder()
    .setName("inventory")
    .setDescription("Consulta tu inventario"),

  new SlashCommandBuilder()
    .setName("slut")
    .setDescription("Participa en un espectáculo ficticio"),

  new SlashCommandBuilder()
    .setName("crime")
    .setDescription("Participa en un evento ficticio"),

  new SlashCommandBuilder()
    .setName("adventure")
    .setDescription("Explora y encuentra recompensas")
];

function random(min, max) {
  return crypto.randomInt(min, max + 1);
}

function money(amount) {
  return amount.toLocaleString("es-ES");
}

function embed(title, description) {
  return new EmbedBuilder()
    .setColor(0x9575CD)
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "EcoTody • Economy System" })
    .setTimestamp();
}

function remaining(ms) {
  const minutes = Math.ceil(ms / 60000);
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;

  return hours > 0
    ? `${hours}h ${rest}min`
    : `${rest}min`;
}

async function checkCooldown(interaction, user, property, duration) {
  const elapsed = Date.now() - user[property];

  if (elapsed < duration) {
    await interaction.reply({
      embeds: [
        embed(
          "⏳ Tiempo de espera",
          `Podrás volver a utilizar este comando en **${remaining(duration - elapsed)}**.`
        )
      ],
      ephemeral: true
    });

    return false;
  }

  return true;
}

async function execute(interaction) {
  if (!interaction.inGuild()) {
    return interaction.reply({
      content: "EcoTody solo funciona dentro de servidores.",
      ephemeral: true
    });
  }

  const guildId = interaction.guildId;
  const userId = interaction.user.id;
  const user = db.getUser(guildId, userId);
  const settings = db.getSettings(guildId);
  const currency = settings.currency;

  switch (interaction.commandName) {

    case "balance": {
      const target =
        interaction.options.getUser("usuario") ||
        interaction.user;

      if (target.bot) {
        return interaction.reply({
          content: "Los bots no tienen balance.",
          ephemeral: true
        });
      }

      const account = db.getUser(guildId, target.id);

      return interaction.reply({
        embeds: [
          embed(
            "💰 Balance",
            `**Usuario:** ${target.username}\n` +
            `**Saldo:** ${money(account.balance)} ${currency}`
          )
        ]
      });
    }

    case "daily": {
      if (!await checkCooldown(
        interaction, user, "lastDaily", COOLDOWNS.daily
      )) return;

      const reward = settings.dailyReward;

      db.addCoins(guildId, userId, reward);
      user.lastDaily = Date.now();

      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "🎁 Recompensa diaria",
            `Recibiste **${money(reward)} ${currency}**.\n` +
            `Tu saldo: **${money(user.balance)} ${currency}**.`
          )
        ]
      });
    }

    case "work": {
      if (!await checkCooldown(
        interaction, user, "lastWork", COOLDOWNS.work
      )) return;

      const jobs = [
        "Trabajaste en una cafetería",
        "Ayudaste en una tienda",
        "Repartiste pedidos",
        "Organizaste una oficina",
        "Trabajaste en un parque"
      ];

      const job = jobs[random(0, jobs.length - 1)];
      const reward = random(50, 180);

      db.addCoins(guildId, userId, reward);
      user.lastWork = Date.now();

      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "💼 Trabajo completado",
            `${job}.\nGanaste **${reward} ${currency}**.`
          )
        ]
      });
    }

    case "pay": {
      const target = interaction.options.getUser("usuario");
      const amount = interaction.options.getInteger("cantidad");

      if (target.bot || target.id === userId) {
        return interaction.reply({
          content: "No puedes transferir a ese usuario.",
          ephemeral: true
        });
      }

      const success = db.transferCoins(
        guildId, userId, target.id, amount
      );

      if (!success) {
        return interaction.reply({
          content: "No tienes suficientes Coins o la cantidad no es válida.",
          ephemeral: true
        });
      }

      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "💸 Transferencia realizada",
            `Enviaste **${money(amount)} ${currency}** a ${target}.\n` +
            `Saldo restante: **${money(user.balance)} ${currency}**.`
          )
        ]
      });
    }

    case "shop": {
      const description = Object.entries(SHOP)
        .map(([id, item]) =>
          `**${item.name}** — ${money(item.price)} ${currency}\n` +
          `Identificador: \`${id}\``
        )
        .join("\n\n");

      return interaction.reply({
        embeds: [embed("🛒 Tienda de EcoTody", description)]
      });
    }

    case "buy": {
      const itemId = interaction.options.getString("objeto");
      const item = SHOP[itemId];

      if (!item) {
        return interaction.reply({
          content: "Ese objeto no existe.",
          ephemeral: true
        });
      }

      if (!db.removeCoins(guildId, userId, item.price)) {
        return interaction.reply({
          content: "No tienes suficientes Coins.",
          ephemeral: true
        });
      }

      db.addItem(guildId, userId, itemId);
      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "🛍️ Compra realizada",
            `Compraste **${item.name}** por **${item.price} ${currency}**.`
          )
        ]
      });
    }

    case "inventory": {
      const entries = Object.entries(user.inventory);

      const description = entries.length
        ? entries.map(([id, quantity]) =>
            `**${SHOP[id]?.name || id}**: ${quantity}`
          ).join("\n")
        : "Tu inventario está vacío.";

      return interaction.reply({
        embeds: [embed("🎒 Inventario", description)]
      });
    }

    case "slut": {
      if (!await checkCooldown(
        interaction, user, "lastSlut", COOLDOWNS.slut
      )) return;

      const activities = [
        "Participaste en un espectáculo ficticio.",
        "Organizaste un evento de entretenimiento.",
        "Presentaste un concurso.",
        "Ayudaste en un festival."
      ];

      const activity = activities[random(0, activities.length - 1)];
      const reward = random(40, 150);

      db.addCoins(guildId, userId, reward);
      user.lastSlut = Date.now();

      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "🎭 Actividad completada",
            `${activity}\nGanaste **${reward} ${currency}**.`
          )
        ]
      });
    }

    case "crime": {
      if (!await checkCooldown(
        interaction, user, "lastCrime", COOLDOWNS.crime
      )) return;

      const success = random(1, 100) <= 50;

      if (success) {
        const reward = random(100, 250);

        db.addCoins(guildId, userId, reward);

        user.lastCrime = Date.now();
        await db.saveDatabase();

        return interaction.reply({
          embeds: [
            embed(
              "🕵️ Evento exitoso",
              `¡Tu misión ficticia fue exitosa!\nGanaste **${reward} ${currency}**.`
            )
          ]
        });
      }

      const loss = Math.min(user.balance, random(30, 100));

      if (loss > 0) {
        db.removeCoins(guildId, userId, loss);
      }

      user.lastCrime = Date.now();
      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            "🚨 Misión fallida",
            `El evento salió mal.\nPerdiste **${loss} ${currency}**.`
          )
        ]
      });
    }

    case "adventure": {
      if (!await checkCooldown(
        interaction, user, "lastAdventure", COOLDOWNS.adventure
      )) return;

      const events = [
        {
          title: "🏝️ Isla misteriosa",
          description: "Encontraste un pequeño tesoro.",
          reward: random(100, 300)
        },
        {
          title: "🏰 Castillo antiguo",
          description: "Descubriste monedas escondidas.",
          reward: random(150, 350)
        },
        {
          title: "🌲 Bosque encantado",
          description: "Encontraste una recompensa.",
          reward: random(50, 200)
        },
        {
          title: "🗺️ Camino desconocido",
          description: "No encontraste ningún tesoro esta vez.",
          reward: 0
        }
      ];

      const event = events[random(0, events.length - 1)];

      if (event.reward > 0) {
        db.addCoins(guildId, userId, event.reward);
      }

      user.lastAdventure = Date.now();
      await db.saveDatabase();

      return interaction.reply({
        embeds: [
          embed(
            event.title,
            `${event.description}\n` +
            `Recompensa: **${money(event.reward)} ${currency}**.`
          )
        ]
      });
    }
  }
}

module.exports = {
  commands,
  execute
};
