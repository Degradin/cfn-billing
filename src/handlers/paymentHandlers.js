const { getPaymentsMenu } = require('../menus/paymentsMenu');
const { formatPaymentHistory } = require('../utils/formatters');
const { Markup } = require('telegraf');

const handlePaymentsMenu = (ctx) => {
  ctx.editMessageText(
    '💳 <b>Управление платежами</b>',
    { parse_mode: 'HTML', ...getPaymentsMenu() }
  ).catch(() => {
    ctx.reply(
      '💳 <b>Управление платежами</b>',
      { parse_mode: 'HTML', ...getPaymentsMenu() }
    );
  });
};

const handleAddPayment = (ctx) => {
  ctx.scene.enter('add_payment_scene');
};

const handlePaymentHistory = async (ctx) => {
  try {
    const text = await formatPaymentHistory();
    ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('← Назад', 'payments_menu')]
      ])
    }).catch(() => {
      ctx.reply(text, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('← Назад', 'payments_menu')]
        ])
      });
    });
  } catch (error) {
    ctx.reply('Ошибка при получении истории платежей: ' + error.message);
  }
};

module.exports = {
  handlePaymentsMenu,
  handleAddPayment,
  handlePaymentHistory
};
