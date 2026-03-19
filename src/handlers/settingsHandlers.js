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
    await updateRatesFromAPI();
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
    ctx.reply('Ошибка при получении курсов: ' + error.message);
  }
};

const handleRefreshRates = async (ctx) => {
  try {
    const success = await updateRatesFromAPI();
    if (success) {
      ctx.answerCbQuery('✅ Курсы обновлены');
      await handleShowRates(ctx);
    } else {
      ctx.answerCbQuery('❌ Ошибка при обновлении курсов');
    }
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
