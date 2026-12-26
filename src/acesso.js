const { StringSelectMenuBuilder, UserSelectMenuBuilder } = require('discord.js');
const store = require('./store');
const { embed, row, back } = require('./ui');

async function view(i, note = '') {
  const { access } = store.get(i.guildId);
  const list = access.map((id) => `<@${id}>`).join('\n') || 'Somente o dono.';
  const components = [row(new UserSelectMenuBuilder().setCustomId('p:acesso:add')
    .setPlaceholder('Adicionar pessoas').setMinValues(1).setMaxValues(10))];
  if (access.length) {
    const options = await Promise.all(access.map(async (id) => {
      const user = await i.client.users.fetch(id).catch(() => null);
      return { label: user?.username ?? id, value: id };
    }));
    components.push(row(new StringSelectMenuBuilder().setCustomId('p:acesso:remove')
      .setPlaceholder('Remover pessoas').setMinValues(1).setMaxValues(options.length).addOptions(options)));
  }
  components.push(row(back()));
  return { embeds: [embed('acesso', 'Quem pode usar o painel', `${list}\n\n${note}`)], components };
}

async function handle(i, action) {
  const cfg = store.get(i.guildId);
  let note = '';
  if (action === 'add') {
    const humans = i.values.filter((id) => !i.users.get(id)?.bot);
    cfg.access = [...new Set([...cfg.access, ...humans])].slice(0, 25);
    note = 'Acesso atualizado.';
    store.save(i.guild);
  }
  if (action === 'remove') {
    cfg.access = cfg.access.filter((id) => !i.values.includes(id));
    note = 'Acesso removido.';
    store.save(i.guild);
  }
  await i.deferUpdate();
  return i.editReply(await view(i, note));
}

module.exports = { handle };
