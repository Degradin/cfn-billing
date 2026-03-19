const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const addPaymentScene = new Scenes.WizardScene(
  'add_payment_scene',
  (ctx) => {
    db.all('SELECT id, name FROM servers ORDER BY name', (err, servers) => {
      if (err || !servers || servers.length === 0) {
        ctx.reply('Нет доступных серверов. Сначала добавьте сервер.');
        return ctx.scene.leave();
      }

      const buttons = servers.map(server =>
        [Markup.button.callback(server.name, `server_${server.id}`)]
      );

      ctx.reply(
        'Выберите сервер:',
        Markup.inlineKeyboard(buttons)
      );
    });
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.callbackQuery) {
      ctx.reply('Пожалуйста, выберите сервер.');
      return;
    }
    const serverId = parseInt(ctx.callbackQuery.data.replace('server_', ''));
    ctx.wizard.state.serverId = serverId;

    ctx.reply(
      'Введите сумму платежа:',
      Markup.forceReply()
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.message || !ctx.message.text) {
      ctx.reply('Пожалуйста, введите сумму.');
      return;
    }
    const amount = parseFloat(ctx.message.text);
    if (isNaN(amount) || amount <= 0) {
      ctx.reply('Пожалуйста, введите корректную сумму.');
      return;
    }
    ctx.wizard.state.amount = amount;

    ctx.reply(
      'Выберите валюту:',
      Markup.inlineKeyboard([
        [Markup.button.callback('USD', 'pay_currency_USD')],
        [Markup.button.callback('EUR', 'pay_currency_EUR')],
        [Markup.button.callback('RUB', 'pay_currency_RUB')],
        [Markup.button.callback('GBP', 'pay_currency_GBP')],
        [Markup.button.callback('JPY', 'pay_currency_JPY')],
        [Markup.button.callback('CNY', 'pay_currency_CNY')]
      ])
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.callbackQuery) {
      ctx.reply('Пожалуйста, выберите валюту.');
      return;
    }
    const currency = ctx.callbackQuery.data.replace('pay_currency_', '');
    ctx.wizard.state.currency = currency;

    db.run(
      'INSERT INTO payments (server_id, amount, currency) VALUES (?, ?, ?)',
      [ctx.wizard.state.serverId, ctx.wizard.state.amount, currency],
      (err) => {
        if (err) {
          ctx.reply('Ошибка при добавлении платежа: ' + err.message);
        } else {
          ctx.reply(
            `✅ Платёж добавлен!\n` +
            `Сумма: ${ctx.wizard.state.amount} ${currency}`
          );
        }
      }
    );

    return ctx.scene.leave();
  }
);

addPaymentScene.action(/^(server_|pay_currency_)/, (ctx) => {
  ctx.answerCbQuery();
});

module.exports = addPaymentScene;
