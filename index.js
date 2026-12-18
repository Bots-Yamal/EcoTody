
require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  Events,
  REST,
  Routes
} = require("discord.js");

const db = require("./economy");
const { commands, execute } = require("./commands");

const TOKEN = process.env.DISCORD_TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;

if (!TOKEN || !CLIENT_ID) {
  throw new Error("Faltan DISCORD_TOKEN o CLIENT_ID en .env");
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds]
});

async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);

  await rest.put(
    Routes.applicationCommands(CLIENT_ID),
    {
      body: commands.map(command => command.toJSON())
    }
  );

  console.log("✅ Comandos de EcoTody registrados.");
}

client.once(Events.ClientReady, async readyClient => {
  console.log("--------------------------------");
  console.log("       ECOTODY ONLINE");
  console.log("--------------------------------");
  console.log(`Bot: ${readyClient.user.tag}`);
  console.log(`Servidores: ${readyClient.guilds.cache.size}`);

  try {
    await registerCommands();
  } catch (error) {
    console.error("Error registrando comandos:", error);
  }
});

client.on(Events.InteractionCreate, async interaction => {
  if (!interaction.isChatInputCommand()) return;

  try {
    await execute(interaction);
  } catch (error) {
    console.error(
      `Error en /${interaction.commandName}:`,
      error
    );

    const response = {
      content: "Ocurrió un error al ejecutar el comando.",
      ephemeral: true
    };

    if (interaction.replied || interaction.deferred) {
      await interaction.followUp(response).catch(() => {});
    } else {
      await interaction.reply(response).catch(() => {});
    }
  }
});

async function start() {
  try {
    await db.initDatabase();

    console.log("✅ Base de datos cargada.");

    await client.login(TOKEN);
  } catch (error) {
    console.error("❌ No se pudo iniciar EcoTody:", error);
    process.exitCode = 1;
  }
}

start();
