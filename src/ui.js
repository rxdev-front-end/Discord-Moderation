const fs = require('node:fs');
const path = require('node:path');
const {
  ActionRowBuilder, ButtonBuilder, ButtonStyle, EmbedBuilder,
  ModalBuilder, TextInputBuilder, TextInputStyle,
} = require('discord.js');

const ICON_DIR = path.join(__dirname, '..', 'icons');
const icons = new Map();
const COLORS = { base: 0x5865f2, ok: 0x23a55a, err: 0xda373c, warn: 0xf0b232 };

// Envia os PNGs como emojis do próprio app (uma vez só)
async function loadIcons(client) {
  const existing = await client.application.emojis.fetch();
  for (const file of fs.readdirSync(ICON_DIR).filter((f) => f.endsWith('.png'))) {
    const key = file.slice(0, -4);
    const name = `pnl_${key}`;
    const emoji = existing.find((e) => e.name === name)
      ?? await client.application.emojis.create({ attachment: path.join(ICON_DIR, file), name });
    icons.set(key, { id: emoji.id, name: emoji.name });
  }
}

const icon = (key) => (icons.has(key) ? `<:${icons.get(key).name}:${icons.get(key).id}>` : '');

const embed = (key, title, text = '', color = COLORS.base) =>
  new EmbedBuilder().setColor(color).setDescription(`### ${icon(key)} ${title}\n${text}`);

function button(id, label, key, style = ButtonStyle.Secondary, disabled = false) {
  const b = new ButtonBuilder().setCustomId(id).setLabel(label).setStyle(style).setDisabled(disabled);
  if (icons.has(key)) b.setEmoji(icons.get(key));
  return b;
}

const row = (...items) => new ActionRowBuilder().addComponents(...items);
const back = () => button('p:home', 'Voltar', 'voltar');

function modal(id, title, fields) {
  return new ModalBuilder().setCustomId(id).setTitle(title).addComponents(fields.map((f) => {
    const input = new TextInputBuilder()
      .setCustomId(f.id).setLabel(f.label)
      .setStyle(f.long ? TextInputStyle.Paragraph : TextInputStyle.Short)
      .setRequired(Boolean(f.required)).setMaxLength(f.max ?? 100);
    if (f.value) input.setValue(f.value);
    return row(input);
  }));
}

module.exports = { COLORS, loadIcons, icon, embed, button, row, back, modal };
