const axios = require('axios');
const { db } = require('../database');

const BASE_CURRENCIES = ['USD', 'EUR', 'RUB'];
const API_BASE_URL = 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1';

const fetchRatesFromAPI = async () => {
  try {
    const rates = {};
    
    for (const baseCurrency of BASE_CURRENCIES) {
      const response = await axios.get(
        `${API_BASE_URL}/currencies/${baseCurrency.toLowerCase()}.json`
      );
      
      if (response.data && response.data[baseCurrency.toLowerCase()]) {
        rates[baseCurrency] = response.data[baseCurrency.toLowerCase()];
      }
    }
    
    return rates;
  } catch (error) {
    console.error('Error fetching rates from API:', error.message);
    return null;
  }
};

const saveRatesToDatabase = (rates, source = 'api') => {
  return new Promise((resolve, reject) => {
    db.serialize(() => {
      const stmt = db.prepare(`
        INSERT OR REPLACE INTO exchange_rates 
        (from_currency, to_currency, rate, source, date) 
        VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)
      `);

      Object.entries(rates).forEach(([fromCurrency, conversions]) => {
        Object.entries(conversions).forEach(([toCurrency, rate]) => {
          stmt.run(fromCurrency, toCurrency, rate, source);
        });
      });

      stmt.finalize((err) => {
        if (err) reject(err);
        else resolve();
      });
    });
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
      WHERE (from_currency, to_currency, date) IN (
        SELECT from_currency, to_currency, MAX(date)
        FROM exchange_rates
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
    const rates = await fetchRatesFromAPI();
    if (rates) {
      await saveRatesToDatabase(rates, 'api');
      return true;
    }
    return false;
  } catch (error) {
    console.error('Error updating rates:', error.message);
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
