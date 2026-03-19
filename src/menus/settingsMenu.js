const { Markup } = require('telegraf');

const getSettingsMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('💱 Установить курс вручную', 'set_rate')],
    [Markup.button.callback('📊 Показать текущие курсы', 'show_rates')],
    [Markup.button.callback('← Назад', 'main_menu')]
  ]);
};

module.exports = {
  getSettingsMenu
};
