const { ChannelType, OverwriteType, PermissionFlagsBits: P } = require('discord.js');

const CHANNEL = 'painel-dados';
const db = {};
const sessions = new Map();
const queues = new Map();

const defaults = () => ({ logChannel: null, logsOn: true, access: [], autoRoles: [] });
const get = (guildId) => (db[guildId] ??= defaults());

const findChannel = (guild) =>
  guild.channels.cache.find((c) => c.name === CHANNEL && c.type === ChannelType.GuildText);

async function findMessage(channel) {
  const messages = await channel.messages.fetch({ limit: 10 });
  return messages.find((m) => m.author.id === channel.client.user.id);
}

// A configuração fica no Discord porque o disco do Render é apagado ao reiniciar
async function load(guild) {
  const channel = findChannel(guild);
  const message = channel && await findMessage(channel);
  if (message) db[guild.id] = { ...defaults(), ...JSON.parse(message.content) };
}

async function write(guild) {
  const channel = findChannel(guild) ?? await guild.channels.create({
    name: CHANNEL,
    type: ChannelType.GuildText,
    permissionOverwrites: [
      { id: guild.id, type: OverwriteType.Role, deny: [P.ViewChannel] },
      { id: guild.client.user.id, type: OverwriteType.Member, allow: [P.ViewChannel, P.SendMessages, P.ReadMessageHistory] },
    ],
  });
  const content = JSON.stringify(get(guild.id));
  const message = await findMessage(channel);
  await (message ? message.edit(content) : channel.send(content));
}

// Fila por servidor, para uma gravação não atropelar a outra
function save(guild) {
  const next = (queues.get(guild.id) ?? Promise.resolve())
    .then(() => write(guild))
    .catch((e) => console.error('Salvar dados:', e.message));
  queues.set(guild.id, next);
  return next;
}

function session(i) {
  const key = `${i.guildId}:${i.user.id}`;
  if (!sessions.has(key)) sessions.set(key, { roles: [], users: [], targets: [], draft: null });
  return sessions.get(key);
}

module.exports = { get, load, save, session };
