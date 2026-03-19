const { db } = require('../database');
const { convertCurrency, BASE_CURRENCIES } = require('../services/currency');

const generateReport = async () => {
  return new Promise(async (resolve, reject) => {
    db.all(`
      SELECT s.id, s.name, s.monthly_cost, s.currency
      FROM servers s
      ORDER BY s.name
    `, async (err, servers) => {
      if (err) {
        reject(err);
        return;
      }

      if (!servers || servers.length === 0) {
        resolve('<b>📊 Отчёт о расходах</b>\n\nНет добавленных серверов.');
        return;
      }

      try {
        let report = '<b>📊 Отчёт о расходах на серверы</b>\n\n';
        const totals = {};
        BASE_CURRENCIES.forEach(curr => totals[curr] = 0);

        for (const server of servers) {
          const converted = {};
          for (const targetCurrency of BASE_CURRENCIES) {
            const amount = await convertCurrency(
              server.monthly_cost,
              server.currency,
              targetCurrency
            );
            converted[targetCurrency] = amount;
            totals[targetCurrency] += amount;
          }

          report += `<b>${server.name}</b>\n`;
          report += `  Оригинал: ${server.monthly_cost.toFixed(2)} ${server.currency}\n`;
          BASE_CURRENCIES.forEach(curr => {
            if (curr !== server.currency) {
              report += `  ${curr}: ${converted[curr].toFixed(2)}\n`;
            }
          });
          report += '\n';
        }

        report += '<b>Итого в месяц:</b>\n';
        BASE_CURRENCIES.forEach(curr => {
          report += `${curr}: ${totals[curr].toFixed(2)}\n`;
        });

        resolve(report);
      } catch (error) {
        reject(error);
      }
    });
  });
};

const formatServersList = () => {
  return new Promise((resolve, reject) => {
    db.all(`
      SELECT id, name, monthly_cost, currency
      FROM servers
      ORDER BY name
    `, (err, servers) => {
      if (err) {
        reject(err);
        return;
      }

      if (!servers || servers.length === 0) {
        resolve('Нет добавленных серверов.');
        return;
      }

      let text = '<b>📋 Список серверов:</b>\n\n';
      servers.forEach((server, index) => {
        text += `${index + 1}. <b>${server.name}</b>\n`;
        text += `   Стоимость: ${server.monthly_cost} ${server.currency}/мес\n`;
        text += `   ID: ${server.id}\n\n`;
      });

      resolve(text);
    });
  });
};

const formatPaymentHistory = () => {
  return new Promise((resolve, reject) => {
    db.all(`
      SELECT p.id, p.amount, p.currency, p.date, s.name
      FROM payments p
      JOIN servers s ON p.server_id = s.id
      ORDER BY p.date DESC
      LIMIT 20
    `, (err, payments) => {
      if (err) {
        reject(err);
        return;
      }

      if (!payments || payments.length === 0) {
        resolve('История платежей пуста.');
        return;
      }

      let text = '<b>📝 История платежей (последние 20):</b>\n\n';
      payments.forEach((payment, index) => {
        const date = new Date(payment.date).toLocaleDateString('ru-RU');
        text += `${index + 1}. <b>${payment.name}</b>\n`;
        text += `   ${payment.amount} ${payment.currency} (${date})\n\n`;
      });

      resolve(text);
    });
  });
};

const formatRates = (rates) => {
  if (!rates || rates.length === 0) {
    return 'Курсы не загружены.';
  }

  const BASE_CURRENCIES = ['USD', 'EUR', 'RUB'];
  let text = '<b>💱 Текущие курсы валют:</b>\n\n';
  
  const grouped = {};
  rates.forEach(rate => {
    // Фильтруем только основные валюты (исходная И целевая)
    const fromCurr = rate.from_currency.toUpperCase();
    const toCurr = rate.to_currency.toUpperCase();
    
    if (!BASE_CURRENCIES.includes(fromCurr) || !BASE_CURRENCIES.includes(toCurr)) {
      return;
    }
    
    const key = `${fromCurr} → ${toCurr}`;
    if (!grouped[key]) {
      grouped[key] = [];
    }
    grouped[key].push(rate);
  });

  // Сортируем по исходной валюте
  const sortedPairs = Object.entries(grouped).sort(([keyA], [keyB]) => {
    const currencyA = keyA.split(' → ')[0];
    const currencyB = keyB.split(' → ')[0];
    return BASE_CURRENCIES.indexOf(currencyA) - BASE_CURRENCIES.indexOf(currencyB);
  });

  sortedPairs.forEach(([pair, ratesList]) => {
    const apiRate = ratesList.find(r => r.source === 'api');
    const manualRate = ratesList.find(r => r.source === 'manual');
    
    text += `<b>${pair}</b>\n`;
    if (apiRate) {
      text += `  API: ${apiRate.rate.toFixed(6)}\n`;
    }
    if (manualRate) {
      text += `  Ручной: ${manualRate.rate.toFixed(6)} ✏️\n`;
    }
    text += '\n';
  });

  return text;
};

module.exports = {
  generateReport,
  formatServersList,
  formatPaymentHistory,
  formatRates
};
