const axios = require('axios');

const TELEGRAM_API_ENDPOINTS = [
  'https://api.telegram.org',
  'https://api.telegram.org:443'
];

const checkTelegramConnection = async () => {
  console.log('🔍 Проверка соединения с серверами Telegram...');
  
  for (const endpoint of TELEGRAM_API_ENDPOINTS) {
    try {
      const startTime = Date.now();
      const response = await axios.get(endpoint, {
        timeout: 5000,
        validateStatus: () => true
      });
      const responseTime = Date.now() - startTime;
      
      console.log(`✅ ${endpoint} - OK (${responseTime}ms)`);
      return true;
    } catch (error) {
      console.log(`❌ ${endpoint} - FAILED`);
      if (error.code === 'ENOTFOUND') {
        console.log('   Ошибка: не удалось разрешить имя хоста');
      } else if (error.code === 'ECONNREFUSED') {
        console.log('   Ошибка: соединение отклонено');
      } else if (error.code === 'ETIMEDOUT') {
        console.log('   Ошибка: превышено время ожидания');
      } else {
        console.log(`   Ошибка: ${error.message}`);
      }
    }
  }
  
  return false;
};

const checkBotToken = async (bot) => {
  try {
    console.log('🔐 Проверка токена бота...');
    const botInfo = await bot.telegram.getMe();
    console.log(`✅ Токен валиден. Бот: @${botInfo.username}`);
    return true;
  } catch (error) {
    if (error.response && error.response.error_code === 404) {
      console.error('❌ Ошибка 404: токен неверный или недействительный');
      return false;
    } else if (error.response && error.response.error_code === 401) {
      console.error('❌ Ошибка 401: неверный токен');
      return false;
    } else {
      console.error('❌ Ошибка при проверке токена:', error.message);
      return false;
    }
  }
};

module.exports = {
  checkTelegramConnection,
  checkBotToken
};
