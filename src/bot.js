require('dotenv').config();
const { Telegraf, Scenes, session } = require('telegraf');
const { db, initializeDatabase } = require('./database');
const { getMainMenu } = require('./menus/mainMenu');
const { scheduleReports } = require('./services/scheduler');
const { updateRatesFromAPI } = require('./services/currency');

const addServerScene = require('./scenes/addServerScene');
const addPaymentScene = require('./scenes/addPaymentScene');
const setReportDayScene = require('./scenes/setReportDayScene');
const setRateScene = require('./scenes/setRateScene');

const {
  handleServersMenu,
  handleAddServer,
  handleListServers,
  handleDeleteServer,
  handleDeleteServerConfirm
} = require('./handlers/serverHandlers');

const {
  handlePaymentsMenu,
  handleAddPayment,
  handlePaymentHistory
} = require('./handlers/paymentHandlers');

const {
  handleReportsMenu,
  handleGetReport,
  handleSetReportDay
} = require('./handlers/reportHandlers');

const {
  handleSettingsMenu,
  handleSetRate,
  handleShowRates,
  handleRefreshRates
} = require('./handlers/settingsHandlers');

if (!process.env.TELEGRAM_BOT_TOKEN) {
  console.error('❌ ОШИБКА: TELEGRAM_BOT_TOKEN не установлен в .env файле');
  console.error('Пожалуйста, отредактируйте .env файл и добавьте ваш токен');
  process.exit(1);
}

const bot = new Telegraf(process.env.TELEGRAM_BOT_TOKEN);

const stage = new Scenes.Stage([
  addServerScene,
  addPaymentScene,
  setReportDayScene,
  setRateScene
]);

bot.use(session());
bot.use(stage.middleware());

bot.start((ctx) => {
  ctx.reply(
    '👋 <b>Добро пожаловать в VPN Cost Tracker!</b>\n\n' +
    'Этот бот помогает отслеживать расходы на VPN серверы в разных валютах.\n\n' +
    'Выберите действие:',
    { parse_mode: 'HTML', ...getMainMenu() }
  );
});

bot.action('main_menu', (ctx) => {
  ctx.editMessageText(
    '👋 <b>Главное меню</b>\n\nВыберите действие:',
    { parse_mode: 'HTML', ...getMainMenu() }
  ).catch(() => {
    ctx.reply(
      '👋 <b>Главное меню</b>\n\nВыберите действие:',
      { parse_mode: 'HTML', ...getMainMenu() }
    );
  });
});

bot.action('servers_menu', handleServersMenu);
bot.action('add_server', handleAddServer);
bot.action('list_servers', handleListServers);
bot.action('delete_server', handleDeleteServer);
bot.action(/^delete_server_/, handleDeleteServerConfirm);

bot.action('payments_menu', handlePaymentsMenu);
bot.action('add_payment', handleAddPayment);
bot.action('payment_history', handlePaymentHistory);

bot.action('reports_menu', handleReportsMenu);
bot.action('get_report', handleGetReport);
bot.action('set_report_day', handleSetReportDay);

bot.action('settings_menu', handleSettingsMenu);
bot.action('set_rate', handleSetRate);
bot.action('show_rates', handleShowRates);
bot.action('refresh_rates', handleRefreshRates);

const startBot = async () => {
  try {
    console.log('🚀 Запуск бота...');
    
    await initializeDatabase();
    console.log('✅ База данных инициализирована');

    const ratesUpdated = await updateRatesFromAPI();
    if (ratesUpdated) {
      console.log('✅ Курсы валют обновлены');
    } else {
      console.log('⚠️ Не удалось обновить курсы валют (проверьте интернет соединение)');
    }

    const chatId = process.env.REPORT_CHAT_ID;
    if (chatId) {
      scheduleReports(bot, chatId);
      console.log('✅ Планировщик отчётов запущен');
    } else {
      console.log('⚠️ REPORT_CHAT_ID не установлен - автоматические отчёты отключены');
    }

    bot.launch();
    console.log('✅ Бот успешно запущен!');
    console.log('📱 Отправьте /start боту в Telegram');
  } catch (error) {
    console.error('❌ Ошибка при запуске бота:', error.message);
    if (error.message.includes('401')) {
      console.error('❌ Неверный TELEGRAM_BOT_TOKEN. Проверьте .env файл');
    }
    process.exit(1);
  }
};

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

startBot();
