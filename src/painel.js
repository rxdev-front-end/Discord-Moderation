const { ButtonStyle } = require('discord.js');
const store = require('./store');
const { embed, icon, button, row } = require('./ui');
const { isOwner } = require('./perms');

function home(i) {
  const cfg = store.get(i.guildId);
  const locked = !isOwner(i);
  const logs = !cfg.logChannel ? 'Não configurado' : cfg.logsOn ? `Ativo em <#${cfg.logChannel}>` : 'Desativado';
  const main = embed('painel', 'Painel de Controle', 'Selecione um módulo abaixo.')
    .addFields(
      { name: `${icon('logs')} Logs de call`, value: logs, inline: true },
      { name: `${icon('acesso')} Equipe`, value: `${cfg.access.length} pessoa(s)`, inline: true },
      { name: `${icon('cargos')} Cargo de entrada`, value: cfg.autoRoles.map((r) => `<@&${r}>`).join(' ') || 'Nenhum', inline: true },
    )
    .setFooter({ text: i.guild.name, iconURL: i.guild.iconURL() ?? undefined })
    .setTimestamp();

  return {
    embeds: [main],
    components: [
      row(
        button('p:logs:open', 'Logs de call', 'logs', ButtonStyle.Secondary, locked),
        button('p:cargos:open', 'Cargos', 'cargos'),
        button('p:embed:open', 'Embeds', 'embed'),
      ),
      row(
        button('p:mod:open', 'Moderação', 'mod'),
        button('p:acesso:open', 'Acesso', 'acesso', ButtonStyle.Secondary, locked),
      ),
    ],
  };
}

module.exports = { home };
