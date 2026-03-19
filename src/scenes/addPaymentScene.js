const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const addPaymentScene = new Scenes.WizardScene(
  'add_payment_scene',
  (ctx) => {
    try {
      db.all('SELECT id, name FROM servers ORDER BY name', (err, servers) => {
        try {
          if (err || !servers || servers.length === 0) {
            ctx.reply('❌ Нет доступных серверов. Сначала добавьте сервер.');
            ctx.scene.leave();
            return;
          }

          const buttons = servers.map(server =>
            [Markup.button.callback(server.name, `add_payment_server_${server.id}`)]
          );

          ctx.reply(
            'Выберите сервер:',
            Markup.inlineKeyboard(buttons)
          );
        } catch (error) {
          console.error('Ошибка при загрузке серверов:', error.message);
          ctx.reply('❌ Ошибка при загрузке серверов');
          ctx.scene.leave();
        }
      });
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 1 addPaymentScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
      if (!ctx.callbackQuery || !ctx.callbackQuery.data) {
        ctx.reply('Пожалуйста, выберите сервер.');
        return;
      }
      
      const serverId = parseInt(ctx.callbackQuery.data.replace('add_payment_server_', ''));
      ctx.wizard.state.serverId = serverId;

      // Ответ на callback query
      ctx.answerCbQuery('✅ Сервер выбран');

      ctx.reply(
        'Введите сумму платежа:',
        Markup.forceReply()
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 2 addPaymentScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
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
          [Markup.button.callback('USD', 'add_payment_currency_USD')],
          [Markup.button.callback('EUR', 'add_payment_currency_EUR')],
          [Markup.button.callback('RUB', 'add_payment_currency_RUB')],
          [Markup.button.callback('GBP', 'add_payment_currency_GBP')],
          [Markup.button.callback('JPY', 'add_payment_currency_JPY')],
          [Markup.button.callback('CNY', 'add_payment_currency_CNY')]
        ])
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 3 addPaymentScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
      if (!ctx.callbackQuery || !ctx.callbackQuery.data) {
        ctx.reply('Пожалуйста, выберите валюту.');
        return;
      }
      
      const currency = ctx.callbackQuery.data.replace('add_payment_currency_', '');
      ctx.wizard.state.currency = currency;

      // Ответ на callback query
      ctx.answerCbQuery(`✅ Выбрана валюта: ${currency}`);

      db.run(
        'INSERT INTO payments (server_id, amount, currency) VALUES (?, ?, ?)',
        [ctx.wizard.state.serverId, ctx.wizard.state.amount, currency],
        (err) => {
          try {
            if (err) {
              ctx.reply('❌ Ошибка при добавлении платежа: ' + err.message);
            } else {
              ctx.reply(
                `✅ Платёж добавлен!\n` +
                `Сумма: ${ctx.wizard.state.amount} ${currency}`
              );
            }
          } catch (replyError) {
            console.error('Ошибка при отправке ответа:', replyError.message);
          }
        }
      );

      return ctx.scene.leave();
    } catch (error) {
      console.error('Ошибка в шаге 4 addPaymentScene:', error.message);
      ctx.reply('❌ Произошла ошибка: ' + error.message);
      return ctx.scene.leave();
    }
  }
);

addPaymentScene.action(/^(add_payment_server_|add_payment_currency_)/, async (ctx) => {
  try {
    console.log('🔘 Обработчик action срабатывает для:', ctx.callbackQuery.data);
    
    // Ответим на callback
    await ctx.answerCbQuery();
    
    // Вызовем текущий шаг wizard с контекстом callback_query
    const currentStep = ctx.wizard.cursor;
    console.log(`  Текущий шаг: ${currentStep}`);
    
    // Получим функцию текущего шага и вызовем её
    const steps = ctx.wizard.steps;
    if (steps && steps[currentStep]) {
      await steps[currentStep].call(ctx.wizard, ctx);
    }
  } catch (error) {
    console.error('❌ Ошибка при обработке callback:', error.message);
  }
});

module.exports = addPaymentScene;
