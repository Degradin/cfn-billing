const { Markup } = require('telegraf');

const getMainMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📊 Серверы', 'servers_menu')],
    [Markup.button.callback('💳 Платежи', 'payments_menu')],
    [Markup.button.callback('📈 Отчёты', 'reports_menu')],
    [Markup.button.callback('⚙️ Настройки', 'settings_menu')]
  ]);
};

module.exports = {
  getMainMenu
};
