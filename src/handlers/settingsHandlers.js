const { getSettingsMenu } = require('../menus/settingsMenu');
const { formatRates } = require('../utils/formatters');
const { getAllRates, updateRatesFromAPI } = require('../services/currency');
const { Markup } = require('telegraf');

const handleSettingsMenu = (ctx) => {
  ctx.editMessageText(
    '⚙️ <b>Настройки</b>',
    { parse_mode: 'HTML', ...getSettingsMenu() }
  ).catch(() => {
    ctx.reply(
      '⚙️ <b>Настройки</b>',
      { parse_mode: 'HTML', ...getSettingsMenu() }
    );
  });
};

const handleSetRate = (ctx) => {
  ctx.scene.enter('set_rate_scene');
};

const handleShowRates = async (ctx) => {
  try {
    const rates = await getAllRates();
    const text = formatRates(rates);
    ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('🔄 Обновить', 'refresh_rates')],
        [Markup.button.callback('← Назад', 'settings_menu')]
      ])
    }).catch(() => {
      ctx.reply(text, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('🔄 Обновить', 'refresh_rates')],
          [Markup.button.callback('← Назад', 'settings_menu')]
        ])
      });
    });

    // Обновление курсов в фоне (не блокирует ответ)
    updateRatesFromAPI()
      .then(() => {
        // Курсы обновлены, но не отправляем сообщение пользователю
      })
      .catch((error) => {
        console.warn('⚠️ Ошибка при обновлении курсов в фоне:', error.message);
      });
  } catch (error) {
    ctx.reply('Ошибка при получении курсов: ' + error.message);
  }
};

const handleRefreshRates = async (ctx) => {
  try {
    ctx.answerCbQuery('⏳ Обновление курсов...');
    
    // Обновление с timeout 15 секунд
    const updatePromise = updateRatesFromAPI();
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Timeout')), 15000)
    );
    
    try {
      const success = await Promise.race([updatePromise, timeoutPromise]);
      if (success) {
        ctx.answerCbQuery('✅ Курсы обновлены');
      } else {
        ctx.answerCbQuery('⚠️ Не удалось обновить курсы');
      }
    } catch (error) {
      if (error.message === 'Timeout') {
        ctx.answerCbQuery('⏱️ Обновление заняло слишком много времени');
      } else {
        ctx.answerCbQuery('⚠️ Ошибка при обновлении');
      }
    }
    
    // Показываем курсы из БД (уже загруженные)
    const rates = await getAllRates();
    const text = formatRates(rates);
    ctx.editMessageText(text, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('🔄 Обновить', 'refresh_rates')],
        [Markup.button.callback('← Назад', 'settings_menu')]
      ])
    }).catch(() => {
      ctx.reply(text, {
        parse_mode: 'HTML',
        ...Markup.inlineKeyboard([
          [Markup.button.callback('🔄 Обновить', 'refresh_rates')],
          [Markup.button.callback('← Назад', 'settings_menu')]
        ])
      });
    });
  } catch (error) {
    ctx.answerCbQuery('❌ Ошибка: ' + error.message);
  }
};

module.exports = {
  handleSettingsMenu,
  handleSetRate,
  handleShowRates,
  handleRefreshRates
};
