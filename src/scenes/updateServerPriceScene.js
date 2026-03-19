const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const updateServerPriceScene = new Scenes.WizardScene(
  'update_server_price_scene',
  (ctx) => {
    try {
      db.all('SELECT id, name, monthly_cost, currency FROM servers ORDER BY name', (err, servers) => {
        try {
          if (err || !servers || servers.length === 0) {
            ctx.reply('❌ Нет доступных серверов.');
            ctx.scene.leave();
            return;
          }

          const buttons = servers.map(server =>
            [Markup.button.callback(
              `${server.name} (${server.monthly_cost} ${server.currency})`,
              `update_price_server_${server.id}`
            )]
          );

          ctx.reply(
            'Выберите сервер для изменения цены:',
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
      console.error('Ошибка в шаге 1 updateServerPriceScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      if (!ctx.callbackQuery || !ctx.callbackQuery.data) {
        ctx.reply('Пожалуйста, выберите сервер.');
        return;
      }

      const serverId = parseInt(ctx.callbackQuery.data.replace('update_price_server_', ''));
      ctx.wizard.state.serverId = serverId;

      await ctx.answerCbQuery('✅ Сервер выбран');

      ctx.reply(
        'Введите новую стоимость:',
        Markup.forceReply()
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 2 updateServerPriceScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      if (!ctx.message || !ctx.message.text) {
        ctx.reply('Пожалуйста, введите стоимость.');
        return;
      }

      const newCost = parseFloat(ctx.message.text);
      if (isNaN(newCost) || newCost <= 0) {
        ctx.reply('Пожалуйста, введите корректную стоимость.');
        return;
      }

      ctx.wizard.state.newCost = newCost;

      // Получаем текущую стоимость
      db.get(
        'SELECT monthly_cost, currency FROM servers WHERE id = ?',
        [ctx.wizard.state.serverId],
        (err, server) => {
          try {
            if (err || !server) {
              ctx.reply('❌ Сервер не найден');
              ctx.scene.leave();
              return;
            }

            ctx.wizard.state.oldCost = server.monthly_cost;
            ctx.wizard.state.currency = server.currency;

            const changeType = newCost > server.monthly_cost ? 'повышение' : 'понижение';
            const difference = Math.abs(newCost - server.monthly_cost);

            ctx.reply(
              `📊 Изменение цены:\n\n` +
              `Старая цена: ${server.monthly_cost} ${server.currency}\n` +
              `Новая цена: ${newCost} ${server.currency}\n` +
              `Изменение: ${changeType} на ${difference} ${server.currency}\n\n` +
              `Подтвердить?`,
              Markup.inlineKeyboard([
                [Markup.button.callback('✅ Да', 'confirm_price_update')],
                [Markup.button.callback('❌ Отмена', 'cancel_price_update')]
              ])
            );

            return ctx.wizard.next();
          } catch (error) {
            console.error('Ошибка при получении данных сервера:', error.message);
            ctx.reply('❌ Ошибка');
            ctx.scene.leave();
          }
        }
      );
    } catch (error) {
      console.error('Ошибка в шаге 3 updateServerPriceScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      if (!ctx.callbackQuery || !ctx.callbackQuery.data) {
        ctx.reply('Пожалуйста, выберите действие.');
        return;
      }

      await ctx.answerCbQuery();

      if (ctx.callbackQuery.data === 'cancel_price_update') {
        ctx.reply('❌ Отменено');
        return ctx.scene.leave();
      }

      // Обновляем цену
      db.run(
        'UPDATE servers SET monthly_cost = ? WHERE id = ?',
        [ctx.wizard.state.newCost, ctx.wizard.state.serverId],
        async (err) => {
          try {
            if (err) {
              ctx.reply('❌ Ошибка при обновлении цены: ' + err.message);
              ctx.scene.leave();
              return;
            }

            // Добавляем запись в историю
            const changeType = ctx.wizard.state.newCost > ctx.wizard.state.oldCost ? 'increase' : 'decrease';

            db.run(
              'INSERT INTO price_history (server_id, old_cost, new_cost, currency, change_type) VALUES (?, ?, ?, ?, ?)',
              [
                ctx.wizard.state.serverId,
                ctx.wizard.state.oldCost,
                ctx.wizard.state.newCost,
                ctx.wizard.state.currency,
                changeType
              ],
              (err) => {
                try {
                  if (err) {
                    console.error('Ошибка при добавлении в историю:', err.message);
                  }

                  const emoji = changeType === 'increase' ? '📈' : '📉';
                  ctx.reply(
                    `${emoji} Цена обновлена!\n\n` +
                    `${ctx.wizard.state.oldCost} → ${ctx.wizard.state.newCost} ${ctx.wizard.state.currency}`
                  );

                  ctx.scene.leave();
                } catch (replyError) {
                  console.error('Ошибка при отправке ответа:', replyError.message);
                  ctx.scene.leave();
                }
              }
            );
          } catch (error) {
            console.error('Ошибка при обновлении цены:', error.message);
            ctx.reply('❌ Ошибка: ' + error.message);
            ctx.scene.leave();
          }
        }
      );
    } catch (error) {
      console.error('Ошибка в шаге 4 updateServerPriceScene:', error.message);
      ctx.reply('❌ Произошла ошибка: ' + error.message);
      return ctx.scene.leave();
    }
  }
);

// Обработчик для callback_query
updateServerPriceScene.action(/^(update_price_server_|confirm_price_update|cancel_price_update)/, async (ctx) => {
  try {
    console.log('🔘 Обработчик action срабатывает для:', ctx.callbackQuery.data);

    await ctx.answerCbQuery();

    const currentStep = ctx.wizard.cursor;
    console.log(`  Текущий шаг: ${currentStep}`);

    const steps = ctx.wizard.steps;
    if (steps && steps[currentStep]) {
      await steps[currentStep].call(ctx.wizard, ctx);
    }
  } catch (error) {
    console.error('❌ Ошибка при обработке callback:', error.message);
  }
});

module.exports = updateServerPriceScene;
