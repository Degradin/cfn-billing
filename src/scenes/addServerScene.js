const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const addServerScene = new Scenes.WizardScene(
  'add_server_scene',
  (ctx) => {
    ctx.reply(
      'Введите название сервера:',
      Markup.forceReply()
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.message || !ctx.message.text) {
      ctx.reply('Пожалуйста, введите название сервера.');
      return;
    }
    ctx.wizard.state.serverName = ctx.message.text;
    ctx.reply(
      'Введите ежемесячную стоимость:',
      Markup.forceReply()
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.message || !ctx.message.text) {
      ctx.reply('Пожалуйста, введите стоимость.');
      return;
    }
    const cost = parseFloat(ctx.message.text);
    if (isNaN(cost) || cost <= 0) {
      ctx.reply('Пожалуйста, введите корректную стоимость.');
      return;
    }
    ctx.wizard.state.monthlyCost = cost;
    ctx.reply(
      'Выберите валюту:',
      Markup.inlineKeyboard([
        [Markup.button.callback('USD', 'currency_USD')],
        [Markup.button.callback('EUR', 'currency_EUR')],
        [Markup.button.callback('RUB', 'currency_RUB')],
        [Markup.button.callback('GBP', 'currency_GBP')],
        [Markup.button.callback('JPY', 'currency_JPY')],
        [Markup.button.callback('CNY', 'currency_CNY')]
      ])
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.callbackQuery) {
      ctx.reply('Пожалуйста, выберите валюту.');
      return;
    }
    const currency = ctx.callbackQuery.data.replace('currency_', '');
    ctx.wizard.state.currency = currency;

    db.run(
      'INSERT INTO servers (name, monthly_cost, currency) VALUES (?, ?, ?)',
      [ctx.wizard.state.serverName, ctx.wizard.state.monthlyCost, currency],
      (err) => {
        if (err) {
          ctx.reply('Ошибка при добавлении сервера: ' + err.message);
        } else {
          ctx.reply(
            `✅ Сервер "${ctx.wizard.state.serverName}" добавлен!\n` +
            `Стоимость: ${ctx.wizard.state.monthlyCost} ${currency}/мес`
          );
        }
      }
    );

    return ctx.scene.leave();
  }
);

addServerScene.action(/^currency_/, (ctx) => {
  ctx.answerCbQuery();
});

module.exports = addServerScene;
