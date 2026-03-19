require('dotenv').config();
const { Telegraf, Scenes, session } = require('telegraf');
const { db, initializeDatabase } = require('./database');
const { getMainMenu } = require('./menus/mainMenu');
const { scheduleReports } = require('./services/scheduler');
const { updateRatesFromAPI } = require('./services/currency');
const { checkTelegramConnection, checkBotToken } = require('./services/connection');

const addServerScene = require('./scenes/addServerScene');
const addPaymentScene = require('./scenes/addPaymentScene');
const setReportDayScene = require('./scenes/setReportDayScene');
const setRateScene = require('./scenes/setRateScene');
const bulkAddServersScene = require('./scenes/bulkAddServersScene');
const updateServerPriceScene = require('./scenes/updateServerPriceScene');
const editServerScene = require('./scenes/editServerScene');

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

const token = process.env.TELEGRAM_BOT_TOKEN.trim();
if (!token.includes(':') || token.split(':').length !== 2) {
  console.error('❌ ОШИБКА: Неверный формат TELEGRAM_BOT_TOKEN');
  console.error('Токен должен быть в формате: 123456789:ABCdefGHIjklmnoPQRstuvWXYZ');
  process.exit(1);
}

const bot = new Telegraf(token);

const stage = new Scenes.Stage([
  addServerScene,
  addPaymentScene,
  setReportDayScene,
  setRateScene,
  bulkAddServersScene,
  updateServerPriceScene,
  editServerScene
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
bot.action('bulk_add_servers', (ctx) => {
  ctx.scene.enter('bulk_add_servers_scene');
});
bot.action('list_servers', handleListServers);
bot.action('edit_server', (ctx) => {
  ctx.scene.enter('edit_server_scene');
});
bot.action('update_server_price', (ctx) => {
  ctx.scene.enter('update_server_price_scene');
});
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
    console.log('🚀 Запуск бота...\n');
    
    // Проверка соединения с Telegram
    const connectionOk = await checkTelegramConnection();
    if (!connectionOk) {
      console.error('\n❌ Не удалось подключиться к серверам Telegram');
      console.error('Проверьте:');
      console.error('  1. Интернет соединение');
      console.error('  2. Доступность api.telegram.org');
      console.error('  3. Брандмауэр и прокси настройки');
      process.exit(1);
    }
    console.log('');
    
    await initializeDatabase();
    console.log('✅ База данных инициализирована');

    // Проверка токена бота
    const tokenValid = await checkBotToken(bot);
    if (!tokenValid) {
      console.error('\n❌ Токен бота неверный');
      console.error('Получите новый токен от @BotFather и обновите .env файл');
      process.exit(1);
    }
    console.log('');

    const chatId = process.env.REPORT_CHAT_ID;
    if (chatId) {
      scheduleReports(bot, chatId);
      console.log('✅ Планировщик отчётов запущен');
    } else {
      console.log('⚠️ REPORT_CHAT_ID не установлен - автоматические отчёты отключены');
    }

    bot.launch();
    console.log('\n✅ Бот успешно запущен!');
    console.log('📱 Отправьте /start боту в Telegram');

    // Обновление курсов валют в фоне (не блокирует запуск)
    console.log('\n⏳ Обновление курсов валют в фоне...');
    updateRatesFromAPI()
      .then((ratesUpdated) => {
        if (ratesUpdated) {
          console.log('✅ Курсы валют обновлены');
        } else {
          console.log('⚠️ Не удалось обновить курсы валют (проверьте интернет соединение)');
        }
      })
      .catch((error) => {
        console.error('❌ Ошибка при обновлении курсов:', error.message);
      });
  } catch (error) {
    console.error('❌ Ошибка при запуске бота:', error.message);
    
    if (error.response && error.response.error_code === 404) {
      console.error('❌ Ошибка 404: Not Found');
      console.error('Возможные причины:');
      console.error('  1. TELEGRAM_BOT_TOKEN неверный или истёк');
      console.error('  2. Токен скопирован с пробелами');
      console.error('  3. Бот был удалён в @BotFather');
      console.error('\nПолучите новый токен:');
      console.error('  1. Напишите @BotFather в Telegram');
      console.error('  2. Команда /newbot');
      console.error('  3. Скопируйте токен и вставьте в .env');
    } else if (error.response && error.response.error_code === 401) {
      console.error('❌ Ошибка 401: Unauthorized');
      console.error('Неверный TELEGRAM_BOT_TOKEN. Проверьте .env файл');
    } else if (error.message && error.message.includes('ENOTFOUND')) {
      console.error('❌ Ошибка подключения: не удалось подключиться к Telegram');
      console.error('Проверьте интернет соединение');
    }
    
    process.exit(1);
  }
};

process.once('SIGINT', () => bot.stop('SIGINT'));
process.once('SIGTERM', () => bot.stop('SIGTERM'));

startBot();
