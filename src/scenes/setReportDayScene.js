const { Scenes, Markup } = require('telegraf');
const { setReportDay } = require('../services/scheduler');

const setReportDayScene = new Scenes.WizardScene(
  'set_report_day_scene',
  (ctx) => {
    ctx.reply(
      'Введите день месяца для автоматического отчёта (1-31):',
      Markup.forceReply()
    );
    return ctx.wizard.next();
  },
  (ctx) => {
    if (!ctx.message || !ctx.message.text) {
      ctx.reply('Пожалуйста, введите день месяца.');
      return;
    }
    const day = parseInt(ctx.message.text);
    if (isNaN(day) || day < 1 || day > 31) {
      ctx.reply('Пожалуйста, введите корректный день (1-31).');
      return;
    }

    setReportDay(day)
      .then(() => {
        ctx.reply(
          `✅ День автоматического отчёта установлен на ${day}-е число каждого месяца в 09:00 UTC`
        );
      })
      .catch((err) => {
        ctx.reply('Ошибка при установке дня отчёта: ' + err.message);
      });

    return ctx.scene.leave();
  }
);

module.exports = setReportDayScene;
