const { ButtonStyle, UserSelectMenuBuilder } = require('discord.js');
const store = require('./store');
const { COLORS, embed, icon, button, row, back, modal } = require('./ui');
const { blockedTarget } = require('./perms');

const DAYS = { id: 'days', label: 'Apagar mensagens (0 a 7 dias)', value: '0', max: 1 };
const ACTIONS = {
  ban: { label: 'Banir', extra: [DAYS] },
  kick: { label: 'Expulsar' },
  timeout: { label: 'Castigo', extra: [{ id: 'time', label: 'Duração (ex: 10m, 2h, 7d)', value: '10m', required: true, max: 6 }] },
  untimeout: { label: 'Tirar castigo' },
  mute: { label: 'Mutar na call' },
  unmute: { label: 'Desmutar na call' },
  banid: { label: 'Banir por ID', byId: true, extra: [DAYS] },
  unban: { label: 'Desbanir', byId: true },
};

function view(i, note = '') {
  const s = store.session(i);
  const users = new UserSelectMenuBuilder().setCustomId('p:mod:users')
    .setPlaceholder('Escolha até 25 usuários').setMinValues(0).setMaxValues(25);
  if (s.targets.length) users.setDefaultUsers(s.targets);
  const btn = (key, ic, style) => button(`p:mod:ask:${key}`, ACTIONS[key].label, ic, style);
  return {
    embeds: [embed('mod', 'Moderação', note || 'Selecione os usuários e a ação.')],
    components: [
      row(users),
      row(btn('ban', 'ban', ButtonStyle.Danger), btn('kick', 'kick'), btn('timeout', 'castigo'), btn('untimeout', 'ok')),
      row(btn('mute', 'mute'), btn('unmute', 'mic'), btn('banid', 'ban'), btn('unban', 'mais')),
      row(back()),
    ],
  };
}

function parseTime(text) {
  const match = /^(\d+)\s*([mhd])$/i.exec(text);
  if (!match) return null;
  const ms = Number(match[1]) * { m: 60e3, h: 3600e3, d: 86400e3 }[match[2].toLowerCase()];
  return ms > 0 && ms <= 28 * 86400e3 ? ms : null;
}

async function punish(i, key, id, member, opts) {
  const { reason, days, ms } = opts;
  if (key === 'unban') return i.guild.members.unban(id, reason);
  if (key === 'ban' || key === 'banid') {
    if (member && !member.bannable) throw new Error('acima do cargo do bot');
    return i.guild.members.ban(id, { reason, deleteMessageSeconds: days * 86400 });
  }
  if (!member) throw new Error('não está no servidor');
  if (key === 'kick') {
    if (!member.kickable) throw new Error('acima do cargo do bot');
    return member.kick(reason);
  }
  if (key === 'timeout' || key === 'untimeout') {
    if (!member.moderatable) throw new Error('bot não pode castigar essa pessoa');
    return member.timeout(key === 'timeout' ? ms : null, reason);
  }
  if (!member.voice.channelId) throw new Error('não está em call');
  return member.voice.setMute(key === 'mute', reason);
}

async function run(i, key) {
  const action = ACTIONS[key];
  const field = (id) => i.fields.getTextInputValue(id).trim();
  const ids = action.byId
    ? [...new Set(field('ids').match(/\d{17,20}/g) ?? [])].slice(0, 50)
    : [...store.session(i).targets];
  if (!ids.length) return i.update(view(i, 'Nenhum usuário válido informado.'));

  const opts = { reason: `${field('reason') || 'Sem motivo'} | por ${i.user.tag}`.slice(0, 500) };
  if (key === 'ban' || key === 'banid') opts.days = Math.min(7, Math.max(0, Number(field('days')) || 0));
  if (key === 'timeout') {
    opts.ms = parseTime(field('time'));
    if (!opts.ms) return i.update(view(i, 'Duração inválida. Use 10m, 2h ou 7d (máx. 28d).'));
  }

  await i.deferUpdate();
  const lines = [];
  let ok = 0;
  for (const id of ids) {
    const member = await i.guild.members.fetch(id).catch(() => null);
    try {
      const blocked = blockedTarget(i, id, member);
      if (blocked) throw new Error(blocked);
      await punish(i, key, id, member, opts);
      ok++;
      lines.push(`${icon('ok')} <@${id}>`);
    } catch (e) {
      lines.push(`${icon('erro')} <@${id}>: ${e.message}`);
    }
  }
  const report = `**${action.label}:** ${ok} de ${ids.length}\n${lines.join('\n')}`.slice(0, 3800);
  const screen = view(i, report);
  screen.embeds[0].setColor(ok === ids.length ? COLORS.ok : COLORS.warn);
  return i.editReply(screen);
}

async function handle(i, sub, key) {
  const s = store.session(i);
  if (sub === 'users') {
    s.targets = i.values;
    return i.deferUpdate();
  }
  if (sub === 'ask') {
    const action = ACTIONS[key];
    if (!action.byId && !s.targets.length) return i.update(view(i, 'Escolha os usuários primeiro.'));
    const fields = [];
    if (action.byId) fields.push({ id: 'ids', label: 'IDs (um por linha, máx. 50)', long: true, required: true, max: 1500 });
    fields.push(...(action.extra ?? []), { id: 'reason', label: 'Motivo', max: 300 });
    const title = action.byId ? action.label : `${action.label}: ${s.targets.length} usuário(s)`;
    return i.showModal(modal(`p:mod:run:${key}`, title, fields));
  }
  if (sub === 'run') return run(i, key);
  return i.update(view(i));
}

module.exports = { handle };
