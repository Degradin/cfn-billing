const { Markup } = require('telegraf');

const getPaymentsMenu = () => {
  return Markup.inlineKeyboard([
    [Markup.button.callback('➕ Добавить платёж', 'add_payment')],
    [Markup.button.callback('📝 История платежей', 'payment_history')],
    [Markup.button.callback('← Назад', 'main_menu')]
  ]);
};

module.exports = {
  getPaymentsMenu
};
