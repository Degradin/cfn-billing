const { Markup } = require('telegraf');

const getReportsMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('📊 Получить отчёт сейчас', 'get_report')],
    [Markup.button.callback('📅 Установить день отчёта', 'set_report_day')],
    [Markup.button.callback('← Назад', 'main_menu')]
  ]);
};

module.exports = {
  getReportsMenu
};
