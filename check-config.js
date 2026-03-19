require('dotenv').config();

console.log('\n📋 Проверка конфигурации бота\n');

// Проверка токена
if (!process.env.TELEGRAM_BOT_TOKEN) {
  console.log('❌ TELEGRAM_BOT_TOKEN: НЕ УСТАНОВЛЕН');
  console.log('   Отредактируйте файл .env и добавьте токен');
} else {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const masked = token.substring(0, 10) + '...' + token.substring(token.length - 5);
  console.log('✅ TELEGRAM_BOT_TOKEN: ' + masked);
}

// Проверка Chat ID
if (!process.env.REPORT_CHAT_ID) {
  console.log('⚠️  REPORT_CHAT_ID: НЕ УСТАНОВЛЕН (опционально)');
} else {
  console.log('✅ REPORT_CHAT_ID: ' + process.env.REPORT_CHAT_ID);
}

// Проверка модулей
console.log('\n📦 Проверка модулей:\n');

const modules = ['telegraf', 'sqlite3', 'axios', 'node-cron', 'dotenv'];
let allModulesOk = true;

modules.forEach(mod => {
  try {
    require(mod);
    console.log('✅ ' + mod);
  } catch (e) {
    console.log('❌ ' + mod + ' - НЕ УСТАНОВЛЕН');
    allModulesOk = false;
  }
});

// Проверка токена валидности
console.log('\n🔐 Проверка токена:\n');

if (process.env.TELEGRAM_BOT_TOKEN) {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  
  if (token.includes(':')) {
    const parts = token.split(':');
    if (parts[0].length > 0 && parts[1].length > 0) {
      console.log('✅ Формат токена корректен');
    } else {
      console.log('❌ Формат токена некорректен');
    }
  } else {
    console.log('❌ Токен должен содержать двоеточие (:)');
  }
}

// Итоговый статус
console.log('\n' + '='.repeat(50));
if (process.env.TELEGRAM_BOT_TOKEN && allModulesOk) {
  console.log('✅ Конфигурация готова! Можно запустить: npm start');
} else {
  console.log('❌ Исправьте ошибки выше перед запуском бота');
}
console.log('='.repeat(50) + '\n');
