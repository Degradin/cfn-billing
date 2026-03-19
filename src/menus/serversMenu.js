const { Markup } = require('telegraf');

const getServersMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('➕ Добавить сервер', 'add_server')],
    [Markup.button.callback('📦 Массовое добавление', 'bulk_add_servers')],
    [Markup.button.callback(' Список серверов', 'list_servers')],
    [Markup.button.callback('✏️ Редактировать сервер', 'edit_server')],
    [Markup.button.callback('💰 Изменить цену', 'update_server_price')],
    [Markup.button.callback('🗑️ Удалить сервер', 'delete_server')],
    [Markup.button.callback('← Назад', 'main_menu')]
  ]);
};

module.exports = {
  getServersMenu
};
