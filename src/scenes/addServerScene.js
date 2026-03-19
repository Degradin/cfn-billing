const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const addServerScene = new Scenes.WizardScene(
  'add_server_scene',
  (ctx) => {
    try {
      ctx.reply(
        'Введите название сервера:',
        Markup.forceReply()
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 1 addServerScene:', error.message);
      ctx.reply('Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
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
    } catch (error) {
      console.error('Ошибка в шаге 2 addServerScene:', error.message);
      ctx.reply('Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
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
          [Markup.button.callback('USD', 'add_server_currency_USD')],
          [Markup.button.callback('EUR', 'add_server_currency_EUR')],
          [Markup.button.callback('RUB', 'add_server_currency_RUB')],
          [Markup.button.callback('GBP', 'add_server_currency_GBP')],
          [Markup.button.callback('JPY', 'add_server_currency_JPY')],
          [Markup.button.callback('CNY', 'add_server_currency_CNY')]
        ])
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 3 addServerScene:', error.message);
      ctx.reply('Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
      if (!ctx.message || !ctx.message.text) {
        ctx.reply('Пожалуйста, введите дату покупки.');
        return;
      }
      const dateStr = ctx.message.text.trim();
      // Валидация даты (YYYY-MM-DD или пусто для пропуска)
      if (dateStr.toLowerCase() === 'пропустить' || dateStr === '-') {
        ctx.wizard.state.purchaseDate = null;
      } else if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        ctx.wizard.state.purchaseDate = dateStr;
      } else {
        ctx.reply('Неверный формат даты. Используйте YYYY-MM-DD или напишите "пропустить"');
        return;
      }
      ctx.reply(
        'Введите день оплаты (1-31) или пропустите (по умолчанию 1):',
        Markup.forceReply()
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 4 addServerScene:', error.message);
      ctx.reply('Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  (ctx) => {
    try {
      if (!ctx.message || !ctx.message.text) {
        ctx.wizard.state.paymentDay = 1;
      } else {
        const dayStr = ctx.message.text.trim();
        if (dayStr.toLowerCase() === 'пропустить' || dayStr === '-') {
          ctx.wizard.state.paymentDay = 1;
        } else {
          const day = parseInt(dayStr);
          if (isNaN(day) || day < 1 || day > 31) {
            ctx.reply('День должен быть от 1 до 31. Попробуйте снова.');
            return;
          }
          ctx.wizard.state.paymentDay = day;
        }
      }
      ctx.reply(
        'Выберите валюту:',
        Markup.inlineKeyboard([
          [Markup.button.callback('USD', 'add_server_currency_USD')],
          [Markup.button.callback('EUR', 'add_server_currency_EUR')],
          [Markup.button.callback('RUB', 'add_server_currency_RUB')],
          [Markup.button.callback('GBP', 'add_server_currency_GBP')],
          [Markup.button.callback('JPY', 'add_server_currency_JPY')],
          [Markup.button.callback('CNY', 'add_server_currency_CNY')]
        ])
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 3 addServerScene:', error.message);
      ctx.reply('Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      console.log('📍 Шаг 4 addServerScene - выбор валюты');
      console.log('  callbackQuery:', ctx.callbackQuery ? 'есть' : 'нет');
      console.log('  data:', ctx.callbackQuery?.data);
      
      if (!ctx.callbackQuery || !ctx.callbackQuery.data) {
        console.warn('⚠️ Нет callback_query данных');
        ctx.reply('Пожалуйста, выберите валюту.');
        return;
      }
      
      const currency = ctx.callbackQuery.data.replace('add_server_currency_', '');
      console.log(`✅ Выбрана валюта: ${currency}`);
      ctx.wizard.state.currency = currency;

      // Ответ на callback query
      try {
        await ctx.answerCbQuery(`✅ Выбрана валюта: ${currency}`);
        console.log('✅ Ответ на callback отправлен');
      } catch (cbError) {
        console.warn('⚠️ Ошибка при ответе на callback:', cbError.message);
      }

      // Вставка в БД
      db.run(
        'INSERT INTO servers (name, monthly_cost, currency, purchase_date, payment_day) VALUES (?, ?, ?, ?, ?)',
        [
          ctx.wizard.state.serverName,
          ctx.wizard.state.monthlyCost,
          currency,
          ctx.wizard.state.purchaseDate,
          ctx.wizard.state.paymentDay
        ],
        (err) => {
          try {
            if (err) {
              console.error('❌ Ошибка БД:', err.message);
              ctx.reply('❌ Ошибка при добавлении сервера: ' + err.message);
            } else {
              console.log(`✅ Сервер "${ctx.wizard.state.serverName}" добавлен в БД`);
              let message = `✅ Сервер "${ctx.wizard.state.serverName}" добавлен!\n`;
              message += `Стоимость: ${ctx.wizard.state.monthlyCost} ${currency}/мес\n`;
              if (ctx.wizard.state.purchaseDate) {
                message += `Дата покупки: ${ctx.wizard.state.purchaseDate}\n`;
              }
              message += `День оплаты: ${ctx.wizard.state.paymentDay}`;
              ctx.reply(message);
            }
          } catch (replyError) {
            console.error('❌ Ошибка при отправке ответа:', replyError.message);
          }
        }
      );

      return ctx.scene.leave();
    } catch (error) {
      console.error('❌ Ошибка в шаге 4 addServerScene:', error.message);
      ctx.reply('❌ Произошла ошибка: ' + error.message);
      return ctx.scene.leave();
    }
  }
);

// Обработчик для callback_query с валютой
addServerScene.action(/^add_server_currency_/, async (ctx) => {
  try {
    console.log('🔘 Обработчик action срабатывает для:', ctx.callbackQuery.data);
    
    // Ответим на callback
    await ctx.answerCbQuery();
    
    // Вызовем текущий шаг wizard (шаг 4) с контекстом callback_query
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

module.exports = addServerScene;
