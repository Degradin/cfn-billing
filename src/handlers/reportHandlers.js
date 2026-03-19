const { getReportsMenu } = require('../menus/reportsMenu');
const { generateReport } = require('../utils/formatters');
const { Markup } = require('telegraf');

const handleReportsMenu = (ctx) => {
  ctx.editMessageText(
    '📈 <b>Управление отчётами</b>',
    { parse_mode: 'HTML', ...getReportsMenu() }
  ).catch(() => {
    ctx.reply(
      '📈 <b>Управление отчётами</b>',
      { parse_mode: 'HTML', ...getReportsMenu() }
    );
  });
};

const handleGetReport = async (ctx) => {
  try {
    const report = await generateReport();
    ctx.reply(report, {
      parse_mode: 'HTML',
      ...Markup.inlineKeyboard([
        [Markup.button.callback('← Назад', 'reports_menu')]
      ])
    });
  } catch (error) {
    ctx.reply('Ошибка при генерации отчёта: ' + error.message);
  }
};

const handleSetReportDay = (ctx) => {
  ctx.scene.enter('set_report_day_scene');
};

module.exports = {
  handleReportsMenu,
  handleGetReport,
  handleSetReportDay
};
