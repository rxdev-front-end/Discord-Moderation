require('dotenv').config();
const {
  Client, Events, GatewayIntentBits, InteractionContextType, MessageFlags,
  OAuth2Scopes, PermissionFlagsBits: P, SlashCommandBuilder,
} = require('discord.js');
const http = require('node:http');
const ui = require('./ui');
const store = require('./store');
const { isOwner, hasAccess } = require('./perms');
const { home } = require('./painel');
const logs = require('./logs');
const cargos = require('./cargos');
const embeds = require('./embeds');

// O Render exige uma porta aberta para concluir o deploy
http.createServer((req, res) => res.end('online')).listen(process.env.PORT || 3000, '0.0.0.0');

const modules = { logs, cargos, embed: embeds, mod: require('./moderacao'), acesso: require('./acesso') };
const OWNER_ONLY = new Set(['logs', 'acesso']);

if (!process.env.DISCORD_TOKEN) {
  console.error('Defina DISCORD_TOKEN no arquivo .env');
  process.exit(1);
}

const client = new Client({
  intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildMembers, GatewayIntentBits.GuildVoiceStates],
});

client.once(Events.ClientReady, async () => {
  await ui.loadIcons(client).catch((e) => console.error('Falha ao enviar ícones:', e.message));
  for (const guild of client.guilds.cache.values()) {
    await store.load(guild).catch((e) => console.error('Carregar dados:', e.message));
  }
  await client.application.commands.set([
    new SlashCommandBuilder().setName('painel').setDescription('Abrir o painel de controle')
      .setContexts(InteractionContextType.Guild),
  ]);
  const invite = client.generateInvite({
    scopes: [OAuth2Scopes.Bot, OAuth2Scopes.ApplicationsCommands],
    permissions: [
      P.ViewChannel, P.SendMessages, P.EmbedLinks, P.ReadMessageHistory, P.UseExternalEmojis,
      P.ManageChannels, P.ManageRoles, P.KickMembers, P.BanMembers, P.ModerateMembers, P.MuteMembers,
    ],
  });
  console.log(`Online como ${client.user.tag}\nConvite: ${invite}`);
});

const deny = (i, text) => i.reply({
  embeds: [ui.embed('erro', 'Acesso negado', text, ui.COLORS.err)],
  flags: MessageFlags.Ephemeral,
});

client.on(Events.InteractionCreate, async (i) => {
  if (!i.inCachedGuild()) return;
  try {
    if (i.isChatInputCommand()) {
      if (i.commandName !== 'painel') return;
      if (!hasAccess(i)) return await deny(i, 'Você não tem acesso a este painel.');
      return await i.reply({ ...home(i), flags: MessageFlags.Ephemeral });
    }
    if (i.customId?.startsWith('rr:')) return await embeds.onRoleButton(i);
    if (!i.customId?.startsWith('p:')) return;
    // Revalida a cada clique: o acesso pode ter sido removido
    if (!hasAccess(i)) return await deny(i, 'Seu acesso foi removido.');
    const [, name, action, arg] = i.customId.split(':');
    if (name === 'home') return await i.update(home(i));
    if (OWNER_ONLY.has(name) && !isOwner(i)) return await deny(i, 'Somente o dono pode usar este módulo.');
    await modules[name]?.handle(i, action, arg);
  } catch (error) {
    console.error(error);
    const payload = {
      embeds: [ui.embed('erro', 'Erro', 'Não foi possível concluir. Confira as permissões do bot.', ui.COLORS.err)],
      flags: MessageFlags.Ephemeral,
    };
    await (i.deferred || i.replied ? i.followUp(payload) : i.reply(payload)).catch(() => {});
  }
});

client.on(Events.VoiceStateUpdate, (a, b) => logs.onVoice(a, b).catch(console.error));
client.on(Events.GuildMemberAdd, (m) => cargos.onJoin(m).catch(console.error));
client.on(Events.Error, console.error);
process.on('unhandledRejection', console.error);

client.login(process.env.DISCORD_TOKEN);
