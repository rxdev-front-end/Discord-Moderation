const {
  ButtonStyle, ChannelSelectMenuBuilder, ChannelType, EmbedBuilder, MessageFlags,
  PermissionFlagsBits: P, RoleSelectMenuBuilder,
} = require('discord.js');
const store = require('./store');
const { COLORS, embed, button, row, back, modal } = require('./ui');
const { canManageRole, isSafeRole } = require('./perms');

const blank = () => ({
  title: 'Escolha seus cargos',
  description: 'Clique nos botões abaixo para receber ou remover um cargo.',
  color: '#5865F2', image: '', thumbnail: '', footer: '', roles: [], channel: null,
});

function build(d) {
  const e = new EmbedBuilder().setColor(parseInt(d.color.slice(1), 16)).setDescription(d.description);
  if (d.title) e.setTitle(d.title);
  if (d.image) e.setImage(d.image);
  if (d.thumbnail) e.setThumbnail(d.thumbnail);
  if (d.footer) e.setFooter({ text: d.footer });
  return e;
}

function view(i, note = '') {
  const s = store.session(i);
  const d = (s.draft ??= blank());
  const roles = new RoleSelectMenuBuilder().setCustomId('p:embed:roles')
    .setPlaceholder('Cargos que viram botões').setMinValues(0).setMaxValues(25);
  const channel = new ChannelSelectMenuBuilder().setCustomId('p:embed:channel')
    .setPlaceholder('Canal de destino').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement);
  if (d.roles.length) roles.setDefaultRoles(d.roles);
  if (d.channel) channel.setDefaultChannels(d.channel);
  const status = `**Canal:** ${d.channel ? `<#${d.channel}>` : 'não definido'}\n**Botões:** ${d.roles.map((r) => `<@&${r}>`).join(' ') || 'nenhum'}\n\n${note}\nPrévia abaixo.`;
  return {
    embeds: [embed('embed', 'Criador de embeds', status), build(d)],
    components: [
      row(roles),
      row(channel),
      row(
        button('p:embed:text', 'Texto', 'editar'),
        button('p:embed:visual', 'Imagens', 'imagem'),
        button('p:embed:publish', 'Publicar', 'enviar', ButtonStyle.Success),
        button('p:embed:reset', 'Limpar', 'lixo'),
        back(),
      ),
    ],
  };
}

async function publish(i) {
  const d = store.session(i).draft;
  const channel = d && i.guild.channels.cache.get(d.channel);
  if (!channel) return i.update(view(i, 'Escolha o canal de destino.'));
  const need = [P.ViewChannel, P.SendMessages];
  if (!channel.permissionsFor(i.guild.members.me).has([...need, P.EmbedLinks]) || !channel.permissionsFor(i.member).has(need)) {
    return i.update(view(i, 'Sem permissão para publicar nesse canal.'));
  }
  const roles = d.roles.map((id) => i.guild.roles.cache.get(id));
  if (!roles.every((r) => isSafeRole(r) && canManageRole(i, r))) {
    return i.update(view(i, 'Há cargo administrativo ou acima do seu/bot.'));
  }
  await i.deferUpdate();
  const components = [];
  for (let n = 0; n < roles.length; n += 5) {
    components.push(row(...roles.slice(n, n + 5).map((r) => button(`rr:${r.id}`, r.name.slice(0, 80), 'cargos'))));
  }
  const message = await channel.send({ embeds: [build(d)], components });
  return i.editReply(view(i, `[Embed publicada](${message.url}).`));
}

async function handle(i, action) {
  const s = store.session(i);
  const d = (s.draft ??= blank());
  if (action === 'roles') d.roles = i.values;
  if (action === 'channel') [d.channel] = i.values;
  if (action === 'reset') s.draft = blank();
  if (action === 'publish') return publish(i);
  if (action === 'text') {
    return i.showModal(modal('p:embed:savetext', 'Texto da embed', [
      { id: 'title', label: 'Título', value: d.title, max: 256 },
      { id: 'description', label: 'Descrição', value: d.description, max: 3500, long: true, required: true },
      { id: 'color', label: 'Cor em hexadecimal', value: d.color, max: 7 },
    ]));
  }
  if (action === 'visual') {
    return i.showModal(modal('p:embed:savevisual', 'Imagens e rodapé', [
      { id: 'image', label: 'Link da imagem grande', value: d.image, max: 500 },
      { id: 'thumbnail', label: 'Link da miniatura', value: d.thumbnail, max: 500 },
      { id: 'footer', label: 'Rodapé', value: d.footer, max: 200 },
    ]));
  }
  const field = (id) => i.fields.getTextInputValue(id).trim();
  if (action === 'savetext') {
    d.title = field('title');
    d.description = field('description') || d.description;
    const color = field('color').replace('#', '');
    if (/^[0-9a-f]{6}$/i.test(color)) d.color = `#${color}`;
  }
  if (action === 'savevisual') {
    const url = (v) => (/^https?:\/\/\S+\.\S+$/i.test(v) ? v : '');
    d.image = url(field('image'));
    d.thumbnail = url(field('thumbnail'));
    d.footer = field('footer');
  }
  return i.update(view(i));
}

async function onRoleButton(i) {
  await i.deferReply({ flags: MessageFlags.Ephemeral });
  const roleId = i.customId.split(':')[1];
  // A própria mensagem guarda os botões, então eles sobrevivem a reinícios
  const listed = i.message.author.id === i.client.user.id
    && i.message.components.some((r) => r.components.some((c) => c.customId === i.customId));
  const role = i.guild.roles.cache.get(roleId);
  if (!listed || !isSafeRole(role)) {
    return i.editReply({ embeds: [embed('erro', 'Indisponível', 'Este cargo não pode ser entregue agora.', COLORS.err)] });
  }
  const has = i.member.roles.cache.has(roleId);
  await i.member.roles[has ? 'remove' : 'add'](roleId, 'Botão de cargo');
  return i.editReply({ embeds: [embed('ok', has ? 'Cargo removido' : 'Cargo recebido', `<@&${roleId}>`, COLORS.ok)] });
}

module.exports = { handle, onRoleButton };
