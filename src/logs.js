const {
  ButtonStyle, ChannelSelectMenuBuilder, ChannelType, OverwriteType, PermissionFlagsBits: P,
} = require('discord.js');
const store = require('./store');
const { COLORS, embed, button, row, back } = require('./ui');

const joined = new Map();
const NEEDED = [P.ViewChannel, P.SendMessages, P.EmbedLinks];

function view(i, note = '') {
  const cfg = store.get(i.guildId);
  const text = `**Canal:** ${cfg.logChannel ? `<#${cfg.logChannel}>` : 'não definido'}\n**Status:** ${cfg.logsOn ? 'ativo' : 'desativado'}\n\n${note}`;
  return {
    embeds: [embed('logs', 'Logs de call', text)],
    components: [
      row(new ChannelSelectMenuBuilder().setCustomId('p:logs:canal')
        .setPlaceholder('Usar um canal existente').addChannelTypes(ChannelType.GuildText)),
      row(
        button('p:logs:criar', 'Criar canal privado', 'mais', ButtonStyle.Primary),
        button('p:logs:toggle', cfg.logsOn ? 'Desativar' : 'Ativar', cfg.logsOn ? 'erro' : 'ok'),
        button('p:logs:teste', 'Testar', 'enviar'),
        back(),
      ),
    ],
  };
}

async function handle(i, action) {
  const cfg = store.get(i.guildId);
  if (action === 'canal') {
    const channel = i.guild.channels.cache.get(i.values[0]);
    if (!channel.permissionsFor(i.guild.members.me).has(NEEDED)) {
      return i.update(view(i, 'O bot não consegue enviar mensagens nesse canal.'));
    }
    cfg.logChannel = channel.id;
    store.save(i.guild);
    const open = channel.permissionsFor(i.guild.roles.everyone).has(P.ViewChannel);
    return i.update(view(i, open ? 'Canal salvo. **Ele está visível para todos.**' : 'Canal salvo.'));
  }
  if (action === 'criar') {
    await i.deferUpdate();
    const channel = await i.guild.channels.create({
      name: 'logs-de-call',
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: i.guild.roles.everyone.id, type: OverwriteType.Role, deny: [P.ViewChannel] },
        { id: i.user.id, type: OverwriteType.Member, allow: [P.ViewChannel, P.ReadMessageHistory] },
        { id: i.client.user.id, type: OverwriteType.Member, allow: [...NEEDED, P.ReadMessageHistory] },
      ],
    });
    cfg.logChannel = channel.id;
    store.save(i.guild);
    return i.editReply(view(i, 'Canal privado criado.'));
  }
  if (action === 'toggle') {
    cfg.logsOn = !cfg.logsOn;
    store.save(i.guild);
  }
  if (action === 'teste') {
    const channel = i.guild.channels.cache.get(cfg.logChannel);
    if (!channel) return i.update(view(i, 'Defina um canal primeiro.'));
    await channel.send({ embeds: [embed('ok', 'Teste de logs', 'Os registros de call aparecerão aqui.', COLORS.ok)] });
    return i.update(view(i, 'Mensagem de teste enviada.'));
  }
  return i.update(view(i));
}

function duration(s) {
  return [[Math.floor(s / 3600), 'h'], [Math.floor(s / 60) % 60, 'min'], [s % 60, 's']]
    .filter(([v], n) => v || n === 2).map(([v, u]) => `${v}${u}`).join(' ');
}

async function onVoice(oldState, newState) {
  if (oldState.channelId === newState.channelId) return;
  const key = `${newState.guild.id}:${newState.id}`;
  const now = Math.floor(Date.now() / 1000);
  const since = joined.get(key);
  if (newState.channelId) joined.set(key, now); else joined.delete(key);

  const cfg = store.get(newState.guild.id);
  const channel = cfg.logsOn && newState.guild.channels.cache.get(cfg.logChannel);
  if (!channel) return;

  const user = (newState.member ?? oldState.member)?.user;
  const [iconKey, title, color, where] = !oldState.channelId
    ? ['entrada', 'Entrou na call', COLORS.ok, `<#${newState.channelId}>`]
    : !newState.channelId
      ? ['saida', 'Saiu da call', COLORS.err, `<#${oldState.channelId}>`]
      : ['troca', 'Trocou de call', COLORS.warn, `<#${oldState.channelId}> para <#${newState.channelId}>`];

  const lines = [
    `**Usuário:** <@${newState.id}> \`${user?.username ?? newState.id}\``,
    `**Canal:** ${where}`,
    `**Horário:** <t:${now}:T>`,
  ];
  if (since && oldState.channelId) lines.push(`**Tempo no canal:** ${duration(now - since)}`);

  const log = embed(iconKey, title, lines.join('\n'), color).setFooter({ text: `ID ${newState.id}` }).setTimestamp();
  if (user) log.setThumbnail(user.displayAvatarURL({ size: 128 }));
  await channel.send({ embeds: [log] }).catch((e) => console.error('Log de call:', e.message));
}

module.exports = { handle, onVoice };
