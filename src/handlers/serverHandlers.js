const { db } = require('../database');
const { getServersMenu } = require('../menus/serversMenu');
const { formatServersList } = require('../utils/formatters');
const { Markup } = require('telegraf');

const handleServersMenu = (ctx) => {
  ctx.editMessageText(
    '📊 <b>Управление серверами</b>',
    { parse_mode: 'HTML', ...getServersMenu() }
  ).catch(() => {
    ctx.reply(
      '📊 <b>Управление серверами</b>',
      { parse_mode: 'HTML', ...getServersMenu() }
    );
  });
};

const handleAddServer = (ctx) => {
  ctx.scene.enter('add_server_scene');
};

const handleListServers = async (ctx) => {
  try {
    const text = await formatServersList();
    ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('← Назад', 'servers_menu')]
      ])
    }).catch(() => {
      ctx.reply(text, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('← Назад', 'servers_menu')]
        ])
      });
    });
  } catch (error) {
    ctx.reply('Ошибка при получении списка серверов: ' + error.message);
  }
};

const handleDeleteServer = (ctx) => {
  db.all('SELECT id, name FROM servers ORDER BY name', (err, servers) => {
    if (err || !servers || servers.length === 0) {
      ctx.reply('Нет доступных серверов для удаления.');
      return;
    }

    const buttons = servers.map(server =>
      [Markup.button.callback(server.name, `delete_server_${server.id}`)]
    );
    buttons.push([Markup.button.callback('← Назад', 'servers_menu')]);

    ctx.editMessageText(
      '🗑️ <b>Выберите сервер для удаления:</b>',
      {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard(buttons)
      }
    ).catch(() => {
      ctx.reply(
        '🗑️ <b>Выберите сервер для удаления:</b>',
        {
          parse_mode: 'HTML',
          ...Markup.inlineKeyboard(buttons)
        }
      );
    });
  });
};

const handleDeleteServerConfirm = (ctx) => {
  const serverId = parseInt(ctx.callbackQuery.data.replace('delete_server_', ''));

  db.run('DELETE FROM servers WHERE id = ?', [serverId], (err) => {
    if (err) {
      ctx.reply('Ошибка при удалении сервера: ' + err.message);
    } else {
      ctx.reply('✅ Сервер удалён.');
      handleServersMenu(ctx);
    }
  });
};

module.exports = {
  handleServersMenu,
  handleAddServer,
  handleListServers,
  handleDeleteServer,
  handleDeleteServerConfirm
};
