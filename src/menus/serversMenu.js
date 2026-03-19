const { Markup } = require('telegraf');

const getServersMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('➕ Добавить сервер', 'add_server')],
    [Markup.button.callback('📋 Список серверов', 'list_servers')],
    [Markup.button.callback('🗑️ Удалить сервер', 'delete_server')],
    [Markup.button.callback('← Назад', 'main_menu')]
  ]);
};

module.exports = {
  getServersMenu
};
