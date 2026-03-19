const { Scenes, Markup } = require('telegraf');
const { db } = require('../database');

const bulkAddServersScene = new Scenes.WizardScene(
  'bulk_add_servers_scene',
  (ctx) => {
    try {
      ctx.reply(
        '📋 Массовое добавление серверов\n\n' +
        'Введите данные в формате (одна строка на сервер):\n' +
        '<code>название|стоимость|валюта|дата_покупки|день_оплаты</code>\n\n' +
        'Пример:\n' +
        '<code>AWS|10|USD|2024-01-15|1</code>\n' +
        '<code>DigitalOcean|5|USD|2024-02-01|15</code>\n\n' +
        'Поля:\n' +
        '• название - имя сервера\n' +
        '• стоимость - ежемесячная стоимость\n' +
        '• валюта - USD, EUR, RUB и т.д.\n' +
        '• дата_покупки - YYYY-MM-DD (опционально)\n' +
        '• день_оплаты - 1-31 (опционально, по умолчанию 1)\n\n' +
        'Введите данные:',
        Markup.forceReply()
      );
      return ctx.wizard.next();
    } catch (error) {
      console.error('Ошибка в шаге 1 bulkAddServersScene:', error.message);
      ctx.reply('❌ Произошла ошибка. Попробуйте снова.');
      return ctx.scene.leave();
    }
  },
  async (ctx) => {
    try {
      if (!ctx.message || !ctx.message.text) {
        ctx.reply('Пожалуйста, введите данные серверов.');
        return;
      }

      const lines = ctx.message.text.trim().split('\n');
      const results = [];
      let successCount = 0;
      let errorCount = 0;

      console.log(`📥 Начало массового добавления ${lines.length} серверов...`);

      for (let i = 0; i < lines.length; i++) {
        const line = lines[i].trim();
        if (!line) continue;

        try {
          const parts = line.split('|').map(p => p.trim());
          
          if (parts.length < 3) {
            results.push(`❌ Строка ${i + 1}: недостаточно полей (нужно минимум 3)`);
            errorCount++;
            continue;
          }

          const name = parts[0];
          const cost = parseFloat(parts[1]);
          const currency = parts[2].toUpperCase();
          const purchaseDate = parts[3] || null;
          const paymentDay = parseInt(parts[4]) || 1;

          // Валидация
          if (!name || name.length === 0) {
            results.push(`❌ Строка ${i + 1}: название не может быть пустым`);
            errorCount++;
            continue;
          }

          if (isNaN(cost) || cost <= 0) {
            results.push(`❌ Строка ${i + 1}: неверная стоимость`);
            errorCount++;
            continue;
          }

          if (paymentDay < 1 || paymentDay > 31) {
            results.push(`❌ Строка ${i + 1}: день оплаты должен быть от 1 до 31`);
            errorCount++;
            continue;
          }

          // Вставка в БД
          await new Promise((resolve, reject) => {
            db.run(
              'INSERT INTO servers (name, monthly_cost, currency, purchase_date, payment_day) VALUES (?, ?, ?, ?, ?)',
              [name, cost, currency, purchaseDate, paymentDay],
              function(err) {
                if (err) {
                  results.push(`❌ Строка ${i + 1} (${name}): ${err.message}`);
                  errorCount++;
                  reject(err);
                } else {
                  results.push(`✅ Строка ${i + 1}: ${name} (${cost} ${currency})`);
                  successCount++;
                  resolve();
                }
              }
            );
          });
        } catch (error) {
          results.push(`❌ Строка ${i + 1}: ${error.message}`);
          errorCount++;
        }
      }

      console.log(`✅ Добавлено ${successCount} серверов, ошибок: ${errorCount}`);

      // Формируем ответ (экранируем HTML спецсимволы в ошибках)
      let responseText = `<b>📊 Результаты массового добавления:</b>\n\n`;
      responseText += `✅ Успешно: ${successCount}\n`;
      responseText += `❌ Ошибок: ${errorCount}\n\n`;
      responseText += `<b>Детали:</b>\n`;
      
      // Экранируем HTML спецсимволы в результатах
      const escapedResults = results.slice(0, 20).map(r => 
        r.replace(/</g, '&lt;').replace(/>/g, '&gt;')
      );
      responseText += escapedResults.join('\n');
      
      if (results.length > 20) {
        responseText += `\n\n... и ещё ${results.length - 20} записей`;
      }

      ctx.reply(responseText, { parse_mode: 'HTML' });

      return ctx.scene.leave();
    } catch (error) {
      console.error('❌ Ошибка в шаге 2 bulkAddServersScene:', error.message);
      ctx.reply('❌ Ошибка при обработке данных: ' + error.message);
      return ctx.scene.leave();
    }
  }
);

module.exports = bulkAddServersScene;
