const axios = require('axios');
const { db } = require('../database');

const BASE_CURRENCIES = ['USD', 'EUR', 'RUB'];
const API_BASE_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1';

const fetchRatesFromAPI = async () => {
  try {
    console.log('📥 Начало загрузки курсов валют...');
    const startTime = Date.now();
    const rates = {};
    const timeout = 10000; // 10 секунд timeout для каждого запроса
    
    for (const baseCurrency of BASE_CURRENCIES) {
      try {
        const currencyStartTime = Date.now();
        console.log(`  ⏳ Загрузка ${baseCurrency}...`);
        
        const response = await axios.get(
          `${API_BASE_URL}/currencies/${baseCurrency.toLowerCase()}.json`,
          { timeout }
        );
        
        const currencyTime = Date.now() - currencyStartTime;
        
        if (response.data && response.data[baseCurrency.toLowerCase()]) {
          rates[baseCurrency] = response.data[baseCurrency.toLowerCase()];
          console.log(`  ✅ ${baseCurrency} загружен (${currencyTime}ms)`);
        }
      } catch (error) {
        const currencyTime = Date.now() - currencyStartTime;
        console.warn(`  ❌ Не удалось загрузить ${baseCurrency} (${currencyTime}ms): ${error.message}`);
        // Продолжаем со следующей валюты, не прерывая весь процесс
        continue;
      }
    }
    
    const totalTime = Date.now() - startTime;
    
    // Если хотя бы одна валюта загружена успешно
    if (Object.keys(rates).length > 0) {
      console.log(`✅ Курсы загружены (всего ${totalTime}ms): ${Object.keys(rates).join(', ')}`);
      return rates;
    }
    
    console.error(`❌ Не удалось загрузить курсы (${totalTime}ms)`);
    return null;
  } catch (error) {
    console.error('❌ Ошибка при загрузке курсов:', error.message);
    return null;
  }
};

const saveRatesToDatabase = (rates, source = 'api') => {
  return new Promise((resolve, reject) => {
    try {
      const startTime = Date.now();
      console.log(`💾 Сохранение курсов в БД (источник: ${source})...`);
      
      db.serialize(() => {
        const stmt = db.prepare(`
          INSERT OR REPLACE INTO exchange_rates 
          (from_currency, to_currency, rate, source, date) 
          VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
        `);

        let count = 0;
        Object.entries(rates).forEach(([fromCurrency, conversions]) => {
          // Сохраняем только конвертации в основные валюты
          BASE_CURRENCIES.forEach(toCurrency => {
            const rate = conversions[toCurrency.toLowerCase()];
            if (rate) {
              stmt.run(fromCurrency, toCurrency, rate, source);
              count++;
            }
          });
        });

        stmt.finalize((err) => {
          const saveTime = Date.now() - startTime;
          if (err) {
            console.error(`❌ Ошибка при сохранении курсов (${saveTime}ms):`, err.message);
            reject(err);
          } else {
            console.log(`✅ Сохранено ${count} курсов в БД (${saveTime}ms)`);
            resolve();
          }
        });
      });
    } catch (error) {
      console.error('❌ Ошибка в saveRatesToDatabase:', error.message);
      reject(error);
    }
  });
};

const getRateFromDatabase = (fromCurrency, toCurrency, source = null) => {
  return new Promise((resolve, reject) => {
    let query = `
      SELECT rate FROM exchange_rates 
      WHERE from_currency = ? AND to_currency = ?
    `;
    const params = [fromCurrency, toCurrency];

    if (source) {
      query += ' AND source = ?';
      params.push(source);
    }

    query += ' ORDER BY date DESC LIMIT 1';

    db.get(query, params, (err, row) => {
      if (err) reject(err);
      else resolve(row ? row.rate : null);
    });
  });
};

const getAllRates = () => {
  return new Promise((resolve, reject) => {
    db.all(`
      SELECT DISTINCT from_currency, to_currency, rate, source, date
      FROM exchange_rates
      WHERE from_currency IN ('USD', 'EUR', 'RUB')
        AND (from_currency, to_currency, date) IN (
          SELECT from_currency, to_currency, MAX(date)
          FROM exchange_rates
          WHERE from_currency IN ('USD', 'EUR', 'RUB')
          GROUP BY from_currency, to_currency
        )
      ORDER BY from_currency, to_currency
    `, (err, rows) => {
      if (err) reject(err);
      else resolve(rows || []);
    });
  });
};

const convertCurrency = async (amount, fromCurrency, toCurrency) => {
  if (fromCurrency === toCurrency) {
    return amount;
  }

  let rate = await getRateFromDatabase(fromCurrency, toCurrency);

  if (!rate) {
    const apiRates = await fetchRatesFromAPI();
    if (apiRates && apiRates[fromCurrency]) {
      rate = apiRates[fromCurrency][toCurrency];
      if (rate) {
        await saveRatesToDatabase(apiRates, 'api');
      }
    }
  }

  if (!rate) {
    throw new Error(`Cannot convert ${fromCurrency} to ${toCurrency}`);
  }

  return amount * rate;
};

const setCustomRate = (fromCurrency, toCurrency, rate) => {
  return new Promise((resolve, reject) => {
    db.run(`
      INSERT OR REPLACE INTO exchange_rates 
      (from_currency, to_currency, rate, source, date) 
      VALUES (?, ?, ?, 'manual', CURRENT_TIMESTAMP)
    `, [fromCurrency, toCurrency, rate], (err) => {
      if (err) reject(err);
      else resolve();
    });
  });
};

const updateRatesFromAPI = async () => {
  try {
    const startTime = Date.now();
    console.log('🔄 Начало обновления курсов валют...');
    
    const rates = await fetchRatesFromAPI();
    if (rates) {
      await saveRatesToDatabase(rates, 'api');
      const totalTime = Date.now() - startTime;
      console.log(`✅ Обновление курсов завершено (${totalTime}ms)`);
      return true;
    }
    
    const totalTime = Date.now() - startTime;
    console.warn(`⚠️ Не удалось обновить курсы (${totalTime}ms)`);
    return false;
  } catch (error) {
    const totalTime = Date.now() - startTime;
    console.error(`❌ Ошибка при обновлении курсов (${totalTime}ms):`, error.message);
    return false;
  }
};

module.exports = {
  fetchRatesFromAPI,
  saveRatesToDatabase,
  getRateFromDatabase,
  getAllRates,
  convertCurrency,
  setCustomRate,
  updateRatesFromAPI,
  BASE_CURRENCIES
};
