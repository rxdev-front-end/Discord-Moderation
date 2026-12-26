const { PermissionFlagsBits: P } = require('discord.js');
const store = require('./store');

// Cargos com estas permissões nunca vão para botões públicos nem entrada automática
const DANGEROUS = [
  P.Administrator, P.ManageGuild, P.ManageRoles, P.ManageChannels, P.ManageMessages,
  P.ManageWebhooks, P.ManageNicknames, P.ManageThreads, P.ManageEvents, P.ManageGuildExpressions,
  P.BanMembers, P.KickMembers, P.ModerateMembers, P.MuteMembers, P.DeafenMembers,
  P.MoveMembers, P.MentionEveryone, P.ViewAuditLog,
];

const isOwner = (i) => i.user.id === i.guild.ownerId || i.user.id === process.env.OWNER_ID;
const hasAccess = (i) => isOwner(i) || store.get(i.guildId).access.includes(i.user.id);

const isSafeRole = (role) =>
  Boolean(role) && role.id !== role.guild.id && role.editable && !role.permissions.any(DANGEROUS);

const canManageRole = (i, role) =>
  Boolean(role) && role.id !== i.guildId && role.editable
  && (isOwner(i) || i.member.roles.highest.comparePositionTo(role) > 0);

function blockedTarget(i, id, member) {
  if (id === i.user.id) return 'você mesmo';
  if (id === i.client.user.id) return 'é o próprio bot';
  if (id === i.guild.ownerId || id === process.env.OWNER_ID) return 'dono protegido';
  if (member && !isOwner(i) && i.member.roles.highest.comparePositionTo(member.roles.highest) <= 0) {
    return 'cargo igual ou acima do seu';
  }
  return null;
}

module.exports = { isOwner, hasAccess, isSafeRole, canManageRole, blockedTarget };
