const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const editServerScene = new Scenes.WizardScene(
  'edit_server_scene',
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
              `edit_server_select_${server.id}`
            )]
          );

          ctx.reply(
            'Выберите сервер для редактирования:',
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
      console.error('Ошибка в шаге 1 editServerScene:', error.message);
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

      const serverId = parseInt(ctx.callbackQuery.data.replace('edit_server_select_', ''));
      ctx.wizard.state.serverId = serverId;

      await ctx.answerCbQuery('✅ Сервер выбран');

      // Получаем данные сервера
      db.get(
        'SELECT name, monthly_cost, currency, purchase_date, payment_day FROM servers WHERE id = ?',
        [serverId],
        (err, server) => {
          try {
            if (err || !server) {
              ctx.reply('❌ Сервер не найден');
              ctx.scene.leave();
              return;
            }

            ctx.wizard.state.server = server;

            let serverInfo = `<b>📋 Редактирование сервера:</b>\n\n`;
            serverInfo += `<b>Название:</b> ${server.name}\n`;
            serverInfo += `<b>Стоимость:</b> ${server.monthly_cost} ${server.currency}\n`;
            if (server.purchase_date) {
              serverInfo += `<b>Дата покупки:</b> ${server.purchase_date}\n`;
            }
            serverInfo += `<b>День оплаты:</b> ${server.payment_day}\n\n`;
            serverInfo += `Что вы хотите изменить?`;

            ctx.reply(
              serverInfo,
              Markup.inlineKeyboard([
                [Markup.button.callback('📝 Название', 'edit_name')],
                [Markup.button.callback('💰 Стоимость', 'edit_cost')],
                [Markup.button.callback('📅 Дата покупки', 'edit_purchase_date')],
                [Markup.button.callback('📆 День оплаты', 'edit_payment_day')],
                [Markup.button.callback('❌ Отмена', 'cancel_edit')]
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
      console.error('Ошибка в шаге 2 editServerScene:', error.message);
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

      const action = ctx.callbackQuery.data;

      if (action === 'cancel_edit') {
        ctx.reply('❌ Отменено');
        return ctx.scene.leave();
      }

      ctx.wizard.state.editField = action.replace('edit_', '');

      // Запрашиваем новое значение
      let prompt = '';
      switch (ctx.wizard.state.editField) {
        case 'name':
          prompt = 'Введите новое название сервера:';
          break;
        case 'cost':
          prompt = 'Введите новую стоимость:';
          break;
        case 'purchase_date':
          prompt = 'Введите дату покупки (YYYY-MM-DD) или "пропустить":';
          break;
        case 'payment_day':
          prompt = 'Введите день оплаты (1-31):';
          break;
      }

      ctx.reply(prompt, Markup.forceReply());
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 3 editServerScene:', error.message);
      ctx.reply('❌ Произошла ошибка');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      if (!ctx.message || !ctx.message.text) {
        ctx.reply('Пожалуйста, введите значение.');
        return;
      }

      const value = ctx.message.text.trim();
      const field = ctx.wizard.state.editField;
      let newValue = value;
      let columnName = '';

      // Валидация и преобразование значения
      switch (field) {
        case 'name':
          if (!value || value.length === 0) {
            ctx.reply('Название не может быть пустым. Попробуйте снова.');
            return;
          }
          columnName = 'name';
          newValue = value;
          break;

        case 'cost':
          const cost = parseFloat(value);
          if (isNaN(cost) || cost <= 0) {
            ctx.reply('Пожалуйста, введите корректную стоимость.');
            return;
          }
          columnName = 'monthly_cost';
          newValue = cost;
          break;

        case 'purchase_date':
          if (value.toLowerCase() === 'пропустить' || value === '-') {
            columnName = 'purchase_date';
            newValue = null;
          } else if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
            columnName = 'purchase_date';
            newValue = value;
          } else {
            ctx.reply('Неверный формат даты. Используйте YYYY-MM-DD или напишите "пропустить"');
            return;
          }
          break;

        case 'payment_day':
          const day = parseInt(value);
          if (isNaN(day) || day < 1 || day > 31) {
            ctx.reply('День должен быть от 1 до 31. Попробуйте снова.');
            return;
          }
          columnName = 'payment_day';
          newValue = day;
          break;
      }

      // Обновляем БД
      const query = newValue === null 
        ? `UPDATE servers SET ${columnName} = NULL WHERE id = ?`
        : `UPDATE servers SET ${columnName} = ? WHERE id = ?`;
      
      const params = newValue === null 
        ? [ctx.wizard.state.serverId]
        : [newValue, ctx.wizard.state.serverId];

      db.run(query, params, (err) => {
        try {
          if (err) {
            console.error('❌ Ошибка БД:', err.message);
            ctx.reply('❌ Ошибка при обновлении: ' + err.message);
          } else {
            console.log(`✅ Сервер "${ctx.wizard.state.server.name}" обновлен`);
            
            let fieldName = '';
            switch (field) {
              case 'name':
                fieldName = 'Название';
                break;
              case 'cost':
                fieldName = 'Стоимость';
                break;
              case 'purchase_date':
                fieldName = 'Дата покупки';
                break;
              case 'payment_day':
                fieldName = 'День оплаты';
                break;
            }

            ctx.reply(
              `✅ ${fieldName} обновлено!\n\n` +
              `${newValue === null ? '(очищено)' : `Новое значение: ${newValue}`}`
            );
          }
        } catch (replyError) {
          console.error('❌ Ошибка при отправке ответа:', replyError.message);
        }
      });

      return ctx.scene.leave();
    } catch (error) {
      console.error('❌ Ошибка в шаге 4 editServerScene:', error.message);
      ctx.reply('❌ Произошла ошибка: ' + error.message);
      return ctx.scene.leave();
    }
  }
);

// Обработчик для callback_query
editServerScene.action(/^(edit_server_select_|edit_|cancel_edit)/, async (ctx) => {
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

module.exports = editServerScene;
