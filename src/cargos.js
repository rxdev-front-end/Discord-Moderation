const { ButtonStyle, RoleSelectMenuBuilder, UserSelectMenuBuilder } = require('discord.js');
const store = require('./store');
const { COLORS, embed, button, row, back } = require('./ui');
const { canManageRole, isSafeRole } = require('./perms');

const running = new Set();

function view(i, note = '') {
  const s = store.session(i);
  const auto = store.get(i.guildId).autoRoles.map((r) => `<@&${r}>`).join(' ') || 'nenhum';
  const roles = new RoleSelectMenuBuilder().setCustomId('p:cargos:roles')
    .setPlaceholder('1. Escolha os cargos').setMinValues(0).setMaxValues(10);
  const users = new UserSelectMenuBuilder().setCustomId('p:cargos:users')
    .setPlaceholder('2. Escolha os usuários').setMinValues(0).setMaxValues(25);
  if (s.roles.length) roles.setDefaultRoles(s.roles);
  if (s.users.length) users.setDefaultUsers(s.users);
  return {
    embeds: [embed('cargos', 'Gerenciar cargos', `**Cargo de entrada:** ${auto}\n\n${note}`)],
    components: [
      row(roles),
      row(users),
      row(
        button('p:cargos:add', 'Dar aos escolhidos', 'ok', ButtonStyle.Success),
        button('p:cargos:alladd', 'Dar a todos', 'usuarios'),
        button('p:cargos:remove', 'Tirar dos escolhidos', 'erro'),
        button('p:cargos:allremove', 'Tirar de todos', 'lixo', ButtonStyle.Danger),
      ),
      row(button('p:cargos:auto', 'Salvar como cargo de entrada', 'entrada'), back()),
    ],
  };
}

async function apply(i, mode, ids) {
  const s = store.session(i);
  const roleIds = s.roles.filter((id) => canManageRole(i, i.guild.roles.cache.get(id)));
  if (!roleIds.length) return i.update(view(i, 'Escolha cargos abaixo do seu e do bot.'));
  if (ids && !ids.length) return i.update(view(i, 'Escolha pelo menos um usuário.'));
  if (running.has(i.guildId)) return i.update(view(i, 'Já existe uma operação em andamento.'));
  running.add(i.guildId);
  try {
    await i.update({ embeds: [embed('cargos', 'Processando', 'Aguarde.', COLORS.warn)], components: [] });
    const cache = i.guild.members.cache;
    let members;
    if (ids) members = await i.guild.members.fetch({ user: ids });
    else members = cache.size >= i.guild.memberCount ? cache : await i.guild.members.fetch();
    const targets = [...members.values()].filter((m) => ids || !m.user.bot);

    let ok = 0;
    let fail = 0;
    let last = Date.now();
    for (const [n, member] of targets.entries()) {
      const change = roleIds.filter((id) => member.roles.cache.has(id) === (mode === 'remove'));
      if (change.length) {
        try {
          await member.roles[mode](change, `Painel: ${i.user.tag}`);
          ok++;
        } catch { fail++; }
      }
      if (Date.now() - last > 5000) {
        last = Date.now();
        await i.editReply({ embeds: [embed('cargos', 'Processando', `${n + 1} de ${targets.length}`, COLORS.warn)] }).catch(() => {});
      }
    }
    const result = `Concluído: **${ok}** alterado(s), **${fail}** falha(s).`;
    // O token da interação expira em 15 minutos; em servidores grandes o aviso vai por DM
    await i.editReply(view(i, result)).catch(() => i.user.send(result).catch(() => {}));
  } finally {
    running.delete(i.guildId);
  }
}

async function handle(i, action, arg) {
  const s = store.session(i);
  if (action === 'roles' || action === 'users') {
    s[action] = i.values;
    return i.deferUpdate();
  }
  if (action === 'add' || action === 'remove') return apply(i, action, s.users);
  if (action === 'alladd' || action === 'allremove') {
    if (!s.roles.length) return i.update(view(i, 'Escolha os cargos primeiro.'));
    const mode = action === 'alladd' ? 'add' : 'remove';
    const text = `${mode === 'add' ? 'Dar' : 'Tirar'} ${s.roles.map((r) => `<@&${r}>`).join(' ')} ${mode === 'add' ? 'a' : 'de'} **todos os membros**?`;
    return i.update({
      embeds: [embed('usuarios', 'Confirmar ação em massa', text, COLORS.warn)],
      components: [row(
        button(`p:cargos:confirm:${mode}`, 'Confirmar', 'ok', ButtonStyle.Danger),
        button('p:cargos:open', 'Cancelar', 'voltar'),
      )],
    });
  }
  if (action === 'confirm') return apply(i, arg, null);
  if (action === 'auto') {
    if (!s.roles.every((id) => isSafeRole(i.guild.roles.cache.get(id)) && canManageRole(i, i.guild.roles.cache.get(id)))) {
      return i.update(view(i, 'Cargos administrativos ou acima do bot não são permitidos.'));
    }
    store.get(i.guildId).autoRoles = [...s.roles];
    store.save(i.guild);
    return i.update(view(i, s.roles.length ? 'Cargo de entrada salvo.' : 'Cargo de entrada removido.'));
  }
  return i.update(view(i));
}

async function onJoin(member) {
  const ids = store.get(member.guild.id).autoRoles.filter((id) => isSafeRole(member.guild.roles.cache.get(id)));
  if (ids.length) await member.roles.add(ids, 'Cargo de entrada').catch((e) => console.error('Cargo de entrada:', e.message));
}

module.exports = { handle, onJoin };
