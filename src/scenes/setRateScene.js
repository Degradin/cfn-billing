const { Scenes, Markup } = require('telegraf');
const { setCustomRate, BASE_CURRENCIES } = require('../services/currency');

const setRateScene = new Scenes.WizardScene(
  'set_rate_scene',
  (ctx) => {
    const buttons = BASE_CURRENCIES.map(curr =>
      [Markup.button.callback(curr, `from_currency_${curr}`)]
    );

    ctx.reply(
      'Выберите исходную валюту:',
      Markup.inlineKeyboard(buttons)
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.callbackQuery) {
      ctx.reply('Пожалуйста, выберите валюту.');
      return;
    }
    const fromCurrency = ctx.callbackQuery.data.replace('from_currency_', '');
    ctx.wizard.state.fromCurrency = fromCurrency;

    const buttons = BASE_CURRENCIES.filter(c => c !== fromCurrency).map(curr =>
      [Markup.button.callback(curr, `to_currency_${curr}`)]
    );

    ctx.reply(
      'Выберите целевую валюту:',
      Markup.inlineKeyboard(buttons)
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.callbackQuery) {
      ctx.reply('Пожалуйста, выберите валюту.');
      return;
    }
    const toCurrency = ctx.callbackQuery.data.replace('to_currency_', '');
    ctx.wizard.state.toCurrency = toCurrency;

    ctx.reply(
      `Введите курс для ${ctx.wizard.state.fromCurrency} → ${toCurrency}:`,
      Markup.forceReply()
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.message || !ctx.message.text) {
      ctx.reply('Пожалуйста, введите курс.');
      return;
    }
    const rate = parseFloat(ctx.message.text);
    if (isNaN(rate) || rate <= 0) {
      ctx.reply('Пожалуйста, введите корректный курс.');
      return;
    }

    setCustomRate(ctx.wizard.state.fromCurrency, ctx.wizard.state.toCurrency, rate)
      .then(() => {
        ctx.reply(
          `✅ Курс установлен!\n` +
          `${ctx.wizard.state.fromCurrency} → ${ctx.wizard.state.toCurrency}: ${rate.toFixed(6)}`
        );
      })
      .catch((err) => {
        ctx.reply('Ошибка при установке курса: ' + err.message);
      });

    return ctx.scene.leave();
  }
);

setRateScene.action(/^(from_currency_|to_currency_)/, (ctx) => {
  ctx.answerCbQuery();
});

module.exports = setRateScene;
